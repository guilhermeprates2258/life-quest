/* Integration tests for the objectives in 5 and 3 years against a real PostgreSQL (TEST_DATABASE_URL). */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { sql } from "drizzle-orm";
import * as schema from "./schema";
import * as repo from "./repo";
import * as objectives from "./objective-repo";
import type { Db } from "./client";
import { OBJECTIVE_LIMITS } from "@/domain/objectives";

const url = process.env.TEST_DATABASE_URL;
const d = url ? describe : describe.skip;
let pool: Pool;
let db: Db;
const draft = (title: string, horizon: 5 | 3 = 5) => ({ horizon, microKey: "financas:fluxo_mensal", title, how: null });

d("objectives in 5 and 3 years", () => {
  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 3 });
    db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: "./drizzle" });
  });
  afterAll(async () => pool?.end());
  beforeEach(async () => {
    await db.execute(sql`TRUNCATE users, rate_limits CASCADE`);
  });
  const user = async (email = "a@exemplo.com") => (await repo.createUser(db, email, "scrypt$hash"))!;

  it("adds, marks, reopens and archives one person's objectives only", async () => {
    const a = await user();
    const b = await user("b@exemplo.com");
    const r = await objectives.addObjective(db, a, draft("Ter a casa própria quitada"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    await objectives.addObjective(db, a, draft("Juntar a entrada", 3));
    expect((await objectives.listObjectives(db, a)).map((o) => [o.horizon, o.title, o.done])).toEqual([[5, "Ter a casa própria quitada", false], [3, "Juntar a entrada", false]]);
    expect(await objectives.listObjectives(db, b)).toEqual([]);
    /* another person cannot touch it */
    expect(await objectives.setObjectiveDone(db, b, r.id, true)).toBe(false);
    expect(await objectives.archiveObjective(db, b, r.id)).toBe(false);
    expect(await objectives.setObjectiveDone(db, a, r.id, true)).toBe(true);
    expect((await objectives.listObjectives(db, a))[0]!.done).toBe(true);
    expect(await objectives.setObjectiveDone(db, a, r.id, false)).toBe(true);
    expect((await objectives.listObjectives(db, a))[0]!.done).toBe(false);
    expect(await objectives.archiveObjective(db, a, r.id)).toBe(true);
    expect((await objectives.listObjectives(db, a)).map((o) => o.title)).toEqual(["Juntar a entrada"]);
    /* the export carries them, archived included */
    expect((await repo.exportUserData(db, a)).objectives).toHaveLength(2);
  });

  it("limits each horizon", async () => {
    const a = await user();
    for (let i = 0; i < OBJECTIVE_LIMITS.perHorizon; i++) expect((await objectives.addObjective(db, a, draft(`Objetivo ${i + 1}`))).ok).toBe(true);
    expect((await objectives.addObjective(db, a, draft("Mais um"))).ok).toBe(false);
    expect((await objectives.addObjective(db, a, draft("Outro horizonte", 3))).ok).toBe(true);
  });

  it("the database refuses a 1-year horizon and a too short title", async () => {
    const a = await user();
    await expect(db.insert(schema.objectives).values({ userId: a, horizon: 1, microKey: "financas:fluxo_mensal", title: "Válido" })).rejects.toThrow();
    await expect(db.insert(schema.objectives).values({ userId: a, horizon: 5, microKey: "financas:fluxo_mensal", title: "ab" })).rejects.toThrow();
  });
});
