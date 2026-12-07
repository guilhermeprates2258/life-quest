import { describe, expect, it } from "vitest";
import { awayFinds, roll, searching, WINDOW_MS, windowOf } from "./finds";

const U = "7b0c6a1e-1111-4222-8333-944455556666";

describe("finds while away", () => {
  it("is repeatable: the same person and window always roll the same", () => {
    for (let w = 1000; w < 1050; w++) expect(roll(U, w)).toBe(roll(U, w));
  });
  it("finds something in roughly a third of the windows", () => {
    let n = 0;
    for (let w = 0; w < 3000; w++) if (roll(U, w)) n++;
    expect(n / 3000).toBeGreaterThan(0.25);
    expect(n / 3000).toBeLessThan(0.45);
  });
  it("the hero stops searching two days after the last visit", () => {
    const seen = new Date("2026-12-07T10:00:00Z");
    expect(searching(seen, new Date("2026-12-09T09:00:00Z"))).toBe(true);
    expect(searching(seen, new Date("2026-12-09T11:00:00Z"))).toBe(false);
    const f = awayFinds(U, seen, new Date("2026-12-20T00:00:00Z"));
    expect(f.every((x) => x.foundAt.getTime() - seen.getTime() <= 48 * 3_600_000 + WINDOW_MS)).toBe(true);
    /* at most the windows in two days */
    expect(f.length).toBeLessThanOrEqual(6);
  });
  it("only completed windows after the visit count", () => {
    const seen = new Date("2026-12-07T10:00:00Z");
    expect(awayFinds(U, seen, seen)).toEqual([]);
    for (const x of awayFinds(U, seen, new Date("2026-12-08T10:00:00Z"))) expect(x.window).toBeGreaterThan(windowOf(seen));
  });
  it("nothing without a first visit", () => {
    expect(awayFinds(U, null, new Date())).toEqual([]);
  });
});
