import { describe, expect, it } from "vitest";
import { daysLabel, MICRO_LIBRARY, suggestionsFor } from "./micro-library";
import { MICROS } from "./taxonomy";
import { anchorPhrase, tidy } from "./text";

describe("micro-goal library", () => {
  it("has at least three ready micro-goals for every area of the wheel", () => {
    for (const m of MICROS) expect(suggestionsFor(m.key).length, m.key).toBeGreaterThanOrEqual(3);
  });
  it("every text is already tidy (nothing for the person to correct)", () => {
    for (const [k, list] of Object.entries(MICRO_LIBRARY))
      for (const g of list) {
        expect(tidy(g.title, "titulo"), k).toBe(g.title);
        expect(tidy(g.minimum, "titulo"), k).toBe(g.minimum);
        expect(anchorPhrase(g.anchor), k).toBe(g.anchor);
      }
  });
  it("sessions have a valid duration and every item valid weekdays", () => {
    for (const list of Object.values(MICRO_LIBRARY))
      for (const g of list) {
        expect(g.days).toBeGreaterThanOrEqual(1);
        expect(g.days).toBeLessThanOrEqual(127);
        if (g.kind === "sessao") expect(g.durationMin! >= 5 && g.durationMin! <= 180).toBe(true);
      }
  });
  it("says the days in words", () => {
    expect(daysLabel(127)).toBe("todo dia");
    expect(daysLabel(0b0101010)).toBe("segunda, quarta e sexta");
    expect(daysLabel(0b1000000)).toBe("todo sábado");
    expect(daysLabel(0b0000010)).toBe("toda segunda");
  });
});
