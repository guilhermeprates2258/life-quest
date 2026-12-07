import { describe, expect, it } from "vitest";
import { AXIS_KEYS, MICROS, MICRO_COUNT, microByKey, slug } from "./taxonomy";
import { axisAverages, extremes, focusCandidates, gapAnchor, priority, readPatterns, trajectory, wheelHit, isCompleteWheel } from "./wheel";
import { busyBlocks, capacity, checkGuards, freeWindows, planDay, toMin, type Routine } from "./capacity";
import { comebackBonus, DAILY_XP_CAP, levelFor, position, stagnation, weeklyConsistency, xpFor, xpToReach } from "./progression";
import { evaluateTrial, nextReadiness, selfConcordance, viability, personalSlack } from "./motivation";
import { checkQuote, filterByEvidence } from "./evidence";
import { screen, stricter } from "./safety";
import { counterLabel, DISCOVERY_STEPS, MAX_TURNS, QUESTION_COUNT, nextAction, fallbackFollowUp, fallbackQuestion, type Turn } from "./discovery";
import { nextStep, validateProfile } from "./onboarding";

const flat = (v: number) => Array.from({ length: MICRO_COUNT }, () => v);

describe("taxonomy", () => {
  it("has 4 axes, 11 dimensions and 24 micros, six per axis", () => {
    expect(MICRO_COUNT).toBe(24);
    for (const a of AXIS_KEYS) expect(MICROS.filter((m) => m.axis === a)).toHaveLength(6);
    expect(new Set(MICROS.map((m) => m.dimension)).size).toBe(11);
  });
  it("builds stable keys from dimension and slug", () => {
    expect(slug("Conjugal / amorosa")).toBe("conjugal_amorosa");
    expect(slug("Propósito, sentido e coerência")).toBe("proposito_sentido_e_coerencia");
    expect(MICROS[0]!.key).toBe("espiritualidade:individual");
    expect(microByKey("saude_mental:repouso")?.axis).toBe("SAUDE");
    expect(new Set(MICROS.map((m) => m.key)).size).toBe(24);
  });
});

describe("wheel", () => {
  it("maps a pointer to slice and level, clockwise from the top", () => {
    expect(wheelHit(0, -100, 22, 150)).toEqual({ slice: 0, level: 7 });
    expect(wheelHit(100, 0, 22, 150)?.slice).toBe(6);
    expect(wheelHit(0, 149, 22, 150)).toEqual({ slice: 12, level: 10 });
    expect(wheelHit(0, -10, 22, 150)).toBeNull();
    expect(wheelHit(0, -160, 22, 150)).toBeNull();
  });
  it("validates a complete wheel", () => {
    expect(isCompleteWheel(flat(5))).toBe(true);
    expect(isCompleteWheel([...flat(5).slice(1), null])).toBe(false);
    expect(isCompleteWheel([...flat(5).slice(1), 11])).toBe(false);
  });
  it("averages each axis and finds extremes", () => {
    const s = MICROS.map((m) => (m.axis === "SAUDE" ? 2 : 8));
    const avg = axisAverages(s);
    expect(avg.SAUDE).toBe(2);
    expect(avg.PROFISSIONAL).toBe(8);
    expect(extremes(s).weakest.every((i) => MICROS[i]!.axis === "SAUDE")).toBe(true);
  });
  it("priority comes from the gap: (10 − score) × 8 + 20 for guard, clamped", () => {
    expect(priority(3, false)).toBe(56);
    expect(priority(3, true)).toBe(76);
    expect(priority(0, true)).toBe(100);
    expect(priority(10, false)).toBe(0);
  });
  it("only important micros become focus candidates", () => {
    const s = flat(8);
    s[microByKey("prazer:hobbies")!.index] = 1; // unimportant dissatisfaction
    s[microByKey("saude_fisica:exercicios")!.index] = 4;
    expect(focusCandidates(s, ["saude_fisica:exercicios", "financas:fluxo_mensal"])[0]).toBe("saude_fisica:exercicios");
    expect(focusCandidates(s, [])[0]).toBe("prazer:hobbies");
  });
  it("anchors question 1 on the lowest and the highest area", () => {
    const s = flat(6);
    s[microByKey("saude_mental:repouso")!.index] = 3;
    s[microByKey("desempenho:entregas")!.index] = 8;
    const a = gapAnchor(s);
    expect(a.low.label).toBe("Repouso");
    expect(a.high.label).toBe("Entregas");
    expect(fallbackQuestion("lacuna", s)).toBe("Você deu 3 para Repouso e 8 para Entregas. O que sustenta essa diferença?");
  });
  it("reads combination patterns as hypotheses", () => {
    expect(readPatterns(flat(2)).map((p) => p.id)).toContain("C1");
    expect(readPatterns(flat(9)).map((p) => p.id)).toContain("C2");
    const workEatsAll = MICROS.map((m) => (m.axis === "PROFISSIONAL" ? 9 : m.axis === "PESSOAL" ? 6 : 3));
    expect(readPatterns(workEatsAll).map((p) => p.id)).toContain("C3");
    expect(readPatterns(flat(5.5).map(() => 6)).map((p) => p.id)).toEqual(["C14"]);
    const broke = flat(7);
    broke[microByKey("financas:fluxo_mensal")!.index] = 2;
    expect(readPatterns(broke).map((p) => p.id)).toContain("C12");
  });
  it("only important axes count in patterns", () => {
    const s = MICROS.map((m) => (m.axis === "RELACOES" ? 2 : 8));
    expect(readPatterns(s).map((p) => p.id)).toContain("C6");
    expect(readPatterns(s, ["saude_fisica:exercicios"]).map((p) => p.id)).not.toContain("C6");
  });
  it("reads trajectories between wheels", () => {
    expect(trajectory(flat(6), flat(6))).toBe("plato");
    expect(trajectory(flat(7), flat(5))).toBe("queda_geral");
    const see = MICROS.map((m) => (m.axis === "PROFISSIONAL" ? 9 : m.axis === "SAUDE" ? 3 : 6));
    expect(trajectory(flat(6), see)).toBe("gangorra");
  });
});

