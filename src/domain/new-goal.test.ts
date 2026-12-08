import { describe, expect, it } from "vitest";
import { newGoalRoom } from "./plan";
import { MICROS } from "./taxonomy";

const goal = (microKey: string, parked = false) => ({ microKey, priceDecision: "aceito", parkedAt: parked ? new Date() : null });

describe("a new goal after the plan (Metas → Nova meta)", () => {
  const base = { focus: ["saude_fisica:exercicios"], guard: ["esfera_intima:familiar"], goals: [goal("saude_fisica:exercicios")] };
  it("a new area joins the focus while there is room; leaving the guard if it was there", () => {
    expect(newGoalRoom(base, "financas:fluxo_mensal")).toEqual({ focus: ["saude_fisica:exercicios", "financas:fluxo_mensal"], guard: ["esfera_intima:familiar"] });
    const twoGuards = { ...base, guard: ["esfera_intima:familiar", "saude_mental:repouso"] };
    expect(newGoalRoom(twoGuards, "saude_mental:repouso")).toMatchObject({ guard: ["esfera_intima:familiar"] });
  });
  it("refuses an area with an active or parked goal, the only guard area, and an unknown area", () => {
    expect(newGoalRoom(base, "saude_fisica:exercicios")).toEqual({ error: "Esta área já tem uma meta ativa." });
    expect(newGoalRoom({ ...base, goals: [goal("saude_fisica:exercicios", true)] }, "saude_fisica:exercicios")).toHaveProperty("error");
    expect(newGoalRoom(base, "esfera_intima:familiar")).toHaveProperty("error");
    expect(newGoalRoom(base, "nada")).toEqual({ error: "Área desconhecida." });
  });
  it("keeps the focus limit: a parked goal gives its place, otherwise one must be parked first", () => {
    const full = { focus: ["saude_fisica:exercicios", "capacitacao:tecnica", "financas:fluxo_mensal"], guard: ["esfera_intima:familiar"], goals: [goal("saude_fisica:exercicios"), goal("capacitacao:tecnica"), goal("financas:fluxo_mensal")] };
    expect(newGoalRoom(full, "prazer:hobbies")).toHaveProperty("error");
    const oneParked = { ...full, goals: [goal("saude_fisica:exercicios"), goal("capacitacao:tecnica", true), goal("financas:fluxo_mensal")] };
    expect(newGoalRoom(oneParked, "prazer:hobbies")).toMatchObject({ focus: ["saude_fisica:exercicios", "prazer:hobbies", "financas:fluxo_mensal"] });
  });
  it("every area of the wheel has an everyday explanation", () => {
    expect(MICROS.filter((m) => m.hint.length < 10).map((m) => m.key)).toEqual([]);
  });
});
