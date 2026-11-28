/* Profile layers that are measured per goal (methodology, "Modelo de perfil em quatro camadas"),
   the viability check of a deadline, and the evaluation of personal mechanism trials. */

/* ---------------- Layer A — readiness (HAPA) */
export const READINESS = {
  explorador: { label: "Explorador", says: "Não sei bem o que quero" },
  decidido: { label: "Decidido sem trilho", says: "Sei o que quero, não sei por onde começar" },
  em_movimento: { label: "Em movimento", says: "Já comecei" },
  manutencao: { label: "Em manutenção", says: "Já virou rotina" },
  retomada: { label: "Em retomada", says: "Eu fazia e parei" },
} as const;
export type Readiness = keyof typeof READINESS;
export const READINESS_KEYS = Object.keys(READINESS) as Readiness[];

/** Behaviour updates the declared state: three weeks at ≥ 70% → "em movimento"; a moving goal that falls under 40%
    for two weeks → "retomada". Returns the same state when no rule applies. */
export function nextReadiness(current: Readiness, weeklyRates: readonly number[]): Readiness {
  const last = (n: number) => weeklyRates.slice(-n);
  if ((current === "decidido" || current === "retomada" || current === "explorador") && weeklyRates.length >= 3 && last(3).every((r) => r >= 0.7)) return "em_movimento";
  if ((current === "em_movimento" || current === "manutencao") && weeklyRates.length >= 2 && last(2).every((r) => r < 0.4)) return "retomada";
  return current;
}

/* ---------------- Layer B — quality of motivation (self-concordance, Sheldon & Elliot) */
export interface Motives {
  external: number; // 1..7
  introjected: number;
  identified: number;
  intrinsic: number;
}

export function selfConcordance(m: Motives): number {
  for (const v of Object.values(m)) if (!Number.isInteger(v) || v < 1 || v > 7) throw new Error("Motive items are integers from 1 to 7");
  return m.identified + m.intrinsic - (m.external + m.introjected);
}

/** A negative index never blocks the goal: it opens the question "whose goal is this?". */
export function needsOwnershipQuestion(m: Motives): boolean {
  return selfConcordance(m) < 0;
}

/* ---------------- Viability of a deadline (mechanism 2) */
export interface ViabilityInput {
  /** hours per week the capacity engine frees for goals */
  hoursPerWeek: number;
  /** share of those hours given to this goal, 0..1 */
  goalShare: number;
  /** weeks until the chosen deadline */
  weeks: number;
  /** estimated hours of all milestones */
  estimatedHours: number;
  /** planning-fallacy slack; 1.5 until the person has 8 weeks of real data */
  slack?: number;
}

export type ViabilityReading = "confortavel" | "apertado" | "irreal";

export function viability(i: ViabilityInput): { v: number; reading: ViabilityReading; feasibleWeeks: number } {
  const k = i.slack ?? 1.5;
  const need = i.estimatedHours * k;
  const perWeek = i.hoursPerWeek * i.goalShare;
  const available = perWeek * i.weeks;
  const v = need > 0 ? available / need : Infinity;
  const reading: ViabilityReading = v >= 1.2 ? "confortavel" : v >= 0.9 ? "apertado" : "irreal";
  return { v, reading, feasibleWeeks: perWeek > 0 ? Math.ceil(need / perWeek) : Infinity };
}

/** After 8 weeks the slack becomes the person's own ratio of real to estimated hours (never below 1). */
export function personalSlack(realHours: number, estimatedHours: number, weeksOfData: number): number {
  if (weeksOfData < 8 || estimatedHours <= 0) return 1.5;
  return Math.max(1, realHours / estimatedHours);
}

/* ---------------- Mechanism trials (recommendation engine) */
export type TrialOutcome = "manter" | "proximo" | "remover";

/** Keep if adherence rose ≥ 15 percentage points; remove if it fell; otherwise try the next mechanism. */
export function evaluateTrial(adherenceBefore: number, adherenceAfter: number): TrialOutcome {
  const delta = (adherenceAfter - adherenceBefore) * 100;
  if (delta >= 15) return "manter";
  if (delta < 0) return "remover";
  return "proximo";
}

/** Priority order of the engine: safety > capacity > direction > execution > maintenance. */
export const ENGINE_LAYERS = ["seguranca", "capacidade", "direcao", "execucao", "manutencao"] as const;
export const MAX_NEW_MECHANISMS = 2;