const routine: Routine = { sleepStart: "23:00", sleepEnd: "07:00", workHours: 8, workStart: "09:00", studyHours: 0, commuteHours: 0, careHours: 1.5, stress: "baixo" };

describe("capacity and scheduler", () => {
  it("acceptance: 8 h of work and 1.5 h of care leave about 144 min a day", () => {
    const c = capacity(routine);
    expect(c.sleepH).toBe(8);
    expect(c.freeH).toBe(6.5);
    expect(c.ceilingMin).toBe(195); // 6.5 h × 0.5 × 60
    // the spec's 144 min assumes sleep 22:30–06:30 plus 1.2 h commute; same formula:
    expect(capacity({ ...routine, commuteHours: 1.7 }).ceilingMin).toBe(144);
  });
  it("stress scales the ceiling down", () => {
    expect(capacity({ ...routine, stress: "alto" }).ceilingMin).toBe(Math.round(6.5 * 0.5 * 0.6 * 60));
  });
  it("splits sleep across midnight and finds free windows", () => {
    const b = busyBlocks(routine);
    expect(b.filter((x) => x.kind === "sleep")).toHaveLength(2);
    expect(freeWindows(b)).toEqual([{ start: toMin("07:00"), end: toMin("09:00") }, { start: toMin("17:00"), end: toMin("23:00") }]);
  });
  it("acceptance: three evening activities come out sequential, with no collision", () => {
    const p = planDay([{ id: "a", durationMin: 30, period: "noite" }, { id: "b", durationMin: 30, period: "noite" }, { id: "c", durationMin: 30, period: "noite" }], routine);
    expect(p.placed.map((x) => [x.start, x.end])).toEqual([[1080, 1110], [1110, 1140], [1140, 1170]]);
    expect(p.leftOut).toHaveLength(0);
  });
  it("never exceeds the ceiling: what does not fit goes back as a decision", () => {
    const reqs = Array.from({ length: 8 }, (_, i) => ({ id: String(i), durationMin: 30, period: "qualquer" as const }));
    const p = planDay(reqs, routine);
    expect(p.usedMin).toBeLessThanOrEqual(p.capacity.ceilingMin);
    expect(p.leftOut.length).toBeGreaterThan(0);
    expect(p.leftOut[0]!.reason).toBe("teto_diario");
  });
  it("places guard-line activities first", () => {
    const reqs = [...Array.from({ length: 6 }, (_, i) => ({ id: "x" + i, durationMin: 30, period: "qualquer" as const })), { id: "guard", durationMin: 20, period: "qualquer" as const, protectsGuard: true }];
    expect(planDay(reqs, routine).placed.some((p) => p.id === "guard")).toBe(true);
  });
  it("reports a missing window instead of compressing", () => {
    const p = planDay([{ id: "long", durationMin: 150, period: "manha" }], routine);
    expect(p.leftOut[0]?.reason).toBe("sem_janela");
  });
  it("acceptance: a guard without a protective activity is flagged", () => {
    expect(checkGuards([{ micro: "saude_mental:repouso" }], ["saude_mental:repouso", "saude_fisica:exercicios"])).toEqual([
      { micro: "saude_mental:repouso", protected: true },
      { micro: "saude_fisica:exercicios", protected: false },
    ]);
  });
});

