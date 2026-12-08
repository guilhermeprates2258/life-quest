import { describe, expect, it } from "vitest";
import { TASK_DAY_MAX, TASK_SUGGEST, TASK_XP, taskOnDay, taskXp, validateTask } from "./tasks";
import { isMicroKey } from "./taxonomy";
import { XP_BASE } from "./progression";

const today = "2026-12-08"; // Tuesday; the week starts on Sunday 06/12
const base = { title: "levar o carro ao mecânico", microKey: "financas:fluxo_mensal", weekStart: "2026-12-06" };

describe("tasks of the week", () => {
  it("pays less than the lightest micrometa, and only five a day", () => {
    expect(TASK_XP).toBeLessThan(XP_BASE.leve);
    expect([0, 1, 2, 3, 4].map(taskXp)).toEqual(Array(5).fill(TASK_XP));
    expect(taskXp(TASK_DAY_MAX)).toBe(0);
    expect(taskXp(TASK_DAY_MAX + 3)).toBe(0);
  });

  it("every suggestion has a real area, or none when only the person can say", () => {
    for (const [title, key] of TASK_SUGGEST) {
      expect(title.length).toBeGreaterThan(2);
      expect(key === "" || isMicroKey(key)).toBe(true);
    }
  });

  it("accepts a task on a day of the week, or on any day", () => {
    const a = validateTask({ ...base, day: "2026-12-10" }, today);
    expect(a.ok && a.task).toEqual({ title: "Levar o carro ao mecânico", microKey: "financas:fluxo_mensal", weekStart: "2026-12-06", day: "2026-12-10", done: false });
    const b = validateTask({ ...base, day: "" }, today);
    expect(b.ok && b.task.day).toBeNull();
  });

  it("'Já fiz' places the task today", () => {
    const r = validateTask({ ...base, day: "2026-12-11", done: true }, today);
    expect(r.ok && r.task).toMatchObject({ day: today, done: true });
  });

  it("refuses a missing area, a past day, a day outside the week and a past week", () => {
    expect(validateTask({ ...base, microKey: "" }, today)).toMatchObject({ ok: false, field: "microKey" });
    expect(validateTask({ ...base, day: "2026-12-07" }, today)).toMatchObject({ ok: false, field: "day" });
    expect(validateTask({ ...base, day: "2026-12-13" }, today)).toMatchObject({ ok: false, field: "day" });
    expect(validateTask({ ...base, weekStart: "2026-11-29" }, today)).toMatchObject({ ok: false, field: "weekStart" });
    expect(validateTask({ ...base, weekStart: "2026-12-07" }, today)).toMatchObject({ ok: false, field: "weekStart" });
    expect(validateTask({ ...base, title: "x" }, today)).toMatchObject({ ok: false, field: "title" });
  });

  it("a task for any day shows every day of its week until it is done", () => {
    const t = { weekStart: "2026-12-06", day: null, doneDay: null };
    expect(taskOnDay(t, "2026-12-06")).toBe(true);
    expect(taskOnDay(t, "2026-12-12")).toBe(true);
    expect(taskOnDay(t, "2026-12-13")).toBe(false);
    const done = { ...t, doneDay: "2026-12-08" };
    expect(taskOnDay(done, "2026-12-08")).toBe(true);
    expect(taskOnDay(done, "2026-12-09")).toBe(false);
    expect(taskOnDay({ ...t, day: "2026-12-10" }, "2026-12-10")).toBe(true);
    expect(taskOnDay({ ...t, day: "2026-12-10" }, "2026-12-09")).toBe(false);
  });
});
