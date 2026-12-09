import { describe, expect, it } from "vitest";
import { addDays, checkWeek, dayList, goalViability, goalsReady, localDay, sentenceCount, validateActivity, validateFocusGuard, validateGoal, validateRoutine, validateVision, visionSeed, weeklyHours, zonedInstant } from "./plan";
import type { Routine } from "./capacity";

const vision = {
  statement: "Em 5 anos, eu vivo com energia, perto da minha família, e construo robôs que resolvem problemas reais.",
  portrait: "Acordo às 6h e treino antes do trabalho. Almoço com calma e à noite janto com a minha família.",
  identities: { SAUDE: "cuida do corpo todo dia", RELACOES: "está presente em casa", PESSOAL: "aprende algo toda semana", PROFISSIONAL: "entrega com calma e qualidade" },
  values: ["Família", "Coragem", "Aprender"],
  feared: "",
  recognition: 6,
  plausibility: 5,
};

describe("Life Vision", () => {
  it("approves a vision that passes every rule", () => {
    const r = validateVision(vision);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.vision.feared).toBeNull();
  });
  it("needs all four axes (balanced) and exactly three distinct values", () => {
    expect(validateVision({ ...vision, identities: { ...vision.identities, PESSOAL: "" } })).toMatchObject({ ok: false, field: "identity.PESSOAL" });
    expect(validateVision({ ...vision, values: ["Família", "família", "Coragem"] })).toMatchObject({ ok: false, field: "values" });
  });
  it("is not approved below 5 of 7 in recognition or plausibility", () => {
    expect(validateVision({ ...vision, recognition: 4 })).toMatchObject({ ok: false, field: "recognition" });
    expect(validateVision({ ...vision, plausibility: 3 })).toMatchObject({ ok: false, field: "plausibility" });
  });
  it("keeps the portrait short: 2 to 8 sentences", () => {
    expect(sentenceCount("Uma. Duas! Três?")).toBe(3);
    expect(validateVision({ ...vision, portrait: "Acordo cedo e treino antes do trabalho todos os dias da semana" })).toMatchObject({ ok: false, field: "portrait" });
  });
  it("seeds only from the person's own Discovery answers, skipping 'não sei'", () => {
    const s = visionSeed([
      { step: "valores", answer: "família, coragem e aprender" },
      { step: "visao_saude", answer: "Acordo cedo e corro 10 km" },
      { step: "visao_profissional", answer: "Lidero um time de robótica." },
      { step: "visao_relacoes", answer: "não sei" },
      { step: "eu_temido", answer: "não sei" },
    ]);
    expect(s.values).toEqual(["família", "coragem", "aprender"]);
    expect(s.portrait).toBe("Acordo cedo e corro 10 km. Lidero um time de robótica.");
    expect(s.identities.SAUDE).toBe("Acordo cedo e corro 10 km");
    expect(s.identities.RELACOES).toBe("");
    expect(s.feared).toBe("");
  });
  it("needs a short declaration the person can read every day", () => {
    expect(validateVision({ ...vision, statement: "Viver bem" })).toMatchObject({ ok: false, field: "statement" });
    expect(validateVision({ ...vision, statement: "Uma frase. Duas frases. Três frases demais aqui." })).toMatchObject({ ok: false, field: "statement" });
  });
});

describe("focus and guard line", () => {
  it("1–3 focus, 1–3 guard, never the same area in both", () => {
    expect(validateFocusGuard(["saude_fisica:exercicios"], ["esfera_intima:familiar"]).ok).toBe(true);
    expect(validateFocusGuard([], ["esfera_intima:familiar"])).toMatchObject({ ok: false, field: "focus" });
    expect(validateFocusGuard(["saude_fisica:exercicios"], [])).toMatchObject({ ok: false, field: "guard" });
    expect(validateFocusGuard(["saude_fisica:exercicios"], ["saude_fisica:exercicios"])).toMatchObject({ ok: false, field: "guard" });
    expect(validateFocusGuard(["a:b"], ["esfera_intima:familiar"])).toMatchObject({ ok: false });
  });
});

