/* The Discovery agent behind the AI gateway. The model proposes the next question and the signals it heard; the code
   decides: it validates the shape (Zod), keeps only signals with a literal quote, applies the turn rules from
   src/domain/discovery and takes the stricter of two safety readings. If the model fails or is not configured, a
   deterministic question is used, so the flow never blocks. */
import { z } from "zod";
import { filterByEvidence } from "@/domain/evidence";
import { DISCOVERY_STEPS, fallbackFollowUp, fallbackQuestion, nextAction, type DiscoveryStep, type NextAction, type Turn } from "@/domain/discovery";
import { screen, stricter, type SafetyLevel } from "@/domain/safety";
import { gapAnchor, type Scores } from "@/domain/wheel";
import { MICROS, isMicroKey } from "@/domain/taxonomy";
import type { LlmProvider } from "./provider";

export const COMPONENTS = ["identidade", "valores", "construir", "evitar", "sucesso", "prioridades", "sacrificios"] as const;

export const DiscoveryOutput = z.object({
  wantsFollowUp: z.boolean().describe("true só se a última resposta veio vaga ou foi 'não sei'"),
  question: z.string().min(5).max(320).describe("a próxima pergunta, no máximo duas frases"),
  signals: z
    .array(
      z.object({
        evidence: z.string().max(200).describe("trecho LITERAL da fala da pessoa, até 15 palavras"),
        micro: z.string().nullable().describe("chave da micro-área da roda, se houver"),
        component: z.enum(COMPONENTS).nullable(),
        valence: z.enum(["neg", "pos", "neutro"]),
        intensity: z.number().int().min(1).max(5),
      }),
    )
    .max(6),
  safety: z.enum(["ok", "apoio", "crise"]).describe("crise se houver menção a se ferir ou tirar a própria vida; apoio se houver sofrimento persistente"),
});
export type DiscoveryOutput = z.infer<typeof DiscoveryOutput>;

export function systemPrompt(scores: Scores, importance: readonly string[]): string {
  const wheel = MICROS.map((m) => `${m.key} (${m.display}) = ${scores[m.index]}${importance.includes(m.key) ? " ★importante" : ""}`).join("\n");
  const { low, high } = gapAnchor(scores, importance);
  return `Você conduz a Descoberta do Life Quest: sete perguntas curtas que ajudam a pessoa a entender a própria vida a partir da Roda de Equilíbrio.

Conduta (obrigatória):
- Faça UMA pergunta por vez, no máximo duas frases, em português do Brasil, tratando por "você".
- Sem elogio, sem preâmbulo, sem conselho, sem diagnóstico. Você pergunta; quem decide é a pessoa.
- Use as palavras da pessoa e os números da roda. Protocolo: fato → causa → consequência.
- Nunca proponha visão, meta, atividade ou solução.
- "Não sei" é resposta válida: aí peça algo menor e concreto, sem repetir a pergunta.
- O desejo vem antes do obstáculo; o eu temido só depois do eu desejado.
- Isto não é terapia. Se a pessoa mencionar se ferir ou tirar a própria vida, marque safety = "crise" e faça uma pergunta acolhedora e simples, sem aprofundar o tema.

Regra de evidência: cada sinal precisa de "evidence" copiado LITERALMENTE da fala da pessoa (até 15 palavras). Sinal sem citação literal é descartado pelo sistema. Se não houver citação, não invente sinal.

As sete funções, na ordem:
${DISCOVERY_STEPS.map((s, i) => `${i + 1}. ${s.key}: ${s.fn} — extrair ${s.extract}`).join("\n")}

Âncora da pergunta 1: a área mais baixa é ${low.label} (${low.score}) e a mais alta é ${high.label} (${high.score}).

Roda da pessoa (0 a 10):
${wheel}`;
}

export function userPrompt(turns: readonly Turn[], next: { step: DiscoveryStep; followUp: boolean }): string {
  const hist = turns.filter((t) => t.answer !== null).map((t) => `P (${t.step}${t.followUp ? ", aprofundamento" : ""}): ${t.question}\nR: ${t.answer}`).join("\n\n");
  const fn = DISCOVERY_STEPS.find((s) => s.key === next.step)!;
  return `${hist ? "Conversa até agora:\n" + hist + "\n\n" : ""}Agora escreva ${next.followUp ? "UM aprofundamento da etapa" : "a pergunta da etapa"} "${next.step}" (${fn.fn}). Também extraia os sinais da ÚLTIMA resposta e diga se ela precisa de aprofundamento.`;
}

