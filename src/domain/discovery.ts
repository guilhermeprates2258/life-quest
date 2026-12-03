/* Discovery: the deep initial analysis (methodology, "As 7 perguntas da Discovery", deepened in Dec 2026 at the
   owner's request). Eleven questions, about 15 minutes, no AI needed:
   - anchored on the person's own wheel (the gap),
   - values from peak experiences and from legacy, each followed by "o porquê do porquê" (laddering),
   - the 5-year vision asked axis by axis, so the Life Vision is built from her own words and stays balanced,
   - self-concordance laddered to a value, then the feared self, then the inner obstacle.
   Desire comes before obstacle, and the feared self only after the desired one. "Não sei" is a valid answer: the
   follow-up asks something smaller. Visible counter; follow-ups don't advance it; hard cap of 15 turns. */
import { gapAnchor, type Scores } from "./wheel";
import type { AxisKey } from "./taxonomy";

export const DISCOVERY_STEPS = [
  { key: "lacuna", fn: "Lacuna (ancorada na roda)", extract: "Tensões e trocas atuais", ladder: false },
  { key: "valores", fn: "Valores por experiências de pico", extract: "Valores nas palavras da pessoa", ladder: true },
  { key: "legado", fn: "Legado (aos 80 anos)", extract: "Valores de longo prazo", ladder: false },
  { key: "historico", fn: "Histórico de tentativas", extract: "Barreira provável", ladder: false },
  { key: "visao_saude", fn: "Visão de 5 anos: Saúde", extract: "Imagem concreta e mensurável", ladder: false },
  { key: "visao_relacoes", fn: "Visão de 5 anos: Relações", extract: "Imagem concreta e mensurável", ladder: false },
  { key: "visao_pessoal", fn: "Visão de 5 anos: Desenvolvimento pessoal", extract: "Imagem concreta e mensurável", ladder: false },
  { key: "visao_profissional", fn: "Visão de 5 anos: Desenvolvimento profissional", extract: "Imagem concreta e mensurável", ladder: false },
  { key: "autoconcordancia", fn: "Autoconcordância (o porquê do porquê)", extract: "Motivo autônomo ou controlado", ladder: true },
  { key: "eu_temido", fn: "Eu temido", extract: "Motivação de prevenção, com cuidado", ladder: false },
  { key: "obstaculo", fn: "Obstáculo interno", extract: "Obstáculo para o plano se-então", ladder: false },
] as const;

export type DiscoveryStep = (typeof DISCOVERY_STEPS)[number]["key"];
export const QUESTION_COUNT = DISCOVERY_STEPS.length;
export const MAX_TURNS = 15;

/** The four vision questions, by axis: their answers become the Life Vision's sentences. */
export const VISION_STEPS: Record<AxisKey, DiscoveryStep> = {
  SAUDE: "visao_saude",
  RELACOES: "visao_relacoes",
  PESSOAL: "visao_pessoal",
  PROFISSIONAL: "visao_profissional",
};

const LADDER = new Set<string>(DISCOVERY_STEPS.filter((s) => s.ladder).map((s) => s.key));

export interface Turn {
  step: DiscoveryStep;
  followUp: boolean;
  question: string;
  answer: string | null;
}

export type NextAction = { kind: "ask"; step: DiscoveryStep; index: number; followUp: boolean } | { kind: "done"; reason: "completo" | "limite_de_turnos" | "pausa" };

/** Decides the next question. Laddering steps always get one "why" follow-up; any step gets one when the answer was
    vague or "não sei" (`wantsFollowUp`: the AI's judgement, or the rules' when there is no AI). */
export function nextAction(turns: readonly Turn[], wantsFollowUp = false): NextAction {
  const answered = turns.filter((t) => t.answer !== null);
  if (answered.length >= MAX_TURNS) return { kind: "done", reason: "limite_de_turnos" };
  const last = answered[answered.length - 1];
  if (last && !last.followUp && (wantsFollowUp || LADDER.has(last.step))) {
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

const VISION_Q = (area: string, hint: string) =>
  `É um dia comum daqui a 5 anos e deu certo, porque você trabalhou por isso. ${area}: o que alguém veria você fazendo? ${hint}`;

/** Deterministic question texts: the questions when there is no AI, and the agent's reference when there is. */
export function fallbackQuestion(step: DiscoveryStep, scores: Scores, importantKeys: readonly string[] = []): string {
  switch (step) {
    case "lacuna": {
      const { low, high } = gapAnchor(scores, importantKeys);
      if (high.score <= low.score) return `Você deu ${low.score} para quase tudo, inclusive ${low.label}. O que faria uma dessas áreas subir?`;
      return `Você deu ${low.score} para ${low.label} e ${high.score} para ${high.label}. O que sustenta essa diferença?`;
    }
    case "valores":
      return "Pense num momento em que você sentiu orgulho de si, de verdade. O que estava fazendo, e com quem?";
    case "legado":
      return "Imagine o seu aniversário de 80 anos. O que você gostaria que as pessoas que você ama dissessem sobre quem você foi?";
    case "historico":
      return "O que você já tentou mudar antes e por que parou?";
    case "visao_saude":
      return VISION_Q("Na sua saúde (corpo, mente, descanso, fé)", "Se puder, diga um número: quantas vezes, quanto, por quanto tempo.");
    case "visao_relacoes":
      return VISION_Q("Nas suas relações (família, amor, amigos, comunidade)", "Quem está com você e o que vocês fazem juntos?");
    case "visao_pessoal":
      return VISION_Q("No seu desenvolvimento pessoal (o que aprende, cria, vive)", "O que você sabe fazer que hoje ainda não sabe?");
    case "visao_profissional":
      return VISION_Q("No seu trabalho e no seu dinheiro", "O que você faz, para quem, e quanto entrega ou ganha?");
    case "autoconcordancia":
      return "De tudo o que você descreveu, o que mais importa para você? Se ninguém soubesse, ainda importaria?";
    case "eu_temido":
      return "Se nada mudar, onde você teme estar daqui a 5 anos?";
    case "obstaculo":
      return "O que em você mesmo mais provavelmente vai atrapalhar esse caminho?";
  }
}

/** Follow-ups: smaller after "não sei", an example after a vague answer, the next "why" on laddering steps, and a
    number after a vague vision (so the goals can be measured later). */
export function fallbackFollowUp(step: DiscoveryStep, o: { dontKnow?: boolean; vague?: boolean } | boolean = {}): string {
  const opts = typeof o === "boolean" ? { dontKnow: o } : o;
  if (opts.dontKnow) return "Tudo bem não saber. Pensando só nesta semana, o que vem primeiro à cabeça?";
  if (step === "valores" && !opts.vague) return "E o que esse momento diz sobre o que é importante para você?";
  if (step === "autoconcordancia" && !opts.vague) return "E se você conseguisse isso, o que isso te daria? Por que isso importa?";
  if (step.startsWith("visao_")) return "Consegue colocar um número ou um sinal concreto nisso? Por exemplo: quantas vezes por semana, quanto, até quando.";
  if (step === "lacuna") return "Pode me dar um exemplo da última semana em que isso apareceu?";
  return "Pode me contar um pouco mais, com um exemplo?";
}

/** Counter text shown to the person: follow-ups don't advance the number. */
export function counterLabel(turns: readonly Turn[]): string {
  const steps = new Set(turns.map((t) => t.step)).size;
  return `${Math.max(1, Math.min(QUESTION_COUNT, steps))} de ${QUESTION_COUNT}`;
}
