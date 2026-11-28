/* Integration tests against a real PostgreSQL (TEST_DATABASE_URL). They prove the guarantees the product promises are
   enforced by the database itself, not only by application code. Skipped when no test database is configured. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { sql } from "drizzle-orm";
import * as schema from "./schema";
import * as repo from "./repo";
import type { Db } from "./client";

const url = process.env.TEST_DATABASE_URL;
const d = url ? describe : describe.skip;

let pool: Pool;

/** Drizzle wraps driver errors; the PostgreSQL message is in `cause`. */
async function pgFails(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    const err = e as { message?: string; cause?: { message?: string; constraint?: string } };
    return [err.cause?.message, err.cause?.constraint, err.message].filter(Boolean).join(" | ");
  }
  throw new Error("expected the database to refuse this");
}
let db: Db;

d("database guarantees", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 3 });
    db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: "./drizzle" });
  });
  afterAll(async () => pool?.end());
  beforeEach(async () => {
    await db.execute(sql`TRUNCATE users CASCADE`);
  });

  const user = async (email = "a@x.com") => (await repo.createUser(db, email, "scrypt$hash"))!;

  it("emails are unique regardless of case", async () => {
    expect(await repo.createUser(db, "Ana@Example.com", "h")).toBeTruthy();
    expect(await repo.createUser(db, "ana@example.com", "h")).toBeNull();
    expect((await repo.findUserByEmail(db, "ANA@example.com"))?.email).toBe("Ana@Example.com");
  });

  it("sessions expire and resolve to their own user only", async () => {
    const a = await user("a@x.com");
    await repo.createSession(db, a, "tok-a", new Date(Date.now() + 60_000));
    await repo.createSession(db, a, "tok-old", new Date(Date.now() - 60_000));
    expect((await repo.userForSession(db, "tok-a"))?.userId).toBe(a);
    expect(await repo.userForSession(db, "tok-old")).toBeNull();
    expect(await repo.userForSession(db, "nope")).toBeNull();
  });

  it("resumes onboarding at the first missing step, from saved data only", async () => {
    const a = await user();
    let s = await repo.onboardingSnapshot(db, a);
    expect(s.agreedAt).toBeNull();
    await repo.acceptAgreement(db, a);
    await repo.saveProfile(db, a, "  Guilherme   Prates ", 1995);
    await repo.saveHero(db, a, { model: "m", name: "Gui", hair: "orig" });
    await repo.saveWheel(db, a, [...Array(23).fill(5), null], false);
    s = await repo.onboardingSnapshot(db, a);
    expect(s.displayName).toBe("Guilherme Prates");
    expect(s.wheelComplete).toBe(false);
    expect(s.importance).toBeNull();
    const draft = await repo.latestWheel(db, a);
    await repo.saveWheel(db, a, Array(24).fill(6), true);
    expect((await repo.latestWheel(db, a))!.id).toBe(draft!.id); // the draft was completed, not duplicated
    await repo.saveWheel(db, a, Array(24).fill(7), true);
    expect((await repo.latestWheel(db, a))!.id).toBe(draft!.id); // adjusting before confirming edits the same row (audit M3)
    expect((await repo.onboardingSnapshot(db, a)).wheelComplete).toBe(false); // complete, but not confirmed yet
    expect(await repo.finalizeWheel(db, a)).toBe(true);
    expect((await repo.onboardingSnapshot(db, a)).wheelComplete).toBe(true);
    await repo.saveWheel(db, a, Array(24).fill(8), true);
    expect((await repo.latestWheel(db, a))!.id).not.toBe(draft!.id); // after confirming, a new wheel is history
    await repo.saveImportance(db, a, []);
    s = await repo.onboardingSnapshot(db, a);
    expect(s.importance).toEqual([]); // "none marked" is an answer
  });

  it("refuses wheels with the wrong size or out-of-range scores", async () => {
    const a = await user();
    await pgFails(repo.saveWheel(db, a, Array(23).fill(5), true));
    await pgFails(repo.saveWheel(db, a, [...Array(23).fill(5), 11], true));
    await pgFails(repo.saveWheel(db, a, [...Array(23).fill(5), null], true)); // "complete" with a blank area
  });

  it("R4.3: two scheduled activities of the same person can never overlap", async () => {
    const a = await user("a@x.com"), b = await user("b@x.com");
    const [act] = await db.insert(schema.activities).values({ userId: a, microKey: "saude_fisica:exercicios", title: "Caminhar", durationMin: 30, difficulty: "leve" }).returning();
    const [actB] = await db.insert(schema.activities).values({ userId: b, microKey: "saude_fisica:exercicios", title: "Caminhar", durationMin: 30, difficulty: "leve" }).returning();
    const ins = (userId: string, activityId: string, slot: string, status = "scheduled") => db.insert(schema.activityInstances).values({ userId, activityId, slot, status });
    await ins(a, act!.id, "[2026-11-26 18:00-03,2026-11-26 18:30-03)");
    expect(await pgFails(ins(a, act!.id, "[2026-11-26 18:15-03,2026-11-26 18:45-03)"))).toMatch(/no_overlap|conflicting key/);
    await ins(a, act!.id, "[2026-11-26 18:30-03,2026-11-26 19:00-03)"); // touching is fine
    await ins(b, actB!.id, "[2026-11-26 18:00-03,2026-11-26 18:30-03)"); // another person, same time
    await ins(a, act!.id, "[2026-11-26 18:00-03,2026-11-26 18:30-03)", "cancelled"); // cancelled rows don't block
  });

  it("R5: the XP ledger is append-only and leaves only with the account", async () => {
    const a = await user();
    await db.insert(schema.xpLedger).values({ userId: a, amount: 25, reason: "atividade" });
    expect(await pgFails(db.update(schema.xpLedger).set({ amount: 999 }))).toMatch(/append-only/);
    expect(await pgFails(db.delete(schema.xpLedger))).toMatch(/only with the account/);
    await pgFails(db.insert(schema.xpLedger).values({ userId: a, amount: -5, reason: "atividade" }));
    await repo.deleteAccount(db, a);
    const left = await db.execute(sql`select count(*)::int as n from xp_ledger`);
    expect((left.rows[0] as { n: number }).n).toBe(0);
  });

  it("R2.5: the database refuses empty or long evidence", async () => {
    const a = await user();
    await repo.saveInsights(db, a, (await repo.openDiscovery(db, a)).id, [{ evidence: "só quero deitar" }]);
    await pgFails(repo.saveInsights(db, a, null as unknown as string, [{ evidence: "  " }]));
    const long = Array.from({ length: 16 }, (_, i) => "p" + i).join(" ");
    await pgFails(repo.saveInsights(db, a, null as unknown as string, [{ evidence: long }]));
  });

  it("R3: a 1-year goal needs a declared price, and the chain stays within one person", async () => {
    const a = await user("a@x.com"), b = await user("b@x.com");
    await pgFails(db.insert(schema.goals).values({ userId: a, horizonYears: 1, title: "Terminar a faculdade" }));
    const [ten] = await db.insert(schema.goals).values({ userId: a, horizonYears: 10, title: "Trabalhar com robótica" }).returning();
    await db.insert(schema.goals).values({ userId: a, parentId: ten!.id, horizonYears: 5, title: "Portfólio" });
    expect(await pgFails(db.insert(schema.goals).values({ userId: b, parentId: ten!.id, horizonYears: 5, title: "x" }))).toMatch(/another person/);
  });

  it("R1.3: reads are scoped to the signed-in person", async () => {
    const a = await user("a@x.com"), b = await user("b@x.com");
    const sa = await repo.openDiscovery(db, a);
    await repo.addQuestion(db, a, sa.id, 0, "lacuna", false, "?");
    await repo.answerTurn(db, a, sa.id, 0, "resposta da A");
    expect(await repo.listTurns(db, b, sa.id)).toEqual([]);
    expect(await repo.answerTurn(db, b, sa.id, 0, "invasão")).toBe(false);
    expect((await repo.listTurns(db, a, sa.id))[0]!.answer).toBe("resposta da A");
  });

  it("R1.4: deleting the account removes every personal row", async () => {
    const a = await user("a@x.com"), b = await user("b@x.com");
    await repo.saveWheel(db, a, Array(24).fill(5), true);
    await repo.saveImportance(db, a, ["saude_mental:repouso"]);
    const s = await repo.openDiscovery(db, a);
    await repo.saveInsights(db, a, s.id, [{ evidence: "quero descansar mais" }]);
    await repo.saveWheel(db, b, Array(24).fill(5), true);
    await repo.deleteAccount(db, a);
    for (const tbl of ["profiles", "wheel_assessments", "importance_marks", "discovery_sessions", "insights", "sessions"]) {
      const r = await db.execute(sql.raw(`select count(*)::int as n from ${tbl} where user_id = '${a}'`));
      expect((r.rows[0] as { n: number }).n, tbl).toBe(0);
    }
    expect(await repo.latestWheel(db, b)).not.toBeNull();
  });

  it("exports everything stored about the person (LGPD access)", async () => {
    const a = await user();
    await repo.saveProfile(db, a, "Gui", 1995);
    const e = await repo.exportUserData(db, a);
    expect(e.account?.email).toBe("a@x.com");
    expect(e.profile?.displayName).toBe("Gui");
    expect(JSON.stringify(e)).not.toContain("password");
  });
});