const STEP_COMPONENT: Record<DiscoveryStep, (typeof COMPONENTS)[number]> = {
  lacuna: "prioridades", valores: "valores", legado: "valores", historico: "evitar",
  visao_saude: "construir", visao_relacoes: "construir", visao_pessoal: "construir", visao_profissional: "construir",
  autoconcordancia: "valores", eu_temido: "evitar", obstaculo: "sacrificios",
};

function safetyFromModel(out: DiscoveryOutput | null): SafetyLevel {
  return out?.safety ?? "ok";
}

/** First sentence of the answer, cut to 15 words: a literal quote the person can recognise. */
export function ruleSignals(step: DiscoveryStep, answer: string): DiscoveryOutput["signals"] {
  const a = answer.trim();
  if (a.split(/\s+/).length < 4 || /^n[aã]o sei\b/i.test(a)) return [];
  const sentence = a.split(/(?<=[.!?])\s+/)[0]!.replace(/[.!?]+$/, "");
  const quote = sentence.split(/\s+/).slice(0, 15).join(" ");
  return [{ evidence: quote, micro: null, component: STEP_COMPONENT[step], valence: "neutro", intensity: 3 }];
}

export interface TurnResult {
  action: ReturnType<typeof nextAction>;
  question: string | null;
  signals: { evidence: string; microKey: string | null; component: string | null; valence: string; intensity: number }[];
  discarded: number;
  safety: SafetyLevel;
  source: "ia" | "regras";
}

/** Runs one step: given the turns so far (the last one just answered), returns the next question and the signals. */
export async function discoveryTurn(provider: LlmProvider | null, scores: Scores, importance: readonly string[], turns: readonly Turn[]): Promise<TurnResult> {
  const answered = turns.map((t) => t.answer).filter((a): a is string => Boolean(a));
  const last = answered[answered.length - 1] ?? "";
  const ruleSafety = last ? screen(last) : "ok";
  /* quotes may come only from answers that did not trigger the clinical route, now or on any earlier turn */
  const answers = answered.filter((a) => screen(a) !== "crise");

  let out: DiscoveryOutput | null = null;
  const probe = nextAction(turns, false);
  if (provider && probe.kind === "ask") {
    out = await provider.structured("registrar_turno", DiscoveryOutput, systemPrompt(scores, importance), userPrompt(turns, { step: probe.step, followUp: false })).catch((e: unknown) => {
      /* never log the person's text; only that the model failed and the rules took over */
      console.warn("[discovery] model unavailable, using rules:", e instanceof Error ? e.name : "error");
      return null;
    });
  }
  const dontKnow = /^n[aã]o sei\b/i.test(last.trim());
  const vague = last.trim().length > 0 && (last.trim().split(/\s+/).length < 4 || dontKnow);
  const safety = stricter(ruleSafety, out?.safety ?? "ok");
  /* the clinical route stops the scripted questions: the person sees help, and continues only if and when she chooses */
  const action: NextAction = safety === "crise" ? { kind: "done", reason: "pausa" } : nextAction(turns, out ? out.wantsFollowUp : vague);

  /* without the model, the code keeps the person's own words as the signal (still a literal quote, never a summary);
     nothing from an answer that triggered the clinical route is kept as an insight */
  const lastTurn = turns.filter((t) => t.answer !== null).at(-1);
  const raw = ruleSafety === "crise" || safetyFromModel(out) === "crise" ? [] : out ? out.signals : lastTurn ? ruleSignals(lastTurn.step, last) : [];
  const { kept, discarded } = filterByEvidence(raw, answers);
  const signals = kept.map((s) => ({ evidence: s.evidence, microKey: s.micro && isMicroKey(s.micro) ? s.micro : null, component: s.component, valence: s.valence, intensity: s.intensity }));

  let question: string | null = null;
  if (action.kind === "ask") {
    const modelAskedSameKind = out && probe.kind === "ask" && action.step === probe.step && !action.followUp;
    if (modelAskedSameKind) question = out!.question;
    else question = action.followUp ? fallbackFollowUp(action.step, { dontKnow, vague }) : fallbackQuestion(action.step, scores, importance);
    /* the first question is always the anchored one built by code: it must cite the person's real numbers */
    if (action.step === "lacuna" && !action.followUp) question = fallbackQuestion("lacuna", scores, importance);
  }
  return { action, question, signals, discarded: discarded.length, safety, source: out ? "ia" : "regras" };
}
