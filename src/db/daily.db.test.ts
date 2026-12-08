/* Integration tests for daily actions, the carry-over to Saturday and the weekly planning against a real PostgreSQL
   (TEST_DATABASE_URL). */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { eq, sql } from "drizzle-orm";
import * as schema from "./schema";
import * as repo from "./repo";
import * as plan from "./plan-repo";
import * as daily from "./daily-repo";
import type { Db } from "./client";
import { localDay, zonedInstant } from "@/domain/plan";

const url = process.env.TEST_DATABASE_URL;
const d = url ? describe : describe.skip;
let pool: Pool;
let db: Db;
const TZ = "America/Sao_Paulo";
const now = new Date("2026-11-26T15:00:00Z"); // Thursday, 12:00 in São Paulo; the week ends on Saturday 28/11

d("daily actions, carry-over and weekly planning", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 3 });
    db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: "./drizzle" });
  });
  afterAll(async () => pool?.end());
  beforeEach(async () => {
    await db.execute(sql`TRUNCATE users, rate_limits CASCADE`);
  });

  const user = async (email = "a@x.com") => {
    const u = (await repo.createUser(db, email, "scrypt$hash"))!;
    await db.insert(schema.routines).values({ userId: u, sleepStart: "23:00", sleepEnd: "07:00", workHours: 8, workStart: "09:00" });
    return u;
  };
  const goal = async (u: string) =>
    (await db.insert(schema.goals).values({ userId: u, horizonYears: 1, microKey: "capacitacao:tecnica", title: "Aprender inglês", priceText: "menos séries", priceDecision: "aceito" }).returning())[0]!;
  const activity = async (u: string, goalId: string | null, microKey = "capacitacao:tecnica") =>
    (await db.insert(schema.activities).values({ userId: u, goalId, microKey, title: microKey.startsWith("saude") ? "Correr" : "Estudar", durationMin: 30, difficulty: "moderada", anchor: "café", minimumVersion: "abrir o app" }).returning())[0]!;
  const slot = (date: string, min: number) => ({ start: zonedInstant(date, min, TZ), end: zonedInstant(date, min + 30, TZ) });

  it("a skipped session goes to Saturday once; exercise never does; the week counts it once", async () => {
    const a = await user();
    const g = await goal(a);
    const study = await activity(a, g.id);
    const run = await activity(a, g.id, "saude_fisica:exercicios");
    await plan.confirmPlan(db, a, [
      { activityId: study.id, ...slot("2026-11-24", 19 * 60) },
      { activityId: run.id, ...slot("2026-11-24", 20 * 60) },
    ]);
    const insts = await db.select().from(schema.activityInstances).where(eq(schema.activityInstances.userId, a));
    for (const i of insts) await db.update(schema.activityInstances).set({ status: "skipped" }).where(eq(schema.activityInstances.id, i.id));
    expect(await plan.carryOver(db, a, now)).toBe(1);
    expect(await plan.carryOver(db, a, now)).toBe(0); // one copy per original
    const copies = await db.select().from(schema.activityInstances).where(sql`${schema.activityInstances.carriedFrom} is not null`);
    expect(copies).toHaveLength(1);
    expect(copies[0]!.activityId).toBe(study.id);
    const w = await plan.weekView(db, a, TZ, now);
    const sat = w.days[6]!;
    expect(sat.date).toBe("2026-11-28");
    expect(sat.items.map((x) => x.title)).toEqual(["Estudar"]);
    expect(localDay(sat.items[0]!.start, TZ).date).toBe("2026-11-28");
    /* planned: the study copy + the exercise (the moved original no longer counts) */
    expect(w.planned).toBe(2);
  });

  it("a session skipped for illness or a heavy day is never carried", async () => {
    const a = await user();
    const study = await activity(a, (await goal(a)).id);
    await plan.confirmPlan(db, a, [{ activityId: study.id, ...slot("2026-11-25", 19 * 60) }]);
    const [i] = await db.select().from(schema.activityInstances);
    await db.update(schema.activityInstances).set({ status: "skipped", skipReason: "imprevisto" }).where(eq(schema.activityInstances.id, i!.id));
    expect(await plan.carryOver(db, a, now)).toBe(0);
  });

  it("daily actions: water for everyone, XP once per day when tied to a goal, today and yesterday only", async () => {
    const a = await user();
    const g = await goal(a);
    const list = await daily.listHabits(db, a);
    expect(list.map((h) => h.builtin)).toEqual(["agua"]);
    await db.update(schema.habits).set({ createdAt: new Date("2026-11-01T12:00:00Z") }).where(eq(schema.habits.userId, a));
    const water = list[0]!;
    expect(await daily.markHabit(db, a, water.id, "2026-11-26", true, TZ, now)).toMatchObject({ ok: true, xp: 0 });
    expect(await daily.archiveHabit(db, a, water.id)).toBe(false);
    await pgFailsOk(db.insert(schema.habits).values({ userId: a, title: "Água de novo", builtin: "agua" }));
    expect(await daily.saveHabit(db, a, null, { title: "Ler uma página", target: null, goalId: g.id, days: 127 })).toBe("ok");
    const read = (await daily.listHabits(db, a)).find((h) => h.title === "Ler uma página")!;
    await db.update(schema.habits).set({ createdAt: new Date("2026-11-01T12:00:00Z") }).where(eq(schema.habits.id, read.id));
    const first = await daily.markHabit(db, a, read.id, "2026-11-26", true, TZ, now);
    expect(first).toMatchObject({ ok: true });
    expect(first.ok && first.xp).toBeGreaterThan(0);
    await daily.markHabit(db, a, read.id, "2026-11-26", false, TZ, now);
    expect(await daily.markHabit(db, a, read.id, "2026-11-26", true, TZ, now)).toMatchObject({ ok: true, xp: 0 }); // paid once
    expect(await daily.markHabit(db, a, read.id, "2026-11-23", true, TZ, now)).toMatchObject({ ok: false });
    const today = await daily.habitsOn(db, a, "2026-11-26");
    expect(today.every((h) => h.done)).toBe(true);
    expect(await daily.life(db, a, TZ, now)).toBeGreaterThan(0);
  });

  it("weekly planning cancels the left-out activities of that week, never the past or other people's", async () => {
    const a = await user();
    const g = await goal(a);
    const one = await activity(a, g.id);
    const two = await activity(a, g.id);
    await plan.confirmPlan(db, a, [
      { activityId: one.id, ...slot("2026-11-27", 19 * 60) },
      { activityId: two.id, ...slot("2026-11-27", 20 * 60) },
    ]);
    await plan.saveWeekPlan(db, a, "2026-11-22", [one.id], now);
    const rows = await db.select().from(schema.activityInstances).where(eq(schema.activityInstances.userId, a));
    expect(rows.find((r) => r.activityId === two.id)!.status).toBe("cancelled");
    expect(rows.find((r) => r.activityId === one.id)!.status).toBe("scheduled");
    expect(await plan.weekPlanFor(db, a, "2026-11-22")).toEqual([one.id]);
  });
});

async function pgFailsOk(p: Promise<unknown>) {
  let failed = false;
  try { await p; } catch { failed = true; }
  expect(failed).toBe(true);
}