const routine: Routine = { sleepStart: "23:00", sleepEnd: "07:00", workHours: 8, workStart: "09:00", studyHours: 0, commuteHours: 1, careHours: 1, stress: "medio" };

describe("routine", () => {
  it("accepts a real routine and rejects impossible ones", () => {
    expect(validateRoutine(routine).ok).toBe(true);
    expect(validateRoutine({ ...routine, sleepEnd: "25:00" })).toMatchObject({ ok: false, field: "sleep" });
    expect(validateRoutine({ ...routine, workHours: 15, studyHours: 6 })).toMatchObject({ ok: false, field: "hours" });
    expect(validateRoutine({ ...routine, stress: "x" })).toMatchObject({ ok: false, field: "stress" });
    /* overloaded persona: 8 h sleep + 10 work + 2 commute + 4 care = no free time; blocked at the routine, not later */
    expect(validateRoutine({ ...routine, workHours: 10, commuteHours: 2, careHours: 4 })).toMatchObject({ ok: false, field: "hours", message: expect.stringMatching(/abrir espaço/) });
  });
  it("weekly hours = daily ceiling × 7 (6 h free × 0.5 × 0.8 = 144 min/day)", () => {
    expect(weeklyHours(routine)).toBeCloseTo((144 * 7) / 60);
  });
});

const goal = {
  microKey: "saude_fisica:exercicios",
  title: "Correr 5 km sem parar",
  definitionOfDone: "Completar 5 km em uma corrida",
  motives: { external: 2, introjected: 3, identified: 6, intrinsic: 5 },
  priceText: "Menos noites livres e acordar mais cedo",
  pressuredAxes: ["RELACOES"],
  priceDecision: "aceito",
  obstacle: "Preguiça de manhã",
  ifThen: "Se eu acordar sem vontade, então eu calço o tênis e ando 2 minutos",
  indicator: "km corridos sem parar",
  unit: "km",
  baseline: "3",
  target: "21,1",
  quarterNotes: ["", "", "", ""],
  estimatedHours: 60,
  deadlineWeeks: 24,
};

describe("1-year goals with a price", () => {
  it("validates a goal and computes its self-concordance", () => {
    const r = validateGoal(goal, ["saude_fisica:exercicios"]);
    expect(r).toMatchObject({ ok: true, selfConcordance: 6 });
  });
  it("no goal without a price, a decision and an if-then plan", () => {
    expect(validateGoal({ ...goal, priceText: "" }, [goal.microKey])).toMatchObject({ ok: false, field: "priceText" });
    expect(validateGoal({ ...goal, priceDecision: "pendente" }, [goal.microKey])).toMatchObject({ ok: false, field: "priceDecision" });
    expect(validateGoal({ ...goal, ifThen: "tentar" }, [goal.microKey])).toMatchObject({ ok: false, field: "ifThen" });
    /* the screen frames "Se isso acontecer, então eu…": the action alone is enough (owner's walk, 07/12) */
    expect(validateGoal({ ...goal, ifThen: "Se eu chegar atrasado ou cansado não vou me sentar no sofá" }, [goal.microKey]).ok).toBe(true);
    expect(validateGoal(goal, ["esfera_intima:familiar"])).toMatchObject({ ok: false, field: "microKey" });
  });
  it("a goal a number would distort is followed by four quarterly milestones instead", () => {
    const marcos = { ...goal, kind: "marcos", indicator: "", unit: "", baseline: "", target: "", quarterNotes: ["Jantar sem celular combinado", "Passeio mensal marcado", "Conversa franca feita", "Eles me sentem presente"] };
    const r = validateGoal(marcos, [goal.microKey]);
    expect(r.ok && r.goal).toMatchObject({ kind: "marcos", indicator: null, baseline: null });
    expect(validateGoal({ ...marcos, quarterNotes: ["a", "", "", ""] }, [goal.microKey])).toMatchObject({ ok: false, field: "quarterNotes" });
    expect(goalsReady(["a"], [{ microKey: "a", priceDecision: "aceito", indicator: null, kind: "marcos" }])).toBe(true);
    expect(goalsReady(["a"], [{ microKey: "a", priceDecision: "aceito", indicator: null, kind: "numero" }])).toBe(false);
  });
  it("every 1-year goal is measurable: an indicator, a unit, today's value and a different target", () => {
    const r = validateGoal(goal, [goal.microKey]);
    expect(r.ok && r.goal).toMatchObject({ baseline: 3, target: 21.1, unit: "km" });
    expect(validateGoal({ ...goal, indicator: "" }, [goal.microKey])).toMatchObject({ ok: false, field: "indicator" });
    expect(validateGoal({ ...goal, target: "3" }, [goal.microKey])).toMatchObject({ ok: false, field: "target" });
    expect(validateGoal({ ...goal, baseline: "abc" }, [goal.microKey])).toMatchObject({ ok: false, field: "baseline" });
  });
  it("the plan waits until every focus area has an accepted goal", () => {
    expect(goalsReady(["a", "b"], [{ microKey: "a", priceDecision: "aceito" }, { microKey: "b", priceDecision: "outra_rota" }])).toBe(false);
    expect(goalsReady(["a"], [{ microKey: "a", priceDecision: "aceito" }])).toBe(true);
    expect(goalsReady([], [])).toBe(false);
  });
  it("viability uses the capacity engine and reserves the guard line", () => {
    const v = goalViability(routine, 1, 2, { estimatedHours: 60, deadlineWeeks: 24 });
    expect(v.hoursPerWeek).toBeCloseTo(16.8 - 1);
    expect(v.reading).toBe("confortavel");
    expect(goalViability(routine, 3, 3, { estimatedHours: 400, deadlineWeeks: 20 }).reading).toBe("irreal");
  });
});

