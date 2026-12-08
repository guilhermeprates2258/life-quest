import { describe, expect, it } from "vitest";
import { closer, gameMaxHp, goalDone, ladder, quartersReached, weekGoalMet, weekTarget } from "./ladder";

const run = { baseline: 3, target: 21, startDate: "2026-01-10" };

describe("week target: 70% of the sessions planned for the goal", () => {
  it("rounds up and needs at least one", () => {
    expect(weekTarget(0)).toBe(0);
    expect(weekTarget(1)).toBe(1);
    expect(weekTarget(3)).toBe(3);
    expect(weekTarget(5)).toBe(4);
    expect(weekTarget(10)).toBe(7);
  });
  it("is met only with something planned", () => {
    expect(weekGoalMet(5, 4)).toBe(true);
    expect(weekGoalMet(5, 3)).toBe(false);
    expect(weekGoalMet(0, 0)).toBe(false);
  });
});

describe("month and quarter progress", () => {
  it("closer works for rising and falling targets, from the baseline when there is no reading", () => {
    expect(closer(null, 4, run)).toBe(true);
    expect(closer(6, 6, run)).toBe(false);
    expect(closer(90, 88, { baseline: 95, target: 80 })).toBe(true);
    expect(closer(88, 89, { baseline: 95, target: 80 })).toBe(false);
  });
  it("a quarter's point counts only once its quarter has begun (no shortcut on day one)", () => {
    expect(quartersReached(run, 21, "2026-01-10")).toEqual([0]);
    expect(quartersReached(run, 21, "2026-07-10")).toEqual([0, 1, 2]);
    expect(quartersReached(run, 8, "2026-07-10")).toEqual([0]);
  });
  it("a goal is done at the target, or with the 4 milestones", () => {
    expect(goalDone(run, 21, null)).toBe(true);
    expect(goalDone(run, 20, null)).toBe(false);
    expect(goalDone(null, null, [true, true, true, true])).toBe(true);
    expect(goalDone(null, null, [true, true, true, false])).toBe(false);
  });
});

describe("the ladder and the hero's life", () => {
  it("shows the four rungs, the week marked done at its target", () => {
    const l = ladder({ yearText: "4 de 21 km", route: "na_rota", monthText: "4,5 km até 10/02", week: { planned: 5, done: 4 }, today: { due: 2, done: 1 } });
    expect(l.map((r) => r.key)).toEqual(["ano", "mes", "semana", "hoje"]);
    expect(l[2]).toMatchObject({ state: "feito", text: "4 de 4 sessões (meta da semana)" });
    expect(l[3]!.state).toBe("andando");
  });
  it("game HP goes from half (empty week) to full (constant week), never zero", () => {
    expect(gameMaxHp(110, 100)).toBe(110);
    expect(gameMaxHp(110, 0)).toBe(55);
    expect(gameMaxHp(110, 50)).toBe(83);
  });
});
