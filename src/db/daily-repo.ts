/* Data access for the daily actions and the hero's life bar (owner, 2026-12-07). Same rule as the other repos: every
   function takes the signed-in person's id from the session and filters by it. */
import { and, asc, desc, eq, gte, inArray, isNull, lt, lte, sql } from "drizzle-orm";
import type { Db } from "./client";
import * as t from "./schema";
import { addDays, localDay } from "@/domain/plan";
import { canCheckIn } from "@/domain/review";
import { DAILY_XP_CAP, xpFor } from "@/domain/progression";
import { EXCUSED, HABIT_DIFFICULTY, HABIT_LIMITS, WATER, dueOn, lifeBar, type HabitDraft } from "@/domain/daily";
import { microByKey } from "@/domain/taxonomy";
import { dayRange, firstCheckinOfDay, instancesBetween, totalXp } from "./plan-repo";

/** Water exists for everyone (created on first use, never twice: unique index). */
export async function ensureWater(db: Db, userId: string) {
  await db.insert(t.habits).values({ userId, title: WATER.title, target: WATER.target, days: WATER.days, builtin: WATER.builtin }).onConflictDoNothing();
}

export async function listHabits(db: Db, userId: string) {
  await ensureWater(db, userId);
  return db.select().from(t.habits).where(and(eq(t.habits.userId, userId), isNull(t.habits.archivedAt))).orderBy(sql`${t.habits.builtin} is null`, asc(t.habits.createdAt));
}

export async function saveHabit(db: Db, userId: string, id: string | null, h: HabitDraft): Promise<"ok" | "limite" | "nao_encontrada"> {
  if (id) {
    const [cur] = await db.select({ builtin: t.habits.builtin }).from(t.habits).where(and(eq(t.habits.id, id), eq(t.habits.userId, userId)));
    if (!cur) return "nao_encontrada";
    /* water keeps its name and every day; only the amount changes */
    const set = cur.builtin ? { target: h.target } : { title: h.title, target: h.target, goalId: h.goalId, days: h.days };
    await db.update(t.habits).set(set).where(and(eq(t.habits.id, id), eq(t.habits.userId, userId)));
    return "ok";
  }
  const [n] = await db.select({ n: sql<string>`count(*)` }).from(t.habits).where(and(eq(t.habits.userId, userId), isNull(t.habits.archivedAt)));
  if (Number(n?.n ?? 0) >= HABIT_LIMITS.max) return "limite";
  await db.insert(t.habits).values({ userId, ...h });
  return "ok";
}

/** Removing keeps the history (archived); water cannot be removed. */
export async function archiveHabit(db: Db, userId: string, id: string) {
  const rows = await db.update(t.habits).set({ archivedAt: new Date() }).where(and(eq(t.habits.id, id), eq(t.habits.userId, userId), isNull(t.habits.builtin))).returning({ id: t.habits.id });
  return rows.length > 0;
}

export type DayHabit = { id: string; title: string; target: string | null; goalId: string | null; builtin: string | null; done: boolean };

/** The daily actions due on a local day, with whether each was done. */
export async function habitsOn(db: Db, userId: string, date: string): Promise<DayHabit[]> {
  const list = await listHabits(db, userId);
  const wd = new Date(date + "T12:00:00Z").getUTCDay();
  const due = list.filter((h) => dueOn(h.days, wd) && h.createdAt.toISOString().slice(0, 10) <= date);
  const logs = due.length ? await db.select({ habitId: t.habitLogs.habitId }).from(t.habitLogs).where(and(eq(t.habitLogs.userId, userId), eq(t.habitLogs.day, date), inArray(t.habitLogs.habitId, due.map((h) => h.id)))) : [];
  const done = new Set(logs.map((l) => l.habitId));
  return due.map((h) => ({ id: h.id, title: h.title, target: h.target, goalId: h.goalId, builtin: h.builtin, done: done.has(h.id) }));
}

export type HabitResult = { ok: true; xp: number; total: number } | { ok: false; error: string };

/** Marks a daily action done (today or yesterday). A goal-linked action pays the light base once per day (the
    ledger's unique index); unmarking removes the mark but never pays twice when it is marked again. */