describe("weekly plan", () => {
  const ctx = { focus: ["saude_fisica:exercicios"], guard: ["esfera_intima:familiar"], goals: [{ id: "g1", microKey: "saude_fisica:exercicios" }] };
  const run = { microKey: "saude_fisica:exercicios", title: "Correr", durationMin: 30, difficulty: "moderada", period: "manha", days: 0b0101010, anchor: "depois de escovar os dentes", minimumVersion: "Calçar o tênis" };
  it("links the activity to the area's goal and stores the moment as a complete phrase", () => {
    const r = validateActivity(run, ctx);
    expect(r).toMatchObject({ ok: true, activity: { goalId: "g1", anchor: "Depois de escovar os dentes", protectsGuard: false } });
    expect(dayList(0b0101010)).toEqual([1, 3, 5]);
  });
  it("needs an anchor and a 2-minute version", () => {
    expect(validateActivity({ ...run, anchor: "" }, ctx)).toMatchObject({ ok: false, field: "anchor" });
    expect(validateActivity({ ...run, minimumVersion: "" }, ctx)).toMatchObject({ ok: false, field: "minimumVersion" });
    expect(validateActivity({ ...run, microKey: "financas:fluxo_mensal" }, ctx)).toMatchObject({ ok: false, field: "microKey" });
  });
  it("a guard area without an activity blocks the plan; going past the daily ceiling is allowed with a warning", () => {
    const a = validateActivity(run, ctx);
    if (!a.ok) throw new Error();
    const only = checkWeek([{ ...a.activity, id: "x" }], routine, ctx.guard);
    expect(only.guards).toEqual([{ micro: "esfera_intima:familiar", protected: false }]);
    expect(only.ok).toBe(false);
    const fam = validateActivity({ ...run, microKey: "esfera_intima:familiar", title: "Jantar sem celular", period: "noite", days: 127 }, ctx);
    if (!fam.ok) throw new Error();
    expect(checkWeek([{ ...a.activity, id: "x" }, { ...fam.activity, id: "y" }], routine, ctx.guard).ok).toBe(true);
    const huge = Array.from({ length: 6 }, (_, i) => ({ ...a.activity, id: "h" + i, durationMin: 30, period: "qualquer" as const, days: 127 }));
    const tight = checkWeek([...huge, { ...fam.activity, id: "y" }], routine, ctx.guard);
    expect(tight.ok).toBe(true);
    expect(tight.leftOut).toEqual([]);
    expect(tight.overDays.length).toBe(7);
    expect(tight.overDays[0]?.overMin).toBe(210 - (tight.days[0]?.plan.capacity.ceilingMin ?? 0));
    /* what has no free window at all still goes back to the person */
    const noRoom = checkWeek([{ ...a.activity, id: "z", durationMin: 90, period: "manha", days: 1 }, ...Array.from({ length: 8 }, (_, i) => ({ ...a.activity, id: "m" + i, durationMin: 90, period: "manha" as const, days: 1 })), { ...fam.activity, id: "y" }], routine, ctx.guard);
    expect(noRoom.ok).toBe(false);
    expect(noRoom.leftOut.length).toBeGreaterThan(0);
    expect(noRoom.leftOut).not.toContain("y"); // the guard activity is placed first
  });
});

