/* Integration tests for the plan and the daily check-in against a real PostgreSQL (TEST_DATABASE_URL). */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { eq, sql } from "drizzle-orm";
import * as schema from "./schema";
import * as repo from "./repo";
import * as plan from "./plan-repo";
import type { Db } from "./client";
import { zonedInstant } from "@/domain/plan";

const url = process.env.TEST_DATABASE_URL;
const d = url ? describe : describe.skip;
let pool: Pool;
let db: Db;
const TZ = "America/Sao_Paulo";

async function pgFails(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    const err = e as { message?: string; cause?: { message?: string } };
    return [err.cause?.message, err.message].filter(Boolean).join(" | ");
  }
  throw new Error("expected the database to refuse this");
}

d("plan and check-in", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 3 });
    db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: "./drizzle" });
  });
  afterAll(async () => pool?.end());
  beforeEach(async () => {
    await db.execute(sql`TRUNCATE users, rate_limits CASCADE`);
  });

  const user = async (email = "a@x.com") => (await repo.createUser(db, email, "scrypt$hash"))!;
  const goal = async (u: string) =>
    (await db.insert(schema.goals).values({ userId: u, horizonYears: 1, microKey: "saude_fisica:exercicios", title: "Correr 5 km", priceText: "menos noites livres", priceDecision: "aceito" }).returning())[0]!;
  const activity = async (u: string, goalId: string | null) =>
    (await db.insert(schema.activities).values({ userId: u, goalId, microKey: "saude_fisica:exercicios", title: "Correr", durationMin: 30, difficulty: "moderada", anchor: "café", minimumVersion: "calçar o tênis" }).returning())[0]!;
  const now = new Date("2026-11-26T15:00:00Z"); // 12:00 in São Paulo
  const slotToday = (min: number) => ({ start: zonedInstant("2026-11-26", min, TZ), end: zonedInstant("2026-11-26", min + 30, TZ) });

  it("a double tap pays XP once (row lock + unique index per instance)", async () => {
    const a = await user();
    await repo.saveWheel(db, a, Array(24).fill(3), true);
    const g = await goal(a);
    const act = await activity(a, g.id);
    await plan.confirmPlan(db, a, [{ activityId: act.id, ...slotToday(7 * 60) }]);
    const [inst] = await db.select().from(schema.activityInstances).where(eq(schema.activityInstances.userId, a));
    const [r1, r2] = await Promise.all([plan.completeInstance(db, a, inst!.id, "completa", TZ, now), plan.completeInstance(db, a, inst!.id, "completa", TZ, now)]);
    expect([r1.ok, r2.ok].sort()).toEqual([false, true]);
    const rows = await db.select().from(schema.xpLedger).where(eq(schema.xpLedger.userId, a));
    expect(rows).toHaveLength(1);
    expect(rows[0]!.amount).toBeGreaterThan(0);
    await pgFails(db.insert(schema.xpLedger).values({ userId: a, amount: 5, reason: "atividade", instanceId: inst!.id }));
  });

  it("only today's activities can be checked in, and only by their owner", async () => {
    const a = await user("a@x.com"), b = await user("b@x.com");
    const act = await activity(a, (await goal(a)).id);
    await plan.confirmPlan(db, a, [{ activityId: act.id, start: zonedInstant("2026-11-27", 420, TZ), end: zonedInstant("2026-11-27", 450, TZ) }]);
    const [inst] = await db.select().from(schema.activityInstances);
    expect(await plan.completeInstance(db, a, inst!.id, "completa", TZ, now)).toMatchObject({ ok: false });
    expect(await plan.completeInstance(db, b, inst!.id, "completa", TZ, now)).toMatchObject({ ok: false, error: "Atividade não encontrada." });
    expect(await plan.skipInstance(db, b, inst!.id, null, TZ, now)).toBe(false);
  });

  it("an activity without a goal earns no XP, but still counts as done", async () => {
    const a = await user();
    const act = await activity(a, null);
    await plan.confirmPlan(db, a, [{ activityId: act.id, ...slotToday(8 * 60) }]);
    const [inst] = await db.select().from(schema.activityInstances);
    expect(await plan.completeInstance(db, a, inst!.id, "minima", TZ, now)).toMatchObject({ ok: true, xp: 0, reason: "sem_meta" });
  });

  it("comeback bonus on the first check-in after a pause", async () => {
    const a = await user();
    await db.insert(schema.checkins).values({ userId: a, day: "2026-11-21" });
    const act = await activity(a, (await goal(a)).id);
    await plan.confirmPlan(db, a, [{ activityId: act.id, ...slotToday(9 * 60) }]);
    const [inst] = await db.select().from(schema.activityInstances);
    const r = await plan.completeInstance(db, a, inst!.id, "completa", TZ, now);
    expect(r).toMatchObject({ ok: true, comeback: 20 });
    const reasons = (await db.select().from(schema.xpLedger)).map((x) => x.reason).sort();
    expect(reasons).toEqual(["atividade", "retomada"]);
  });

  it("deleting an activity keeps the XP it earned (audit M6)", async () => {
    const a = await user();
    const act = await activity(a, (await goal(a)).id);
    await plan.confirmPlan(db, a, [{ activityId: act.id, ...slotToday(10 * 60) }]);
    const [inst] = await db.select().from(schema.activityInstances);
    await plan.completeInstance(db, a, inst!.id, "completa", TZ, now);
    await plan.removeActivity(db, a, act.id);
    const rows = await db.select().from(schema.xpLedger);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.instanceId).toBeNull();
    expect(await pgFails(db.update(schema.xpLedger).set({ amount: 1 }))).toMatch(/append-only/);
  });

  it("an activity or instance can never point to another person's goal or activity", async () => {
    const a = await user("a@x.com"), b = await user("b@x.com");
    const gA = await goal(a);
    expect(await pgFails(activity(b, gA.id))).toMatch(/another person/);
    const actA = await activity(a, gA.id);
    expect(await pgFails(db.insert(schema.activityInstances).values({ userId: b, activityId: actA.id, slot: "[2026-11-26T10:00Z,2026-11-26T10:30Z)" }))).toMatch(/another person/);
  });

  it("confirming the plan again replaces the scheduled future, never the history", async () => {
    const a = await user();
    const act = await activity(a, (await goal(a)).id);
    const future = (d: string) => ({ activityId: act.id, start: zonedInstant(d, 420, TZ), end: zonedInstant(d, 450, TZ) });
    await plan.confirmPlan(db, a, [future("2030-01-01")]);
    await plan.confirmPlan(db, a, [future("2030-01-01"), future("2030-01-02")]);
    const statuses = (await db.select().from(schema.activityInstances)).map((i) => i.status).sort();
    expect(statuses).toEqual(["cancelled", "scheduled", "scheduled"]);
  });

  it("yesterday can still be checked in (\"esqueci de marcar\"); the day before cannot", async () => {
    const a = await user();
    const act = await activity(a, (await goal(a)).id);
    await plan.confirmPlan(db, a, [
      { activityId: act.id, start: zonedInstant("2026-11-25", 420, TZ), end: zonedInstant("2026-11-25", 450, TZ) },
      { activityId: act.id, start: zonedInstant("2026-11-24", 420, TZ), end: zonedInstant("2026-11-24", 450, TZ) },
    ]);
    const rows = await db.select({ id: schema.activityInstances.id, start: sql<string>`lower(${schema.activityInstances.slot})` }).from(schema.activityInstances);
    const y = rows.find((r) => new Date(r.start).toISOString().startsWith("2026-11-25"))!;
    const old = rows.find((r) => new Date(r.start).toISOString().startsWith("2026-11-24"))!;
    expect(await plan.completeInstance(db, a, y.id, "minima", TZ, now)).toMatchObject({ ok: true });
    expect(await plan.completeInstance(db, a, old.id, "completa", TZ, now)).toMatchObject({ ok: false });
    expect(await plan.skipInstance(db, a, old.id, "esqueci", TZ, now)).toBe(false);
    const [done] = await db.select().from(schema.activityInstances).where(eq(schema.activityInstances.id, y.id));
    expect(done!.doneVersion).toBe("minima");
  });

  it("a skipped activity keeps the reason; unknown reasons are refused by the database", async () => {
    const a = await user();
    const act = await activity(a, (await goal(a)).id);
    await plan.confirmPlan(db, a, [{ activityId: act.id, ...slotToday(11 * 60) }]);
    const [inst] = await db.select().from(schema.activityInstances);
    expect(await plan.skipInstance(db, a, inst!.id, "deixei_depois", TZ, now)).toBe(true);
    const [row] = await db.select().from(schema.activityInstances);
    expect(row!.skipReason).toBe("deixei_depois");
    await pgFails(db.update(schema.activityInstances).set({ skipReason: "preguica" }));
  });

  it("the confirmed week rolls forward: missing days are filled once, never in the past, never twice", async () => {
    const a = await user();
    const g = await goal(a);
    await db.insert(schema.routines).values({ userId: a, sleepStart: "23:00", sleepEnd: "07:00", workHours: 8, workStart: "09:00", studyHours: 0, commuteHours: 1, careHours: 1, stress: "medio" });
    await plan.saveFocusGuard(db, a, ["saude_fisica:exercicios"], ["esfera_intima:familiar"]);
    const act = await activity(a, g.id);
    await db.update(schema.activities).set({ days: 127, period: "noite" }).where(eq(schema.activities.id, act.id));
    await db.update(schema.profiles).set({ timezone: TZ, planConfirmedAt: new Date() }).where(eq(schema.profiles.userId, a));
    const n1 = await plan.ensureScheduled(db, a, now);
    expect(n1).toBe(7); // today 12:00 local, evening slot still ahead → 7 days
    const [n2, n3] = await Promise.all([plan.ensureScheduled(db, a, now), plan.ensureScheduled(db, a, now)]);
    expect(n2 + n3).toBe(0);
    const later = new Date(now.getTime() + 3 * 86_400_000);
    expect(await plan.ensureScheduled(db, a, later)).toBe(3);
    /* an activity added after the confirmation waits for the next confirmation */
    const extra = await activity(a, g.id);
    await db.update(schema.activities).set({ createdAt: new Date(Date.now() + 60_000) }).where(eq(schema.activities.id, extra.id));
    expect(await plan.ensureScheduled(db, a, new Date(now.getTime() + 4 * 86_400_000))).toBe(1);
    const rows = await db.select().from(schema.activityInstances).where(eq(schema.activityInstances.activityId, extra.id));
    expect(rows).toHaveLength(0);
  });

  it("goal progress credits 2 minutes for the short version; the weekly review is one per week", async () => {
    const a = await user();
    const g = await goal(a);
    await db.update(schema.goals).set({ estimatedHours: 10 }).where(eq(schema.goals.id, g.id));
    const act = await activity(a, g.id);
    await plan.confirmPlan(db, a, [{ activityId: act.id, ...slotToday(7 * 60) }, { activityId: act.id, ...slotToday(8 * 60) }]);
    const insts = await db.select().from(schema.activityInstances);
    await plan.completeInstance(db, a, insts[0]!.id, "completa", TZ, now);
    await plan.completeInstance(db, a, insts[1]!.id, "minima", TZ, now);
    const o = await plan.goalsOverview(db, a, TZ, now);
    expect(o.goals[0]).toMatchObject({ doneMinutes: 32, weekPlanned: 2, weekDone: 2 });
    const base = { weekStart: "2026-11-22", planned: 2, done: 2, goalId: g.id, want: 8, ifEasy: true, obstacle: "esqueci" as const, cause: 7, agreed: true, note: null };
    await plan.saveWeeklyReview(db, a, base);
    await plan.saveWeeklyReview(db, a, { ...base, cause: 5, agreed: false });
    const reviews = await db.select().from(schema.weeklyReviews);
    expect(reviews).toHaveLength(1);
    expect(reviews[0]).toMatchObject({ cause: 5, agreed: false });
    const b = await user("b@x.com");
    expect(await pgFails(plan.saveWeeklyReview(db, b, base))).toMatch(/another person/);
  });

  it("the game is paid only for XP earned since the last visit", async () => {
    const a = await user();
    await db.insert(schema.xpLedger).values({ userId: a, amount: 40, reason: "atividade" });
    expect(await plan.gameLife(db, a, TZ)).toMatchObject({ xp: 40, gainedXp: 40 });
    expect(await plan.gameLife(db, a, TZ)).toMatchObject({ xp: 40, gainedXp: 0 });
    await db.insert(schema.xpLedger).values({ userId: a, amount: 15, reason: "atividade" });
    expect(await plan.gameLife(db, a, TZ)).toMatchObject({ xp: 55, gainedXp: 15 });
  });

  it("the shared rate limiter counts per key within a window and resets after it", async () => {
    expect(await repo.hitRateLimit(db, "k1", 60_000)).toBe(1);
    expect(await repo.hitRateLimit(db, "k1", 60_000)).toBe(2);
    expect(await repo.hitRateLimit(db, "k2", 60_000)).toBe(1);
    await db.update(schema.rateLimits).set({ windowEnd: new Date(Date.now() - 1000) }).where(eq(schema.rateLimits.key, "k1"));
    expect(await repo.hitRateLimit(db, "k1", 60_000)).toBe(1);
    await repo.clearRateLimit(db, "k1");
    expect(await repo.hitRateLimit(db, "k1", 60_000)).toBe(1);
  });

  it("vision versions accumulate; the export includes the plan", async () => {
    const a = await user();
    const v = { statement: "Em 5 anos, eu vivo com energia e trabalho com robótica.", portrait: "Acordo cedo. Treino.", identities: { SAUDE: "x", RELACOES: "x", PESSOAL: "x", PROFISSIONAL: "x" }, values: ["a", "b", "c"], feared: null, recognition: 6, plausibility: 6 };
    await plan.saveVision(db, a, v);
    await plan.saveVision(db, a, { ...v, recognition: 7 });
    expect((await plan.planSnapshot(db, a)).vision).toMatchObject({ version: 2, recognition: 7 });
    await pgFails(plan.saveVision(db, a, { ...v, values: ["a", "b"] }));
    await plan.saveFocusGuard(db, a, ["saude_fisica:exercicios"], ["esfera_intima:familiar"]);
    const e = await repo.exportUserData(db, a);
    expect(e.visions).toHaveLength(2);
    expect(e.focusAndGuard).toHaveLength(2);
    expect(Object.keys(e)).toEqual(expect.arrayContaining(["safetyEvents", "routine", "activityInstances", "checkins", "sessions", "discoverySessions"]));
  });

  it("measurable goals: readings belong to the owner, the route comes from the last reading, the monthly analysis is one per month", async () => {
    const a = await user();
    const b = await user("b@x.com");
    await plan.saveFocusGuard(db, a, ["saude_fisica:exercicios"], ["esfera_intima:familiar"]);
    const draft = { microKey: "saude_fisica:exercicios", title: "Meia maratona", definitionOfDone: "Terminar 21 km", motives: { external: 1, introjected: 2, identified: 7, intrinsic: 6 }, priceText: "menos noites", pressuredAxes: [], priceDecision: "aceito" as const, obstacle: "cansaço", ifThen: "Se eu chegar cansado, então eu ando 2 minutos", estimatedHours: 120, deadlineWeeks: 52, indicator: "km sem parar", unit: "km", baseline: 3, target: 21, quarterNotes: ["", "", "", ""] };
    await plan.saveGoal(db, a, draft as never, 5, "2026-01-15");
    await plan.saveGoal(db, a, { ...draft, target: 22 } as never, 5, "2026-06-01");
    const [g] = await db.select().from(schema.goals).where(eq(schema.goals.userId, a));
    expect(g).toMatchObject({ startDate: "2026-01-15", target: 22 });
    expect(await plan.addMeasurement(db, b, g!.id, 10, "2026-07-15", null)).toBe(false);
    expect(await plan.addMeasurement(db, a, g!.id, 12, "2026-07-15", null)).toBe(true);
    const o = await plan.goalsOverview(db, a, TZ, new Date("2026-07-16T15:00:00Z"));
    expect(o.goals[0]!.route?.route).toBe("na_rota");
    expect(o.goals[0]!.current).toBe(12);
    expect(o.monthly.due).toBe(true);
    await plan.saveMonthlyReview(db, a, "2026-07-01", 6, null);
    await plan.saveMonthlyReview(db, a, "2026-07-01", 4, "mês corrido");
    expect(await db.select().from(schema.monthlyReviews).where(eq(schema.monthlyReviews.userId, a))).toHaveLength(1);
    expect((await plan.goalsOverview(db, a, TZ, new Date("2026-07-20T15:00:00Z"))).monthly.due).toBe(false);
    /* the database refuses a goal with an indicator but no numbers */
    await pgFails(db.insert(schema.goals).values({ userId: a, horizonYears: 1, microKey: "saude_fisica:alimentacao", title: "x", priceText: "y", priceDecision: "aceito", indicator: "kg" }));
  });

  it("compensation: counted from yesterday's undone activities, capped, lowered by a late check-in, zero on a heavy day", async () => {
    const a = await user();
    const act = await activity(a, (await goal(a)).id);
    const y = (h: number) => ({ activityId: act.id, start: zonedInstant("2026-11-25", h * 60, TZ), end: zonedInstant("2026-11-25", h * 60 + 30, TZ) });
    await plan.confirmPlan(db, a, [y(7), y(9), y(11)]);
    await db.update(schema.profiles).set({ planConfirmedAt: new Date("2026-11-20T12:00:00Z") }).where(eq(schema.profiles.userId, a));
    expect(await plan.yesterdayPenalty(db, a, TZ, now)).toBeNull(); // no kind chosen yet
    await plan.savePenaltyKind(db, a, "agua");
    /* nothing registered since the 20th: yesterday is part of an absence, the return is welcomed, never billed */
    expect(await plan.yesterdayPenalty(db, a, TZ, now)).toEqual({ welcome: true });
    /* active the day before yesterday: yesterday is a slip */
    await db.update(schema.profiles).set({ planConfirmedAt: new Date("2026-11-24T15:00:00Z") }).where(eq(schema.profiles.userId, a));
    expect(await plan.yesterdayPenalty(db, a, TZ, now)).toMatchObject({ day: "2026-11-25", missed: 3, amount: 750, done: false });
    const ids = (await db.select({ id: schema.activityInstances.id }).from(schema.activityInstances).where(eq(schema.activityInstances.userId, a))).map((r) => r.id);
    await plan.completeInstance(db, a, ids[0]!, "completa", TZ, now);
    expect(await plan.yesterdayPenalty(db, a, TZ, now)).toMatchObject({ missed: 2, amount: 500 });
    expect(await plan.completePenalty(db, a, "2026-11-25")).toBe(true);
    expect(await plan.completePenalty(db, a, "2026-11-25")).toBe(false);
    expect(await plan.yesterdayPenalty(db, a, TZ, now)).toMatchObject({ done: true });
    await db.delete(schema.penalties).where(eq(schema.penalties.userId, a));
    await plan.skipInstance(db, a, ids[1]!, "vida_pesada", TZ, now);
    expect(await plan.yesterdayPenalty(db, a, TZ, now)).toBeNull();
    await pgFails(db.insert(schema.penalties).values({ userId: a, day: "2026-11-24", kind: "agua", missed: 9, amount: 5000 }));
    const e = await repo.exportUserData(db, a);
    expect(Object.keys(e)).toEqual(expect.arrayContaining(["goalMeasurements", "monthlyReviews", "penalties", "weeklyReviews"]));
  });

  it("milestone goals, decisions and parking: ticked in place, a parked goal stops its future activities and comes back", async () => {
    const a = await user();
    const b = await user("b@x.com");
    await plan.saveFocusGuard(db, a, ["saude_fisica:exercicios"], ["esfera_intima:familiar"]);
    const draft = { microKey: "saude_fisica:exercicios", title: "Ser presente", definitionOfDone: "Eles me sentem presente", motives: { external: 1, introjected: 2, identified: 7, intrinsic: 6 }, priceText: "menos noites", pressuredAxes: [], priceDecision: "aceito" as const, obstacle: "cansaço", ifThen: "Se eu chegar cansado, então eu ando 2 minutos", estimatedHours: 60, deadlineWeeks: 52, kind: "marcos" as const, indicator: null, unit: null, baseline: null, target: null, quarterNotes: ["um", "dois", "três", "quatro"] };
    await plan.saveGoal(db, a, draft as never, 5, "2026-01-15");
    const [g] = await db.select().from(schema.goals).where(eq(schema.goals.userId, a));
    expect(g).toMatchObject({ kind: "marcos", milestonesDone: [false, false, false, false] });
    /* the second milestone opens with its quarter (2026-04-15), never before */
    expect(await plan.setMilestone(db, a, g!.id, 1, true, "2026-03-01")).toBe("fechado");
    expect(await plan.setMilestone(db, a, g!.id, 1, true, "2026-04-15")).toBe(true);
    expect(await plan.setMilestone(db, b, g!.id, 0, true, "2026-04-15")).toBe(false);
    await plan.saveGoal(db, a, { ...draft, title: "Ser presente com a família" } as never, 5, "2026-06-01");
    let o = await plan.goalsOverview(db, a, TZ, new Date("2026-04-20T15:00:00Z"));
    expect(o.goals[0]!.milestones!.map((x) => x.done)).toEqual([false, true, false, false]); // rewriting keeps what was ticked
    expect(o.goals[0]!.route?.route).toBe("na_rota");
    /* a milestone goal without its four milestones is refused by the database */
    await pgFails(db.insert(schema.goals).values({ userId: a, horizonYears: 1, microKey: "saude_fisica:alimentacao", title: "x", priceText: "y", priceDecision: "aceito", kind: "marcos", startDate: "2026-01-15", quarterNotes: ["a"], milestonesDone: [false] }));
    /* park: future activities stop, history stays, decision recorded; another person cannot decide */
    const act = await activity(a, g!.id);
    await plan.confirmPlan(db, a, [{ activityId: act.id, start: new Date(Date.now() + 86_400_000), end: new Date(Date.now() + 86_400_000 + 1_800_000) }]);
    expect(await plan.decideGoal(db, b, g!.id, "estacionar", "2026-04-20", "fora")).toBe(false);
    expect(await plan.decideGoal(db, a, g!.id, "estacionar", "2026-04-20", "fora")).toBe(true);
    const inst = await db.select().from(schema.activityInstances).where(eq(schema.activityInstances.userId, a));
    expect(inst.every((i) => i.status === "cancelled")).toBe(true);
    o = await plan.goalsOverview(db, a, TZ, new Date("2026-04-20T15:00:00Z"));
    expect(o.goals[0]).toMatchObject({ parked: true, route: null });
    await plan.decideGoal(db, a, g!.id, "retomar", "2026-04-21", null);
    expect((await plan.goalsOverview(db, a, TZ)).goals[0]!.parked).toBe(false);
    expect((await db.select().from(schema.goalDecisions).where(eq(schema.goalDecisions.userId, a))).map((d) => d.decision)).toEqual(["estacionar", "retomar"]);
    await pgFails(db.insert(schema.goalDecisions).values({ userId: b, goalId: g!.id, decidedOn: "2026-04-20", decision: "manter" }));
  });

  it("clarity pulses: 1 to 7, kept per moment, exported", async () => {
    const a = await user();
    expect(await plan.hasPulse(db, a, "inicio")).toBe(false);
    await plan.savePulse(db, a, "inicio", 3);
    await plan.savePulse(db, a, "visao", 5);
    expect(await plan.hasPulse(db, a, "inicio")).toBe(true);
    await pgFails(db.insert(schema.pulses).values({ userId: a, question: "clareza", moment: "inicio", value: 9 }));
    const e = await repo.exportUserData(db, a);
    expect((e.pulses as { value: number }[]).map((p) => p.value)).toEqual([3, 5]);
    expect(Object.keys(e)).toContain("goalDecisions");
  });
});
