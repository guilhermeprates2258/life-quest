/* Integration tests for the goal ladder's rewards (week, month, quarter, year) against a real PostgreSQL
   (TEST_DATABASE_URL): each paid once, excused skips and 2-minute versions handled, nothing taken back. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { eq, sql } from "drizzle-orm";
import * as schema from "./schema";
import * as repo from "./repo";
import * as plan from "./plan-repo";
import * as ladder from "./ladder-repo";
import type { Db } from "./client";
import { zonedInstant } from "@/domain/plan";
import { XP_GOAL_DONE, XP_MONTH_CLOSER, XP_MONTHLY_CHECK, XP_QUARTER, XP_WEEK_GOAL } from "@/domain/ladder";

const url = process.env.TEST_DATABASE_URL;
const d = url ? describe : describe.skip;
let pool: Pool;
let db: Db;
const TZ = "America/Sao_Paulo";
const now = new Date("2026-12-01T15:00:00Z"); // Tuesday; the week of 22/11 to 28/11 is over

d("goal ladder rewards", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 3 });
    db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: "./drizzle" });
  });
  afterAll(async () => pool?.end());
  beforeEach(async () => {
    await db.execute(sql`TRUNCATE users, rate_limits CASCADE`);
  });

  const user = async () => {
    const u = (await repo.createUser(db, "l@x.com", "scrypt$hash"))!;
    await db.insert(schema.routines).values({ userId: u, sleepStart: "23:00", sleepEnd: "07:00", workHours: 8, workStart: "09:00" });
    return u;
  };
  const runGoal = async (u: string, startDate = "2026-01-10") =>
    (await db.insert(schema.goals).values({ userId: u, horizonYears: 1, microKey: "saude_fisica:exercicios", title: "Correr 21 km", priceText: "menos séries", priceDecision: "aceito", indicator: "km", unit: "km", baseline: 3, target: 21, startDate }).returning())[0]!;
  const sessions = async (u: string, goalId: string, days: string[]) => {
    const [a] = await db.insert(schema.activities).values({ userId: u, goalId, microKey: "saude_fisica:exercicios", title: "Correr", durationMin: 30, difficulty: "moderada", anchor: "café", minimumVersion: "calçar o tênis" }).returning();
    await plan.confirmPlan(db, u, days.map((day) => ({ activityId: a!.id, start: zonedInstant(day, 19 * 60, TZ), end: zonedInstant(day, 19 * 60 + 30, TZ) })));
    return db.select().from(schema.activityInstances).where(eq(schema.activityInstances.userId, u)).orderBy(sql`lower(slot)`);
  };
  const xp = async (u: string, reason: string) => (await db.select().from(schema.xpLedger).where(eq(schema.xpLedger.userId, u))).filter((r) => r.reason === reason);

  it("a week whose target was met (70%) pays once per goal; excused skips are not counted as planned", async () => {
    const u = await user();
    const g = await runGoal(u);
    const ins = await sessions(u, g.id, ["2026-11-23", "2026-11-25", "2026-11-27"]);
    await db.update(schema.activityInstances).set({ status: "done", doneAt: now, doneVersion: "completa" }).where(eq(schema.activityInstances.id, ins[0]!.id));
    await db.update(schema.activityInstances).set({ status: "done", doneAt: now, doneVersion: "completa" }).where(eq(schema.activityInstances.id, ins[1]!.id));
    await db.update(schema.activityInstances).set({ status: "skipped", skipReason: "imprevisto" }).where(eq(schema.activityInstances.id, ins[2]!.id));
    const paid = await ladder.settleWeeks(db, u, TZ, now);
    expect(paid).toEqual([{ reason: "semana", amount: XP_WEEK_GOAL, goalId: g.id, period: "2026-11-22" }]);
    expect(await ladder.settleWeeks(db, u, TZ, now)).toEqual([]); // paid once
    expect(await xp(u, "semana")).toHaveLength(1);
  });

  it("2-minute versions count half: three minimums do not meet a 3-session week", async () => {
    const u = await user();
    const g = await runGoal(u);
    const ins = await sessions(u, g.id, ["2026-11-23", "2026-11-25", "2026-11-27"]);
    for (const i of ins) await db.update(schema.activityInstances).set({ status: "done", doneAt: now, doneVersion: "minima" }).where(eq(schema.activityInstances.id, i.id));
    expect(await ladder.settleWeeks(db, u, TZ, now)).toEqual([]);
  });

  it("the monthly self-assessment pays for measuring and for getting closer, once a month", async () => {
    const u = await user();
    const g = await runGoal(u);
    await db.insert(schema.goalMeasurements).values({ userId: u, goalId: g.id, measuredOn: "2026-11-05", value: 8 });
    await plan.addMeasurement(db, u, g.id, 9, "2026-12-01", null);
    const paid = await ladder.settleMonth(db, u, "2026-12-01", [{ goalId: g.id, value: 9 }]);
    expect(paid.map((r) => r.amount)).toEqual([XP_MONTHLY_CHECK, XP_MONTH_CLOSER]);
    expect(await ladder.settleMonth(db, u, "2026-12-20", [{ goalId: g.id, value: 10 }])).toEqual([]);
    /* a reading that did not move: the check still counts in a new month, "closer" does not */
    await plan.addMeasurement(db, u, g.id, 9, "2027-01-02", null);
    expect((await ladder.settleMonth(db, u, "2027-01-02", [{ goalId: g.id, value: 9 }])).map((r) => r.reason + r.amount)).toEqual(["mes" + XP_MONTHLY_CHECK]);
  });

  it("quarter points pay only when their quarter is open, and the goal reached pays once", async () => {
    const u = await user();
    const g = await runGoal(u, "2026-11-01");
    await plan.addMeasurement(db, u, g.id, 21, "2026-12-01", null);
    const first = await ladder.settleGoal(db, u, g.id, "2026-12-01");
    expect(first.map((r) => [r.reason, r.amount])).toEqual([["marco", XP_QUARTER], ["meta", XP_GOAL_DONE]]);
    expect(await ladder.settleGoal(db, u, g.id, "2026-12-02")).toEqual([]);
    const later = await ladder.settleGoal(db, u, g.id, "2027-02-01"); // the second quarter has opened
    expect(later.map((r) => r.period)).toEqual(["2027-02-01"]);
  });

  it("a ticked milestone pays its quarter once, even if unticked and ticked again", async () => {
    const u = await user();
    const [g] = await db.insert(schema.goals).values({ userId: u, horizonYears: 1, microKey: "capacitacao:tecnica", title: "Mudar de área", priceText: "menos séries", priceDecision: "aceito", kind: "marcos", startDate: "2026-11-01", quarterNotes: ["a", "b", "c", "d"], milestonesDone: [false, false, false, false] }).returning();
    await plan.setMilestone(db, u, g!.id, 0, true, "2026-12-01");
    expect((await ladder.settleGoal(db, u, g!.id, "2026-12-01")).map((r) => r.amount)).toEqual([XP_QUARTER]);
    await plan.setMilestone(db, u, g!.id, 0, false, "2026-12-01");
    await plan.setMilestone(db, u, g!.id, 0, true, "2026-12-01");
    expect(await ladder.settleGoal(db, u, g!.id, "2026-12-01")).toEqual([]);
  });
});
