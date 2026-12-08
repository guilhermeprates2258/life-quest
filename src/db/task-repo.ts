/* Data access for the tasks of the week (owner, 2026-12-08). Same rule as the other repos: every function takes the
   signed-in person's id from the session and filters by it. The XP ledger stays append-only: a task is paid once
   (unique index), unmarking keeps what was paid and marking again pays nothing more. */
import { and, asc, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import type { Db } from "./client";
import * as t from "./schema";
import { localDay } from "@/domain/plan";
import { canCheckIn, weekStart } from "@/domain/review";
import { TASK_LIMITS, taskOnDay, taskXp, type TaskDraft } from "@/domain/tasks";
import { dayRange, totalXp } from "./plan-repo";

export type TaskView = {
  id: string;
  title: string;
  microKey: string;
  weekStart: string;
  day: string | null;
  doneDay: string | null;
  /** XP the task paid: null when it was never paid, 0 when the day's limit was already reached */
  xp: number | null;
};

async function withXp(db: Db, userId: string, rows: (typeof t.tasks.$inferSelect)[]): Promise<TaskView[]> {
  const paid = rows.length
    ? await db.select({ taskId: t.xpLedger.taskId, amount: t.xpLedger.amount }).from(t.xpLedger).where(and(eq(t.xpLedger.userId, userId), inArray(t.xpLedger.taskId, rows.map((r) => r.id))))
    : [];
  const by = new Map(paid.map((p) => [p.taskId, p.amount]));
  return rows.map((r) => ({ id: r.id, title: r.title, microKey: r.microKey, weekStart: r.weekStart, day: r.day, doneDay: r.doneDay, xp: by.get(r.id) ?? null }));
}

/** The tasks of a week: the planned days first, in order, then those for any day. */
export async function tasksOfWeek(db: Db, userId: string, week: string): Promise<TaskView[]> {
  const rows = await db
    .select()
    .from(t.tasks)
    .where(and(eq(t.tasks.userId, userId), eq(t.tasks.weekStart, week), isNull(t.tasks.archivedAt)))
    .orderBy(sql`${t.tasks.day} is null`, asc(t.tasks.day), asc(t.tasks.createdAt));
  return withXp(db, userId, rows);
}

/** The tasks on a local day's list (src/domain/tasks.ts, taskOnDay). */
export async function tasksOn(db: Db, userId: string, date: string): Promise<TaskView[]> {
  return (await tasksOfWeek(db, userId, weekStart(date))).filter((x) => taskOnDay(x, date));
}

export type TaskResult = { ok: true; xp: number; capped: boolean; total: number } | { ok: false; error: string };

/** Adds a task; written as "Já fiz", it is marked done at once (and paid by the same rule as a tap). */
export async function addTask(db: Db, userId: string, draft: TaskDraft, tz: string, now = new Date()): Promise<TaskResult> {
  const [n] = await db.select({ n: sql<string>`count(*)` }).from(t.tasks).where(and(eq(t.tasks.userId, userId), eq(t.tasks.weekStart, draft.weekStart), isNull(t.tasks.archivedAt)));
  if (Number(n?.n ?? 0) >= TASK_LIMITS.perWeek) return { ok: false, error: `Esta semana já tem ${TASK_LIMITS.perWeek} tarefas. Tire uma antes de criar outra.` };
  const [row] = await db.insert(t.tasks).values({ userId, title: draft.title, microKey: draft.microKey, weekStart: draft.weekStart, day: draft.day }).returning({ id: t.tasks.id });
  if (!draft.done) return { ok: true, xp: 0, capped: false, total: await totalXp(db, userId) };
  return markTask(db, userId, row!.id, true, tz, now);
}

/** Marks a task done or not done. A task with a day is marked on that day (today or yesterday); a task for any day is
    marked today. It pays TASK_XP while fewer than TASK_DAY_MAX tasks were paid today, once in its life. */
export async function markTask(db: Db, userId: string, id: string, done: boolean, tz: string, now = new Date()): Promise<TaskResult> {
  const { date } = localDay(now, tz);
  return db.transaction(async (tx) => {
    /* one person's marks are counted one at a time: two quick taps cannot both see "4 paid today" */
    await tx.select({ id: t.users.id }).from(t.users).where(eq(t.users.id, userId)).for("update");
    const [task] = await tx.select().from(t.tasks).where(and(eq(t.tasks.id, id), eq(t.tasks.userId, userId), isNull(t.tasks.archivedAt)));
    if (!task) return { ok: false as const, error: "Tarefa não encontrada." };
    if (!done) {
      await tx.update(t.tasks).set({ doneDay: null }).where(and(eq(t.tasks.id, id), eq(t.tasks.userId, userId)));
      return { ok: true as const, xp: 0, capped: false, total: await totalXp(tx as unknown as Db, userId) };
    }
    const day = task.day ?? date;
    if (!task.day && weekStart(date) !== task.weekStart) return { ok: false as const, error: "Esta tarefa era de outra semana." };
    if (!canCheckIn(day, date)) return { ok: false as const, error: day > date ? "Esta tarefa é para outro dia. Marque quando chegar o dia." : "Dá para marcar só hoje e ontem." };
    await tx.update(t.tasks).set({ doneDay: day }).where(and(eq(t.tasks.id, id), eq(t.tasks.userId, userId)));
    const { from, to } = dayRange(date, tz);
    const [paid] = await tx
      .select({ n: sql<string>`count(*)` })
      .from(t.xpLedger)
      .where(and(eq(t.xpLedger.userId, userId), eq(t.xpLedger.reason, "tarefa"), sql`${t.xpLedger.amount} > 0`, gte(t.xpLedger.createdAt, from), lt(t.xpLedger.createdAt, to)));
    const amount = taskXp(Number(paid?.n ?? 0));
    /* the row is written even at 0 XP: that task used its one chance, so unmarking and marking it again tomorrow
       cannot turn it into points */
    const ins = await tx.insert(t.xpLedger).values({ userId, amount, reason: "tarefa", taskId: id, createdAt: now }).onConflictDoNothing().returning({ amount: t.xpLedger.amount });
    const xp = ins[0]?.amount ?? 0;
    return { ok: true as const, xp, capped: ins.length > 0 && amount === 0, total: await totalXp(tx as unknown as Db, userId) };
  });
}

/** Removing archives the task; the XP it paid stays (the ledger never changes). */
export async function archiveTask(db: Db, userId: string, id: string): Promise<boolean> {
  const rows = await db.update(t.tasks).set({ archivedAt: new Date() }).where(and(eq(t.tasks.id, id), eq(t.tasks.userId, userId), isNull(t.tasks.archivedAt))).returning({ id: t.tasks.id });
  return rows.length > 0;
}
