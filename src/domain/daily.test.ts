import { describe, expect, it } from "vitest";
import { accumulates, daysWithoutStep, encouragement, freeStart, lastDayOfWeek, lifeBar, milestoneOpen, milestoneOpensOn, shouldCarry, validateHabit, validateWeekPlan, WATER } from "./daily";

describe("daily actions", () => {
  it("validates a daily action and keeps water every day with no goal", () => {
    expect(validateHabit({ title: "Ler uma página", days: 0b0111110, goalId: "g1" }, ["g1"])).toMatchObject({ ok: true, habit: { title: "Ler uma página", days: 62, goalId: "g1" } });
    expect(validateHabit({ title: "x", days: 1 }, [])).toMatchObject({ ok: false, field: "title" });
    expect(validateHabit({ title: "Ler", days: 0 }, [])).toMatchObject({ ok: false, field: "days" });
    expect(validateHabit({ title: "Ler", days: 1, goalId: "outra" }, ["g1"])).toMatchObject({ ok: false, field: "goalId" });
    expect(validateHabit({ title: "Beber água", target: "2 L", days: 1, goalId: "g1" }, ["g1"], WATER.builtin)).toMatchObject({ ok: true, habit: { days: 127, goalId: null } });
  });

  it("finds weekdays without any step toward a goal (water alone does not count)", () => {
    expect(daysWithoutStep([{ days: 127, goalId: null }], [{ days: 0b0101010, goalId: "g" }])).toEqual([0, 2, 4, 6]);
    expect(daysWithoutStep([{ days: 127, goalId: "g" }], [])).toEqual([]);
  });
});

describe("life bar", () => {
  it("counts the last 7 days, today only when done, and is full with nothing due", () => {
    const today = "2026-12-09";
    expect(lifeBar([], today)).toBe(100);
    const items = [
      { day: "2026-12-08", done: true },
      { day: "2026-12-08", done: false },
      { day: "2026-12-09", done: false }, // pending today: not counted yet
      { day: "2026-12-09", done: true },
      { day: "2026-12-01", done: false }, // older than 7 days
    ];
    expect(lifeBar(items, today)).toBe(67);
  });

  it("chooses a sentence by the state of the day, stable within the day", () => {
    const a = encouragement({ welcomeBack: false, due: 4, done: 0, life: 90 }, "2026-12-09");
    expect(a.mood).toBe("comecando");
    expect(encouragement({ welcomeBack: false, due: 4, done: 0, life: 90 }, "2026-12-09").text).toBe(a.text);
    expect(encouragement({ welcomeBack: false, due: 3, done: 3, life: 90 }, "2026-12-09").mood).toBe("tudo_feito");
    expect(encouragement({ welcomeBack: true, due: 3, done: 0, life: 10 }, "2026-12-09").mood).toBe("volta");
    expect(encouragement({ welcomeBack: false, due: 3, done: 1, life: 30 }, "2026-12-09").mood).toBe("vida_baixa");
  });
});

describe("what is avoided accumulates", () => {
  const base = { microKey: "capacitacao:tecnica", carriedFrom: null, skipReason: null };
  it("carries skipped or unrecorded sessions to Saturday, once, before Saturday", () => {
    expect(lastDayOfWeek("2026-12-09")).toBe("2026-12-12"); // Wednesday → Saturday
    expect(shouldCarry({ ...base, day: "2026-12-07", status: "skipped" }, "2026-12-08")).toBe(true);
    /* no record yet: today and yesterday can still be checked in */
    expect(shouldCarry({ ...base, day: "2026-12-07", status: "scheduled" }, "2026-12-08")).toBe(false);
    expect(shouldCarry({ ...base, day: "2026-12-07", status: "scheduled" }, "2026-12-09")).toBe(true);
    expect(shouldCarry({ ...base, day: "2026-12-07", status: "done" }, "2026-12-09")).toBe(false);
    expect(shouldCarry({ ...base, day: "2026-12-12", status: "skipped" }, "2026-12-12")).toBe(false); // Saturday itself
    expect(shouldCarry({ ...base, day: "2026-12-07", status: "skipped", carriedFrom: "x" }, "2026-12-08")).toBe(false);
  });
  it("never carries exercise, food or rest, nor a heavy or unforeseen day", () => {
    expect(accumulates("saude_fisica:exercicios")).toBe(false);
    expect(accumulates("saude_fisica:nutricao")).toBe(false);
    expect(shouldCarry({ ...base, microKey: "saude_fisica:exercicios", day: "2026-12-07", status: "skipped" }, "2026-12-08")).toBe(false);
    expect(shouldCarry({ ...base, day: "2026-12-07", status: "skipped", skipReason: "vida_pesada" }, "2026-12-08")).toBe(false);
    expect(shouldCarry({ ...base, day: "2026-12-07", status: "skipped", skipReason: "imprevisto" }, "2026-12-08")).toBe(false);
  });
  it("finds the first free time between waking and sleeping", () => {
    expect(freeStart([], 30, 7 * 60, 23 * 60)).toBe(420);
    expect(freeStart([[420, 480]], 30, 7 * 60, 23 * 60)).toBe(480);
    expect(freeStart([[420, 1380]], 30, 7 * 60, 23 * 60)).toBeNull();
  });
});

describe("weekly planning", () => {
  const acts = [
    { id: "a1", goalId: "g1", protectsGuard: false },
    { id: "a2", goalId: "g1", protectsGuard: false },
    { id: "b1", goalId: "g2", protectsGuard: false },
    { id: "gd", goalId: null, protectsGuard: true },
  ];
  const goals = [{ id: "g1", title: "Correr 5 km" }, { id: "g2", title: "Inglês" }];
  it("keeps one activity per goal and always the guard line", () => {
    expect(validateWeekPlan(["a1", "b1"], acts, goals)).toEqual({ ok: true, ids: ["a1", "b1", "gd"] });
    expect(validateWeekPlan(["a1", "a2"], acts, goals)).toMatchObject({ ok: false, field: "g2" });
    expect(validateWeekPlan(["a1", "b1", "zz"], acts, goals)).toMatchObject({ ok: true, ids: ["a1", "b1", "gd"] });
  });
});

describe("milestones open with their quarter", () => {
  it("cannot tick a milestone before its quarter starts", () => {
    expect(milestoneOpensOn("2026-01-15", 0)).toBe("2026-01-15");
    expect(milestoneOpensOn("2026-01-15", 3)).toBe("2026-10-15");
    expect(milestoneOpen("2026-01-15", 3, "2026-02-01")).toBe(false);
    expect(milestoneOpen("2026-01-15", 3, "2026-10-15")).toBe(true);
  });
});