export async function markHabit(db: Db, userId: string, habitId: string, day: string, done: boolean, tz: string, now = new Date()): Promise<HabitResult> {
  const { date } = localDay(now, tz);
  if (!canCheckIn(day, date)) return { ok: false, error: "Dá para marcar só hoje e ontem." };
  return db.transaction(async (tx) => {
    const [h] = await tx.select().from(t.habits).where(and(eq(t.habits.id, habitId), eq(t.habits.userId, userId), isNull(t.habits.archivedAt)));
    if (!h) return { ok: false as const, error: "Ação não encontrada." };
    if (!dueOn(h.days, new Date(day + "T12:00:00Z").getUTCDay())) return { ok: false as const, error: "Esta ação não é para este dia." };
    if (!done) {
      await tx.delete(t.habitLogs).where(and(eq(t.habitLogs.habitId, habitId), eq(t.habitLogs.day, day), eq(t.habitLogs.userId, userId)));
      return { ok: true as const, xp: 0, total: await totalXp(tx as unknown as Db, userId) };
    }
    const ins = await tx.insert(t.habitLogs).values({ userId, habitId, day }).onConflictDoNothing().returning({ day: t.habitLogs.day });
    let xp = 0;
    if (ins.length && h.goalId) {
      const [g] = await tx.select({ microKey: t.goals.microKey }).from(t.goals).where(and(eq(t.goals.id, h.goalId), eq(t.goals.userId, userId)));
      const { from, to } = dayRange(date, tz);
      const [earned] = await tx.select({ s: sql<string>`coalesce(sum(${t.xpLedger.amount}),0)` }).from(t.xpLedger).where(and(eq(t.xpLedger.userId, userId), inArray(t.xpLedger.reason, ["atividade", "habito"]), gte(t.xpLedger.createdAt, from), lt(t.xpLedger.createdAt, to)));
      const [wheel] = await tx.select({ scores: t.wheelAssessments.scores }).from(t.wheelAssessments).where(and(eq(t.wheelAssessments.userId, userId), eq(t.wheelAssessments.complete, true))).orderBy(desc(t.wheelAssessments.createdAt)).limit(1);
      const idx = microByKey(g?.microKey ?? "")?.index ?? 0;
      const r = xpFor({ difficulty: HABIT_DIFFICULTY, wheelScore: (wheel?.scores as number[] | undefined)?.[idx] ?? 5, isGuard: false, weeklyConsistency: 0, doneBeforeToday: 0, earnedToday: Math.min(DAILY_XP_CAP, Number(earned?.s ?? 0)), goalLinked: true });
      if (r.xp > 0) {
        const paid = await tx.insert(t.xpLedger).values({ userId, amount: r.xp, reason: "habito", habitId, habitDay: day }).onConflictDoNothing().returning({ id: t.xpLedger.id });
        if (paid.length) xp = r.xp;
      }
    }
    /* a daily action is a check-in too: it records the day (and the comeback bonus after a pause) */
    if (ins.length && day === date) xp += await firstCheckinOfDay(tx, userId, date);
    return { ok: true as const, xp, total: await totalXp(tx as unknown as Db, userId) };
  });
}

/** The hero's life: what was due in the last 7 days (sessions and daily actions) against what was done. */
export async function life(db: Db, userId: string, tz: string, now = new Date()) {
  const { date } = localDay(now, tz);
  const from = addDays(date, -6);
  /* illness and heavy days are not counted against the hero (responsibility, not guilt) */
  const rows = (await instancesBetween(db, userId, dayRange(from, tz).from, dayRange(date, tz).to)).filter((r) => !r.moved && !(r.status === "skipped" && r.skipReason && EXCUSED.includes(r.skipReason)));
  const items = rows.map((r) => ({ day: localDay(r.start, tz).date, done: r.status === "done" }));
  const list = await listHabits(db, userId);
  const logs = await db.select({ habitId: t.habitLogs.habitId, day: t.habitLogs.day }).from(t.habitLogs).where(and(eq(t.habitLogs.userId, userId), gte(t.habitLogs.day, from), lte(t.habitLogs.day, date)));
  const done = new Set(logs.map((l) => l.habitId + "|" + l.day));
  for (let i = 0; i < 7; i++) {
    const d = addDays(from, i);
    const wd = new Date(d + "T12:00:00Z").getUTCDay();
    for (const h of list) if (dueOn(h.days, wd) && h.createdAt.toISOString().slice(0, 10) <= d) items.push({ day: d, done: done.has(h.id + "|" + d) });
  }
  return lifeBar(items, date);
}

/** XP earned on the local day (every reason). */
export async function xpOn(db: Db, userId: string, date: string, tz: string) {
  const { from, to } = dayRange(date, tz);
  const [r] = await db.select({ s: sql<string>`coalesce(sum(${t.xpLedger.amount}),0)` }).from(t.xpLedger).where(and(eq(t.xpLedger.userId, userId), gte(t.xpLedger.createdAt, from), lt(t.xpLedger.createdAt, to)));
  return Number(r?.s ?? 0);
}
