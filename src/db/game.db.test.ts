/* The game's persistence, the hero's finds and the once-a-day notification, against a real PostgreSQL. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { sql } from "drizzle-orm";
import * as schema from "./schema";
import * as repo from "./repo";
import * as game from "./game-repo";
import type { Db } from "./client";
import { MAX_WAITING } from "@/domain/finds";

const url = process.env.TEST_DATABASE_URL;
const d = url ? describe : describe.skip;
let pool: Pool;
let db: Db;

d("game state, finds and notifications", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 3 });
    db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: "./drizzle" });
  });
  afterAll(async () => pool?.end());
  beforeEach(async () => {
    await db.execute(sql`TRUNCATE users, rate_limits, app_keys CASCADE`);
  });
  const user = async (email = "g@x.com") => ({ id: (await repo.createUser(db, email, "scrypt$hash"))! });

  it("finds are written once per window and stop piling up", async () => {
    const u = await user();
    const seen = new Date("2026-12-01T10:00:00Z"), now = new Date("2026-12-04T10:00:00Z");
    const a = await game.generateFinds(db, u.id, seen, now);
    const b = await game.generateFinds(db, u.id, seen, now);
    expect(b).toBe(0);
    const waiting = await game.waitingFinds(db, u.id);
    expect(waiting.length).toBe(a);
    expect(waiting.length).toBeLessThanOrEqual(MAX_WAITING);
    /* nothing after two days away: every find is within 48h of the last visit */
    for (const f of waiting) expect(f.foundAt.getTime() - seen.getTime()).toBeLessThanOrEqual(56 * 3_600_000);
  });

  it("the game saves its state and claims finds (only its own)", async () => {
    const u = await user(), other = await user("o@x.com");
    await game.generateFinds(db, u.id, new Date("2026-11-01T00:00:00Z"), new Date("2026-11-03T00:00:00Z"));
    await game.generateFinds(db, other.id, new Date("2026-11-01T00:00:00Z"), new Date("2026-11-03T00:00:00Z"));
    const mine = await game.waitingFinds(db, u.id), theirs = await game.waitingFinds(db, other.id);
    await game.saveGameState(db, u.id, { v: 1, introSeen: true }, [...mine.map((f) => f.id), ...theirs.map((f) => f.id)]);
    expect(await game.loadGameState(db, u.id)).toEqual({ v: 1, introSeen: true });
    expect((await game.waitingFinds(db, u.id)).length).toBe(0);
    expect((await game.waitingFinds(db, other.id)).length).toBe(theirs.length);
  });

  it("the database refuses an oversized game state", async () => {
    const u = await user();
    await expect(game.saveGameState(db, u.id, { blob: "x".repeat(70_000) }, [])).rejects.toThrow();
  });

  it("at most one notification a day per person", async () => {
    const u = await user();
    expect(await game.claimNotification(db, u.id, "2026-12-07", "dia", "a")).toBe(true);
    expect(await game.claimNotification(db, u.id, "2026-12-07", "achado", "b")).toBe(false);
    expect(await game.claimNotification(db, u.id, "2026-12-08", "dia", "c")).toBe(true);
  });

  it("the VAPID keys are created once and reused", async () => {
    let n = 0;
    const make = () => ({ publicKey: `p${++n}`, privateKey: "k" });
    const [a, b] = await Promise.all([game.getAppKey(db, "vapid", make), game.getAppKey(db, "vapid", make)]);
    expect(a).toEqual(b);
    expect(await game.getAppKey(db, "vapid", make)).toEqual(a);
  });

  it("subscriptions belong to one person and are removed with the account", async () => {
    const u = await user();
    await game.saveSubscription(db, u.id, { endpoint: "https://fcm.googleapis.com/fcm/send/x", p256dh: "B" + "a".repeat(86), auth: "c".repeat(22) });
    expect(await game.subscribedUsers(db)).toEqual([u.id]);
    await db.execute(sql`DELETE FROM users WHERE id = ${u.id}`);
    expect(await game.subscribedUsers(db)).toEqual([]);
  });
});
