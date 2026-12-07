import { describe, expect, it } from "vitest";
import { compose, shouldSend, type NotifyInput } from "./notify";

const base: NotifyInput = { daysAway: 0, heroName: "Alex", todayCount: 2, firstToday: { time: "07:00", title: "Caminhar" }, yesterday: { done: 1, planned: 2 }, newFinds: { chests: 0, keys: 0 }, reviewDue: false, seed: 3 };

describe("daily notification", () => {
  it("slows down instead of nagging when someone is away", () => {
    expect([0, 1, 2, 3].every(shouldSend)).toBe(true);
    expect(shouldSend(4)).toBe(false);
    expect(shouldSend(6)).toBe(true);
    expect(shouldSend(15)).toBe(false);
    expect(shouldSend(21)).toBe(true);
    expect(shouldSend(42)).toBe(false);
  });
  it("talks about the day when the person is around", () => {
    const n = compose(base)!;
    expect(n.kind).toBe("dia");
    expect(n.body).toContain("Caminhar");
    expect(n.url).toBe("/hoje");
  });
  it("news from the hero comes first", () => {
    expect(compose({ ...base, newFinds: { chests: 1, keys: 0 } })!.title).toBe("Alex achou um baú");
    expect(compose({ ...base, newFinds: { chests: 1, keys: 0 } })!.url).toBe("/mundo");
  });
  it("on the review day it invites the review", () => {
    expect(compose({ ...base, reviewDue: true })!.url).toBe("/semana/revisao");
  });
  it("after two days away the hero says it stopped searching", () => {
    expect(compose({ ...base, daysAway: 2 })!.kind).toBe("parou");
  });
  it("after a month it says goodbye to the reminders", () => {
    expect(compose({ ...base, daysAway: 35 })!.kind).toBe("ultimo");
  });
  it("never judges the person", () => {
    for (let seed = 0; seed < 12; seed++) for (const d of [0, 2, 7]) for (const y of [{ done: 0, planned: 3 }, { done: 3, planned: 3 }]) {
      const n = compose({ ...base, daysAway: d, yesterday: y, seed });
      if (n) expect(`${n.title} ${n.body}`).not.toMatch(/preguiç|fracass|vergonha|decepcion|culpa/i);
    }
  });
  it("nothing to say on an empty day with nothing new", () => {
    expect(compose({ ...base, todayCount: 0, firstToday: null, yesterday: { done: 0, planned: 0 } })).toBeNull();
  });
});
