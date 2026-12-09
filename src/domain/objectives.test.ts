import { describe, expect, it } from "vitest";
import { validateObjective } from "./objectives";

const ok = { horizon: 5, microKey: "financas:fluxo_mensal", title: "ter a casa própria quitada", how: "escritura no meu nome" };

describe("objectives in 5 and 3 years", () => {
  it("tidies the title and the how, and keeps the horizon", () => {
    const r = validateObjective(ok);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.objective).toEqual({ horizon: 5, microKey: "financas:fluxo_mensal", title: "Ter a casa própria quitada", how: "Escritura no meu nome." });
  });
  it("accepts 3 years given as text and an empty how", () => {
    const r = validateObjective({ ...ok, horizon: "3", how: "  " });
    expect(r.ok && r.objective.horizon).toBe(3);
    expect(r.ok && r.objective.how).toBeNull();
  });
  it("refuses 1 year (those are the goals), a short title, a long how and an unknown area", () => {
    expect(validateObjective({ ...ok, horizon: 1 })).toMatchObject({ ok: false, field: "horizon" });
    expect(validateObjective({ ...ok, title: "ab" })).toMatchObject({ ok: false, field: "title" });
    expect(validateObjective({ ...ok, title: "x".repeat(81) })).toMatchObject({ ok: false, field: "title" });
    expect(validateObjective({ ...ok, how: "palavra ".repeat(12) })).toMatchObject({ ok: false, field: "how" });
    expect(validateObjective({ ...ok, microKey: "nada" })).toMatchObject({ ok: false, field: "microKey" });
    expect(validateObjective(null)).toMatchObject({ ok: false });
  });
});