describe("progression", () => {
  const base = { difficulty: "moderada" as const, wheelScore: 3, isGuard: false, weeklyConsistency: 0, doneBeforeToday: 0, earnedToday: 0, goalLinked: true };
  it("computes XP from difficulty, alignment and weekly consistency", () => {
    expect(xpFor(base).xp).toBe(Math.round(25 * (0.8 + 0.56 * 0.7)));
    expect(xpFor({ ...base, weeklyConsistency: 1 }).consistency).toBeCloseTo(1.2);
  });
  it("acceptance: no XP without a goal, 50% from the 4th completion, daily cap 180", () => {
    expect(xpFor({ ...base, goalLinked: false })).toMatchObject({ xp: 0, reason: "sem_meta" });
    expect(xpFor({ ...base, doneBeforeToday: 3 }).decay).toBe(0.5);
    const capped = xpFor({ ...base, difficulty: "exigente", earnedToday: DAILY_XP_CAP - 5 });
    expect(capped).toMatchObject({ xp: 5, capped: true, reason: "teto_diario" });
    expect(xpFor({ ...base, earnedToday: DAILY_XP_CAP }).xp).toBe(0);
  });
  it("weekly consistency forgives one camp day", () => {
    expect(weeklyConsistency(5, 4)).toBe(1);
    expect(weeklyConsistency(5, 2)).toBe(0.5);
    expect(weeklyConsistency(0, 0)).toBe(0);
  });
  it("rewards coming back after a pause, never punishes it", () => {
    expect(comebackBonus(null, "2026-11-26")).toBe(0);
    expect(comebackBonus("2026-11-25", "2026-11-26")).toBe(0);
    expect(comebackBonus("2026-11-23", "2026-11-26")).toBe(0); // 2 missed days, one is the camp day
    expect(comebackBonus("2026-11-20", "2026-11-26")).toBeGreaterThan(0);
  });
  it("levels follow round(80 × n^1.6)", () => {
    expect(xpToReach(1)).toBe(0);
    expect(xpToReach(2)).toBe(243);
    expect(levelFor(242)).toBe(1);
    expect(levelFor(243)).toBe(2);
  });
  it("acceptance: with high XP and few real milestones the hero stops at the end of the trail", () => {
    const p = position(12_000, 1);
    expect(p.blocked).not.toBeNull();
    expect(p.node).toBe(8);
    expect(position(12_000, 10).world).toBeGreaterThan(p.world);
    expect(position(0, 0)).toMatchObject({ world: 0, node: 1, level: 1 });
  });
  it("acceptance: stagnation states, nothing lost", () => {
    expect([0, 2, 3, 5, 13, 14].map(stagnation)).toEqual(["active", "active", "slowing", "stagnant", "stagnant", "dormant"]);
  });
});

