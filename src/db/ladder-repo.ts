/* The goal ladder's rewards (src/domain/ladder.ts) written to the append-only XP ledger. Every reward is idempotent:
   the ledger's unique indexes (per goal and period, or per period) make a second call a no-op, so these functions can
   run on every visit and after every save without ever paying twice. Nothing is taken back. */
import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import type { Db } from "./client";
import * as t from "./schema";
import { addDays, localDay } from "@/domain/plan";
import { weekStart } from "@/domain/review";
import { EXCUSED, milestoneOpensOn } from "@/domain/daily";
import { closer, goalDone, quartersReached, weekCredit, weekGoalMet, XP_GOAL_DONE, XP_MONTH_CLOSER, XP_MONTHLY_CHECK, XP_QUARTER, XP_WEEK_GOAL } from "@/domain/ladder";
import { addMonths, firstOfMonth } from "@/domain/cascade";
import { dayRange, instancesBetween, measurableOf } from "./plan-repo";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Conn = Db | Tx;
export type Reward = { reason: "semana" | "mes" | "marco" | "meta"; amount: number; goalId: string | null; period: string };

async function pay(db: Conn, userId: string, r: Reward): Promise<boolean> {
  const rows = await db.insert(t.xpLedger).values({ userId, amount: r.amount, reason: r.reason, goalId: r.goalId, period: r.period }).onConflictDoNothing().returning({ id: t.xpLedger.id });
  return rows.length > 0;
}

/** Weeks already over (up to the last 4): each goal whose week target was met earns its week reward. Sessions moved to
    Saturday count once (the copy), excused skips (illness, heavy life) are not counted as planned, and a 2-minute
    version is half a session. Returns what was paid now. */
export async function settleWeeks(db: Db, userId: string, tz: string, now = new Date()): Promise<Reward[]> {
  const { date } = localDay(now, tz);
  const current = weekStart(date);
  const goals = await db.select({ id: t.goals.id }).from(t.goals).where(and(eq(t.goals.userId, userId), eq(t.goals.priceDecision, "aceito")));
  if (!goals.length) return [];
  const ids = new Set(goals.map((g) => g.id));
  const from = addDays(current, -28);
  const rows = await instancesBetween(db, userId, dayRange(from, tz).from, dayRange(current, tz).from);
  const paid: Reward[] = [];
  for (let w = from; w < current; w = addDays(w, 7)) {
    const end = addDays(w, 7);
    for (const g of ids) {
      const mine = rows.filter((r) => r.goalId === g && !r.moved && !(r.status === "skipped" && r.skipReason && (EXCUSED as readonly string[]).includes(r.skipReason)) && localDay(r.start, tz).date >= w && localDay(r.start, tz).date < end);
      const credit = weekCredit(mine);
      if (!weekGoalMet(mine.length, credit)) continue;
      const r: Reward = { reason: "semana", amount: XP_WEEK_GOAL, goalId: g, period: w };
      if (await pay(db, userId, r)) paid.push(r);
    }
  }
  return paid;
}

/** After any reading or milestone: the quarter points reached and the goal itself. */
export async function settleGoal(db: Conn, userId: string, goalId: string, today: string): Promise<Reward[]> {
  const [g] = await db.select().from(t.goals).where(and(eq(t.goals.id, goalId), eq(t.goals.userId, userId)));
  if (!g?.startDate || g.priceDecision !== "aceito") return [];
  const paid: Reward[] = [];
  const m = measurableOf(g);
  let value: number | null = null;
  if (m) {
    const [last] = await db.select({ value: t.goalMeasurements.value }).from(t.goalMeasurements).where(eq(t.goalMeasurements.goalId, goalId)).orderBy(desc(t.goalMeasurements.measuredOn), desc(t.goalMeasurements.createdAt)).limit(1);
    value = last?.value ?? null;
    if (value !== null) for (const q of quartersReached(m, value, today)) {
      const r: Reward = { reason: "marco", amount: XP_QUARTER, goalId, period: addMonths(g.startDate, 3 * q) };
      if (await pay(db, userId, r)) paid.push(r);
    }
  }
  const ms = g.kind === "marcos" ? (g.milestonesDone ?? []) : null;
  if (ms) for (let i = 0; i < 4; i++) {
    if (!ms[i] || today < milestoneOpensOn(g.startDate, i)) continue;
    const r: Reward = { reason: "marco", amount: XP_QUARTER, goalId, period: milestoneOpensOn(g.startDate, i) };
    if (await pay(db, userId, r)) paid.push(r);
  }
  if (goalDone(m, value, ms)) {
    const r: Reward = { reason: "meta", amount: XP_GOAL_DONE, goalId, period: g.startDate };
    if (await pay(db, userId, r)) paid.push(r);
  }
  return paid;
}

/** The monthly self-assessment: measuring is rewarded whatever the number (honesty), getting closer is rewarded per
    goal. `readings` are the values just saved; the previous reading is the last one before this month. */
export async function settleMonth(db: Conn, userId: string, today: string, readings: { goalId: string; value: number }[]): Promise<Reward[]> {
  const month = firstOfMonth(today);
  const paid: Reward[] = [];
  const check: Reward = { reason: "mes", amount: XP_MONTHLY_CHECK, goalId: null, period: month };
  if (await pay(db, userId, check)) paid.push(check);
  for (const x of readings) {
    const [g] = await db.select().from(t.goals).where(and(eq(t.goals.id, x.goalId), eq(t.goals.userId, userId)));
    const m = g ? measurableOf(g) : null;
    if (!m) continue;
    const [prev] = await db.select({ value: t.goalMeasurements.value }).from(t.goalMeasurements).where(and(eq(t.goalMeasurements.goalId, x.goalId), lt(t.goalMeasurements.measuredOn, month))).orderBy(desc(t.goalMeasurements.measuredOn)).limit(1);
    if (!closer(prev?.value ?? null, x.value, m)) continue;
    const r: Reward = { reason: "mes", amount: XP_MONTH_CLOSER, goalId: x.goalId, period: month };
    if (await pay(db, userId, r)) paid.push(r);
  }
  return paid;
}

/** Progress rewards of the last days, with the goal's title, for the card on Hoje ("what your real progress earned"). */
export async function recentRewards(db: Db, userId: string, days = 7, now = new Date()) {
  const since = new Date(now.getTime() - days * 86_400_000);
  return db
    .select({ reason: t.xpLedger.reason, amount: t.xpLedger.amount, period: t.xpLedger.period, goal: t.goals.title, at: t.xpLedger.createdAt })
    .from(t.xpLedger)
    .leftJoin(t.goals, eq(t.goals.id, t.xpLedger.goalId))
    .where(and(eq(t.xpLedger.userId, userId), inArray(t.xpLedger.reason, ["semana", "mes", "marco", "meta"]), gte(t.xpLedger.createdAt, since)))
    .orderBy(desc(t.xpLedger.createdAt));
}

/** Totals per rung, for Eu ("where your XP came from") and the approval report. */
export async function xpByRung(db: Db, userId: string) {
  const rows = await db.select({ reason: t.xpLedger.reason, s: sql<string>`sum(${t.xpLedger.amount})`, n: sql<string>`count(*)` }).from(t.xpLedger).where(eq(t.xpLedger.userId, userId)).groupBy(t.xpLedger.reason);
  return Object.fromEntries(rows.map((r) => [r.reason, { xp: Number(r.s), n: Number(r.n) }])) as Record<string, { xp: number; n: number } | undefined>;
}
