/* Discovery: seven questions with methodological functions (methodology, "As 7 perguntas da Discovery").
   Visible counter, at most one follow-up per question, hard cap of 11 turns. Desire comes before obstacle, and the
   feared self only after the desired one. "Não sei" is a valid answer: the follow-up asks something smaller. */
import { gapAnchor, type Scores } from "./wheel";

export const DISCOVERY_STEPS = [
  { key: "lacuna", fn: "Lacuna (ancorada na roda)", extract: "Tensões e trocas atuais" },
  { key: "valores", fn: "Valores por experiências de pico", extract: "3 valores nas palavras da pessoa" },
  { key: "historico", fn: "Histórico de tentativas", extract: "Barreira provável" },
  { key: "melhor_eu", fn: "Melhor Eu Possível", extract: "Imagens concretas para a visão" },
  { key: "autoconcordancia", fn: "Autoconcordância", extract: "Motivo autônomo ou controlado" },
  { key: "eu_temido", fn: "Eu temido", extract: "Motivação de prevenção, com cuidado" },
  { key: "obstaculo", fn: "Obstáculo interno", extract: "Obstáculo para o plano se-então" },
] as const;

export type DiscoveryStep = (typeof DISCOVERY_STEPS)[number]["key"];
export const MAX_TURNS = 11;
export const QUESTION_COUNT = DISCOVERY_STEPS.length;

export interface Turn {
  step: DiscoveryStep;
  followUp: boolean;
  question: string;
  answer: string | null;
}

export type NextAction = { kind: "ask"; step: DiscoveryStep; index: number; followUp: boolean } | { kind: "done"; reason: "completo" | "limite_de_turnos" | "pausa" };

/** Decides the next question. `wantsFollowUp` is the AI's judgement on the last answer (vague, or "não sei"). */
export function nextAction(turns: readonly Turn[], wantsFollowUp = false): NextAction {
  const answered = turns.filter((t) => t.answer !== null);
  if (answered.length >= MAX_TURNS) return { kind: "done", reason: "limite_de_turnos" };
  const last = answered[answered.length - 1];
  if (last && wantsFollowUp && !last.followUp) {
    const sameStepFollowUps = answered.filter((t) => t.step === last.step && t.followUp).length;
    const remainingMain = QUESTION_COUNT - new Set(answered.map((t) => t.step)).size;
    /* never spend the last turns on follow-ups when main questions are still pending */
    if (sameStepFollowUps === 0 && answered.length + 1 + remainingMain <= MAX_TURNS) {
      return { kind: "ask", step: last.step, index: DISCOVERY_STEPS.findIndex((s) => s.key === last.step), followUp: true };
    }
  }
  const done = new Set(answered.map((t) => t.step));
  const idx = DISCOVERY_STEPS.findIndex((s) => !done.has(s.key));
  if (idx < 0) return { kind: "done", reason: "completo" };
  return { kind: "ask", step: DISCOVERY_STEPS[idx]!.key, index: idx, followUp: false };
}

/** Deterministic question texts: used when the AI is unavailable and as the agent's reference. */
export function fallbackQuestion(step: DiscoveryStep, scores: Scores, importantKeys: readonly string[] = []): string {
  switch (step) {
    case "lacuna": {
      const { low, high } = gapAnchor(scores, importantKeys);
      if (high.score <= low.score) return `Você deu ${low.score} para quase tudo, inclusive ${low.label}. O que faria uma dessas áreas subir?`;
      return `Você deu ${low.score} para ${low.label} e ${high.score} para ${high.label}. O que sustenta essa diferença?`;
    }
    case "valores":
      return "Pense num momento recente em que você sentiu orgulho de si. O que estava fazendo?";
    case "historico":
      return "O que você já tentou mudar antes e por que parou?";
    case "melhor_eu":
      return "É um dia comum daqui a 5 anos e as coisas deram certo porque você trabalhou por isso. Como é esse dia?";
    case "autoconcordancia":
      return "Por que isso importa para você? Se ninguém soubesse, ainda importaria?";
    case "eu_temido":
      return "Se nada mudar, onde você teme estar daqui a 5 anos?";
    case "obstaculo":
      return "O que em você mesmo mais provavelmente vai atrapalhar?";
  }
}

/** Follow-up when the last answer was "não sei" (ask something smaller) or just short (ask for one example). */
export function fallbackFollowUp(step: DiscoveryStep, dontKnow = false): string {
  if (dontKnow) return "Tudo bem não saber. Pensando só nesta semana, o que vem primeiro à cabeça?";
  return step === "lacuna" ? "Pode me dar um exemplo da última semana em que isso apareceu?" : "Pode me contar um pouco mais, com um exemplo?";
}

/** Counter text shown to the person: follow-ups don't advance the number. */
export function counterLabel(turns: readonly Turn[]): string {
  const steps = new Set(turns.map((t) => t.step)).size;
  return `${Math.max(1, Math.min(QUESTION_COUNT, steps))} de ${QUESTION_COUNT}`;
}
