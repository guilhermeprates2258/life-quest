/* Data access for the objectives in 5 and 3 years (owner, 2026-12-08, part 13). Same rule as the other repos: every
   function takes the signed-in person's id from the session and filters by it. Removing one archives it. */
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import type { Db } from "./client";
import * as t from "./schema";
import { OBJECTIVE_LIMITS, type Horizon, type ObjectiveDraft } from "@/domain/objectives";

export type ObjectiveView = { id: string; horizon: Horizon; microKey: string; title: string; how: string | null; done: boolean };

/** The person's objectives that were not removed, oldest first, for both horizons. */
export async function listObjectives(db: Db, userId: string): Promise<ObjectiveView[]> {
  const rows = await db
    .select()
    .from(t.objectives)
    .where(and(eq(t.objectives.userId, userId), isNull(t.objectives.archivedAt)))
    .orderBy(asc(t.objectives.createdAt));
  return rows.map((r) => ({ id: r.id, horizon: r.horizon as Horizon, microKey: r.microKey, title: r.title, how: r.how, done: r.doneAt !== null }));
}

export async function addObjective(db: Db, userId: string, d: ObjectiveDraft): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const [n] = await db
    .select({ n: sql<string>`count(*)` })
    .from(t.objectives)
    .where(and(eq(t.objectives.userId, userId), eq(t.objectives.horizon, d.horizon), isNull(t.objectives.archivedAt)));
  if (Number(n?.n ?? 0) >= OBJECTIVE_LIMITS.perHorizon) return { ok: false, error: `Este horizonte já tem ${OBJECTIVE_LIMITS.perHorizon} objetivos. Tire um antes de criar outro.` };
  const [row] = await db.insert(t.objectives).values({ userId, horizon: d.horizon, microKey: d.microKey, title: d.title, how: d.how }).returning({ id: t.objectives.id });
  return { ok: true, id: row!.id };
}

/** Marks an objective as reached, or opens it again. */
export async function setObjectiveDone(db: Db, userId: string, id: string, done: boolean, now = new Date()): Promise<boolean> {
  const rows = await db
    .update(t.objectives)
    .set({ doneAt: done ? now : null })
    .where(and(eq(t.objectives.id, id), eq(t.objectives.userId, userId), isNull(t.objectives.archivedAt)))
    .returning({ id: t.objectives.id });
  return rows.length > 0;
}

export async function archiveObjective(db: Db, userId: string, id: string): Promise<boolean> {
  const rows = await db
    .update(t.objectives)
    .set({ archivedAt: new Date() })
    .where(and(eq(t.objectives.id, id), eq(t.objectives.userId, userId), isNull(t.objectives.archivedAt)))
    .returning({ id: t.objectives.id });
  return rows.length > 0;
}