describe("dates in the person's time zone", () => {
  it("finds the local date and turns local wall time into UTC across DST", () => {
    expect(localDay(new Date("2026-11-27T02:30:00Z"), "America/Sao_Paulo")).toEqual({ date: "2026-11-26", weekday: 4 });
    expect(zonedInstant("2026-11-26", 7 * 60, "America/Sao_Paulo").toISOString()).toBe("2026-11-26T10:00:00.000Z");
    expect(zonedInstant("2026-07-01", 9 * 60, "America/Denver").toISOString()).toBe("2026-07-01T15:00:00.000Z");
    expect(zonedInstant("2026-01-15", 9 * 60, "America/Denver").toISOString()).toBe("2026-01-15T16:00:00.000Z");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("plan steps and the week's instants", () => {
  it("resumes at the first missing piece", async () => {
    const { planStep } = await import("./plan");
    const base = { vision: null, focus: [], guard: [], routine: null, goals: [], planConfirmedAt: null };
    expect(planStep(base)).toBe("visao");
    expect(planStep({ ...base, vision: {} })).toBe("foco");
    expect(planStep({ ...base, vision: {}, focus: ["a"], guard: ["b"] })).toBe("rotina");
    expect(planStep({ ...base, vision: {}, focus: ["a"], guard: ["b"], routine: {}, goals: [{ microKey: "a", priceDecision: "outra_rota" }] })).toBe("metas");
    expect(planStep({ ...base, vision: {}, focus: ["a"], guard: ["b"], routine: {}, goals: [{ microKey: "a", priceDecision: "aceito", indicator: null }] })).toBe("metas");
    expect(planStep({ ...base, vision: {}, focus: ["a"], guard: ["b"], routine: {}, goals: [{ microKey: "a", priceDecision: "aceito", indicator: "km" }] })).toBe("compensacao");
    expect(planStep({ ...base, vision: {}, focus: ["a"], guard: ["b"], routine: {}, goals: [{ microKey: "a", priceDecision: "aceito", indicator: "km" }], penaltyKind: "agua" })).toBe("semana");
    expect(planStep({ ...base, vision: {}, focus: ["a"], guard: ["b"], routine: {}, goals: [{ microKey: "a", priceDecision: "aceito", indicator: "km" }], penaltyKind: "passos", planConfirmedAt: new Date() })).toBe("pronto");
  });
  it("places the week on real dates from today and skips what already passed", async () => {
    const { weekSlots } = await import("./plan");
    const a = validateActivity({ microKey: "esfera_intima:familiar", title: "Jantar sem celular", durationMin: 30, difficulty: "leve", period: "noite", days: 127, anchor: "chegar em casa", minimumVersion: "guardar o celular" }, { focus: [], guard: ["esfera_intima:familiar"], goals: [] });
    if (!a.ok) throw new Error();
    const week = checkWeek([{ ...a.activity, id: "j" }], routine, ["esfera_intima:familiar"]);
    const late = weekSlots(week, "2026-11-26", "America/Sao_Paulo", new Date("2026-11-27T02:00:00Z")); // 23:00 local
    expect(late).toHaveLength(6); // tonight's slot already passed
    expect(late[0]!.start.toISOString().slice(0, 10)).toBe("2026-11-27");
    expect(weekSlots(week, "2026-11-26", "America/Sao_Paulo", new Date("2026-11-26T12:00:00Z"))).toHaveLength(7);
  });
});
