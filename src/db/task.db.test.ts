/* Integration tests for the tasks of the week against a real PostgreSQL (TEST_DATABASE_URL). */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { sql } from "drizzle-orm";
import * as schema from "./schema";
import * as repo from "./repo";
import * as tasks from "./task-repo";
import { totalXp } from "./plan-repo";
import type { Db } from "./client";
import { TASK_DAY_MAX, TASK_XP } from "@/domain/tasks";

const url = process.env.TEST_DATABASE_URL;
const d = url ? describe : describe.skip;
let pool: Pool;
let db: Db;
const TZ = "America/Sao_Paulo";
const now = new Date("2026-12-08T15:00:00Z"); // Tuesday, 12:00 in São Paulo; the week starts on Sunday 06/12
const WEEK = "2026-12-06";
const draft = (title: string, day: string | null = null, done = false) => ({ title, microKey: "financas:fluxo_mensal", weekStart: WEEK, day, done });

d("tasks of the week", () => {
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

  it("pays 3 XP for five tasks a day, then nothing; the day's list shows them", async () => {
    const a = await user();
    const xps: number[] = [];
    for (let i = 0; i < TASK_DAY_MAX + 1; i++) {
      const r = await tasks.addTask(db, a, draft(`Tarefa ${i + 1}`, "2026-12-08", true), TZ, now);
      expect(r.ok).toBe(true);
      if (r.ok) xps.push(r.xp);
    }
    expect(xps).toEqual([...Array(TASK_DAY_MAX).fill(TASK_XP), 0]);
    expect(await totalXp(db, a)).toBe(TASK_DAY_MAX * TASK_XP);
    const list = await tasks.tasksOn(db, a, "2026-12-08");
    expect(list).toHaveLength(TASK_DAY_MAX + 1);
    expect(list.filter((x) => x.xp === 0)).toHaveLength(1);
  });

  it("unmarking keeps the XP and marking again pays nothing more", async () => {
    const a = await user();
    const r = await tasks.addTask(db, a, draft("Pagar as contas"), TZ, now);
    expect(r).toMatchObject({ ok: true, xp: 0 });
    const [task] = await tasks.tasksOfWeek(db, a, WEEK);
    expect((await tasks.markTask(db, a, task!.id, true, TZ, now)) as { xp: number }).toMatchObject({ xp: TASK_XP });
    expect(await tasks.markTask(db, a, task!.id, false, TZ, now)).toMatchObject({ ok: true });
    expect((await tasks.tasksOfWeek(db, a, WEEK))[0]!.doneDay).toBeNull();
    expect(await tasks.markTask(db, a, task!.id, true, TZ, now)).toMatchObject({ ok: true, xp: 0 });
    expect(await totalXp(db, a)).toBe(TASK_XP);
  });

  it("a task for any day shows all week until done; a future day cannot be marked yet", async () => {
    const a = await user();
    await tasks.addTask(db, a, draft("Comprar leite e pão"), TZ, now);
    await tasks.addTask(db, a, draft("Levar o carro ao mecânico", "2026-12-10"), TZ, now);
    expect((await tasks.tasksOn(db, a, "2026-12-09")).map((x) => x.title)).toEqual(["Comprar leite e pão"]);
    expect((await tasks.tasksOn(db, a, "2026-12-10")).map((x) => x.title)).toEqual(["Levar o carro ao mecânico", "Comprar leite e pão"]);
    const car = (await tasks.tasksOfWeek(db, a, WEEK)).find((x) => x.day)!;
    expect(await tasks.markTask(db, a, car.id, true, TZ, now)).toMatchObject({ ok: false });
  });

  it("only the owner sees, marks or removes a task; removing keeps the XP", async () => {
    const a = await user();
    const b = await user("b@x.com");
    await tasks.addTask(db, a, draft("Arrumar a casa", null, true), TZ, now);
    const [task] = await tasks.tasksOfWeek(db, a, WEEK);
    expect(await tasks.tasksOfWeek(db, b, WEEK)).toEqual([]);
    expect(await tasks.markTask(db, b, task!.id, false, TZ, now)).toMatchObject({ ok: false });
    expect(await tasks.archiveTask(db, b, task!.id)).toBe(false);
    expect(await tasks.archiveTask(db, a, task!.id)).toBe(true);
    expect(await tasks.tasksOfWeek(db, a, WEEK)).toEqual([]);
    expect(await totalXp(db, a)).toBe(TASK_XP);
  });

  it("the database refuses a day outside the week", async () => {
    const a = await user();
    await expect(db.insert(schema.tasks).values({ userId: a, title: "Fora", microKey: "financas:fluxo_mensal", weekStart: WEEK, day: "2026-12-13" })).rejects.toThrow();
    await expect(db.insert(schema.tasks).values({ userId: a, title: "Fora", microKey: "financas:fluxo_mensal", weekStart: "2026-12-07" })).rejects.toThrow();
  });
});
