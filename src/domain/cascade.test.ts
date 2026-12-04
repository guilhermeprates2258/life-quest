import { describe, expect, it } from "vitest";
import { addMonths, cascade, currentCheckpoints, expectedOn, milestoneRoute, monthlyDue, routeStatus } from "./cascade";
import { PENALTY, isReturn, penaltyFor, penaltyText } from "./review";

const run = { baseline: 3, target: 21, startDate: "2026-01-15" };

describe("the measurable cascade (vision → year → semester → quarter → month)", () => {
  it("adds months without overflowing short months", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-11-15", 2)).toBe("2027-01-15");
  });
  it("splits the year linearly with the same indicator at every level", () => {
    const c = cascade(run);
    expect(c.year).toMatchObject({ value: 21, date: "2027-01-15" });
    expect(c.semester).toMatchObject({ value: 12, date: "2026-07-15" });
    expect(c.quarters.map((q) => q.value)).toEqual([7.5, 12, 16.5, 21]);
    expect(c.months).toHaveLength(12);
    expect(c.months[0]!.value).toBe(4.5);
  });
  it("keeps whole units whole (projects, books)", () => {
    expect(cascade({ baseline: 0, target: 24, startDate: "2026-01-01" }).quarters.map((q) => q.value)).toEqual([6, 12, 18, 24]);
  });
  it("knows the expected value on any date and the current checkpoints", () => {
    expect(expectedOn(run, "2026-01-15")).toBe(3);
    expect(expectedOn(run, "2030-01-01")).toBe(21);
    const now = currentCheckpoints(run, "2026-03-01");
    expect(now.month.label).toBe("Mês 2");
    expect(now.quarter.label).toBe("T1");
    expect(now.semester.label).toBe("Semestre");
  });
});

describe("route status", () => {
  it("has no status before the first measurement", () => {
    expect(routeStatus(run, null).route).toBe("sem_medicao");
  });
  it("is on route at 90% of the expected progress, attention from 70%, off route below", () => {
    // half a year: expected ≈ 12 km (9 km of progress)
    expect(routeStatus(run, { value: 12, date: "2026-07-15" }).route).toBe("na_rota");
    expect(routeStatus(run, { value: 10, date: "2026-07-15" }).route).toBe("atencao");
    expect(routeStatus(run, { value: 6, date: "2026-07-15" }).route).toBe("fora");
  });
  it("works for goals that go down (a debt to zero)", () => {
    const debt = { baseline: 5000, target: 0, startDate: "2026-01-01" };
    expect(routeStatus(debt, { value: 2500, date: "2026-07-02" }).route).toBe("na_rota");
    expect(routeStatus(debt, { value: 4500, date: "2026-07-02" }).route).toBe("fora");
  });
  it("gives the first two weeks the benefit of the doubt", () => {
    expect(routeStatus(run, { value: 3, date: "2026-01-20" }).route).toBe("na_rota");
  });
  it("asks for the monthly analysis once a month", () => {
    expect(monthlyDue("2026-01-15", null, "2026-02-10")).toBe(false);
    expect(monthlyDue("2026-01-15", null, "2026-02-15")).toBe(true);
    expect(monthlyDue("2026-01-15", "2026-02-15", "2026-03-01")).toBe(false);
  });
});

describe("milestone goals (for what a number would distort)", () => {
  const start = "2026-01-15";
  it("has nothing due before the first quarter ends", () => {
    expect(milestoneRoute(start, [false, false, false, false], "2026-04-10")).toMatchObject({ route: "na_rota", due: 0, progress: 0 });
  });
  it("is on route with every due milestone done, attention with one missing, off route beyond", () => {
    expect(milestoneRoute(start, [true, false, false, false], "2026-04-20").route).toBe("na_rota");
    expect(milestoneRoute(start, [false, false, false, false], "2026-04-20").route).toBe("atencao");
    expect(milestoneRoute(start, [true, false, false, false], "2026-10-20")).toMatchObject({ route: "fora", due: 3, done: 1 });
    expect(milestoneRoute(start, [true, true, true, true], "2027-02-01")).toMatchObject({ route: "na_rota", progress: 1 });
  });
});

describe("compensation for a missed day (water or steps)", () => {
  it("charges per undone activity with a safe ceiling", () => {
    expect(penaltyFor(1, "agua", false)).toBe(250);
    expect(penaltyFor(9, "agua", false)).toBe(PENALTY.agua.max);
    expect(penaltyFor(2, "passos", false)).toBe(3000);
    expect(penaltyFor(10, "passos", false)).toBe(6000);
  });
  it("never charges on a heavy day or a complete day", () => {
    expect(penaltyFor(3, "agua", true)).toBe(0);
    expect(penaltyFor(0, "passos", false)).toBe(0);
  });
  it("is for a slip, never for coming back after two or more silent days", () => {
    expect(isReturn("2026-11-24", "2026-11-25")).toBe(false); // active the day before: a slip
    expect(isReturn("2026-11-25", "2026-11-25")).toBe(false);
    expect(isReturn("2026-11-23", "2026-11-25")).toBe(true); // two silent days: a return
  });
  it("names the amount in plain words", () => {
    expect(penaltyText("agua", 500)).toMatch(/500 mL/);
    expect(penaltyText("agua", 1000)).toMatch(/1 L/);
    expect(penaltyText("passos", 3000)).toMatch(/3\.000 passos/);
  });
});