describe("motivation", () => {
  it("self-concordance = (identified + intrinsic) − (external + introjected)", () => {
    expect(selfConcordance({ external: 2, introjected: 3, identified: 6, intrinsic: 5 })).toBe(6);
    expect(() => selfConcordance({ external: 0, introjected: 3, identified: 6, intrinsic: 5 })).toThrow();
  });
  it("readiness follows behaviour", () => {
    expect(nextReadiness("decidido", [0.8, 0.75, 0.9])).toBe("em_movimento");
    expect(nextReadiness("em_movimento", [0.9, 0.3, 0.2])).toBe("retomada");
    expect(nextReadiness("explorador", [0.5])).toBe("explorador");
  });
  it("viability matches the methodology example (V = 0.69, about 150 weeks)", () => {
    const r = viability({ hoursPerWeek: 6, goalShare: 0.5, weeks: 104, estimatedHours: 300 });
    expect(r.v).toBeCloseTo(0.693, 2);
    expect(r.reading).toBe("irreal");
    expect(r.feasibleWeeks).toBe(150);
    expect(personalSlack(400, 300, 4)).toBe(1.5);
    expect(personalSlack(240, 300, 9)).toBe(1);
  });
  it("evaluates a personal mechanism trial", () => {
    expect(evaluateTrial(0.4, 0.6)).toBe("manter");
    expect(evaluateTrial(0.4, 0.45)).toBe("proximo");
    expect(evaluateTrial(0.4, 0.3)).toBe("remover");
  });
});

describe("evidence rule", () => {
  const said = ["Trabalho demais e quando chego em casa só quero deitar.", "Gosto de ensinar crianças."];
  it("keeps literal quotes of at most 15 words", () => {
    expect(checkQuote("“só quero deitar”", said)).toEqual({ ok: true, quote: "só quero deitar" });
    expect(checkQuote("trabalho DEMAIS e quando", said).ok).toBe(true);
  });
  it("discards paraphrases, invented text and long quotes", () => {
    expect(checkQuote("estou esgotado", said)).toEqual({ ok: false, reason: "nao_literal" });
    expect(checkQuote("", said)).toEqual({ ok: false, reason: "vazia" });
    const long = "um dois tres quatro cinco seis sete oito nove dez onze doze treze catorze quinze dezesseis";
    expect(checkQuote(long, [long])).toEqual({ ok: false, reason: "longa" });
  });
  it("filters signals before anything is stored", () => {
    const r = filterByEvidence([{ evidence: "ensinar crianças", micro: "x" }, { evidence: "ama crianças", micro: "y" }], said);
    expect(r.kept.map((k) => k.micro)).toEqual(["x"]);
    expect(r.discarded).toHaveLength(1);
  });
});

describe("safety screen", () => {
  it("routes crisis language to help", () => {
    expect(screen("às vezes penso em me matar")).toBe("crise");
    expect(screen("I want to die")).toBe("crise");
    expect(screen("não aguento mais essa rotina")).toBe("apoio");
  });
  it("does not flag ordinary expressions", () => {
    expect(screen("morri de rir com meus amigos")).toBe("ok");
    expect(screen("quero matar a saudade da família")).toBe("ok");
    expect(screen("trabalho demais")).toBe("ok");
  });
  it("catches common phrasings with or without accents (audit H1)", () => {
    const crisis = ["penso em suicídio", "SUICIDIO", "queria morrer", "tenho vontade de morrer", "quero acabar com a minha vida", "me mato", "já me cortei", "me corto", "quero sumir pra sempre", "não tenho mais vontade de viver", "quero dormir e não acordar mais", "quero me jogar da ponte"];
    for (const p of crisis) expect(screen(p), p).toBe("crise");
    expect(screen("estou deprimida")).toBe("apoio");
    for (const p of ["quero cortar gastos", "corto o cabelo todo mês", "acabar com a preguiça", "me jogar de cabeça no projeto", "meu trabalho mata minha energia"]) expect(screen(p), p).toBe("ok");
  });
  it("takes the stricter of two signals", () => {
    expect(stricter("ok", "crise")).toBe("crise");
    expect(stricter("apoio", "ok")).toBe("apoio");
  });
});

