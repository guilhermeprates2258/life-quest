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
    expect(await plan.skipInstance(db, b, inst!.id)).toBe(false);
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
    const v = { portrait: "Acordo cedo. Treino.", identities: { SAUDE: "x", RELACOES: "x", PESSOAL: "x", PROFISSIONAL: "x" }, values: ["a", "b", "c"], feared: null, recognition: 6, plausibility: 6 };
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
});