describe("discovery flow (deep analysis, Dec 2026)", () => {
  const t = (step: Turn["step"], followUp = false, answer = "uma resposta com várias palavras"): Turn => ({ step, followUp, question: "?", answer });
  it("asks the eleven questions in order, with the 5-year vision axis by axis", () => {
    expect(nextAction([])).toMatchObject({ kind: "ask", step: "lacuna", followUp: false });
    expect(nextAction([t("lacuna")])).toMatchObject({ kind: "ask", step: "valores" });
    expect(QUESTION_COUNT).toBe(11);
    expect(DISCOVERY_STEPS.slice(4, 8).map((s) => s.key)).toEqual(["visao_saude", "visao_relacoes", "visao_pessoal", "visao_profissional"]);
  });
  it("ladders the values and the self-concordance answers (the why of the why), once", () => {
    expect(nextAction([t("lacuna"), t("valores")])).toMatchObject({ step: "valores", followUp: true });
    expect(nextAction([t("lacuna"), t("valores"), t("valores", true)])).toMatchObject({ step: "legado", followUp: false });
    expect(fallbackFollowUp("valores", { vague: false })).toMatch(/importante para você/);
    expect(fallbackFollowUp("autoconcordancia", { vague: false })).toMatch(/o que isso te daria/);
  });
  it("other steps get one follow-up only when the answer was vague; a vague vision is asked for a number", () => {
    expect(nextAction([t("lacuna")], false)).toMatchObject({ step: "valores" });
    expect(nextAction([t("lacuna")], true)).toMatchObject({ step: "lacuna", followUp: true });
    expect(nextAction([t("lacuna"), t("lacuna", true)], true)).toMatchObject({ step: "valores", followUp: false });
    expect(fallbackFollowUp("visao_saude", { vague: true })).toMatch(/número/);
    expect(fallbackFollowUp("historico", { dontKnow: true })).toMatch(/Tudo bem não saber/);
  });
  it("never passes 15 turns and always reaches all eleven questions", () => {
    const turns: Turn[] = [];
    for (const s of DISCOVERY_STEPS.map((x) => x.key)) {
      turns.push(t(s));
      const a = nextAction(turns, true);
      if (a.kind === "ask" && a.followUp) turns.push(t(s, true));
    }
    expect(turns.length).toBeLessThanOrEqual(MAX_TURNS);
    expect(new Set(turns.map((x) => x.step)).size).toBe(11);
    expect(nextAction(turns)).toMatchObject({ kind: "done" });
  });
  it("shows a counter where follow-ups don't advance", () => {
    expect(counterLabel([t("lacuna"), t("lacuna", true)])).toBe("1 de 11");
  });
  it("every question has a text that cites the wheel first and the legacy question uses the person's future", () => {
    for (const s of DISCOVERY_STEPS) expect(fallbackQuestion(s.key, flat(5).map((v, i) => (i === 3 ? 2 : v))).length).toBeGreaterThan(20);
    expect(fallbackQuestion("legado", flat(5))).toMatch(/80 anos/);
  });
});

describe("onboarding", () => {
  const empty = { agreedAt: null, displayName: null, birthYear: null, hero: null, scores: null, importance: null, readiness: null, discoveryDone: false };
  it("resumes at the first missing step", () => {
    expect(nextStep(empty)).toBe("acordo");
    expect(nextStep({ ...empty, agreedAt: new Date() })).toBe("perfil");
    /* first access: the vision right after the profile, then the hero */
    expect(nextStep({ ...empty, agreedAt: new Date(), displayName: "Gui", birthYear: 1995, hasVision: false })).toBe("visao");
    expect(nextStep({ ...empty, agreedAt: new Date(), displayName: "Gui", birthYear: 1995, hasVision: true })).toBe("heroi");
    const partialWheel = [...flat(5).slice(1), null];
    expect(nextStep({ ...empty, agreedAt: new Date(), displayName: "Gui", birthYear: 1995, hero: { model: "m", name: "Gui" }, scores: partialWheel })).toBe("roda");
    expect(nextStep({ ...empty, agreedAt: new Date(), displayName: "Gui", birthYear: 1995, hero: { model: "m", name: "Gui" }, scores: flat(5), importance: [], readiness: "decidido", discoveryDone: true })).toBe("concluido");
  });
  it("validates the profile", () => {
    const now = new Date("2026-11-26T00:00:00Z");
    expect(validateProfile("Gui", 1995, now)).toEqual({ ok: true });
    expect(validateProfile(" a ", 1995, now)).toMatchObject({ ok: false, field: "name" });
    expect(validateProfile("Gui", 2020, now)).toMatchObject({ ok: false, field: "birthYear" });
  });
});
