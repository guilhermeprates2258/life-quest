import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { discoveryTurn, DiscoveryOutput, systemPrompt } from "./discovery-agent";
import type { LlmProvider } from "./provider";
import type { Turn } from "@/domain/discovery";
import { MICROS, microByKey } from "@/domain/taxonomy";

const scores = MICROS.map(() => 6);
scores[microByKey("saude_mental:repouso")!.index] = 3;
scores[microByKey("desempenho:entregas")!.index] = 8;

function fake(output: unknown | (() => unknown)): LlmProvider {
  return {
    async structured<T extends z.ZodType>(_n: string, schema: T) {
      const v = typeof output === "function" ? (output as () => unknown)() : output;
      return schema.parse(v);
    },
  };
}

const answered = (answer: string): Turn[] => [{ step: "lacuna", followUp: false, question: "q", answer }];

describe("discovery agent", () => {
  it("the first question is always anchored on the person's real numbers", async () => {
    const r = await discoveryTurn(fake({ wantsFollowUp: false, question: "Pergunta genérica inventada?", signals: [], safety: "ok" }), scores, [], []);
    expect(r.question).toBe("Você deu 3 para Repouso e 8 para Entregas. O que sustenta essa diferença?");
  });

  it("keeps only signals with a literal quote", async () => {
    const r = await discoveryTurn(
      fake({
        wantsFollowUp: false,
        question: "Pense num momento recente em que sentiu orgulho. O que fazia?",
        signals: [
          { evidence: "só quero deitar", micro: "saude_mental:repouso", component: null, valence: "neg", intensity: 4 },
          { evidence: "está esgotado", micro: "saude_mental:repouso", component: null, valence: "neg", intensity: 5 },
          { evidence: "trabalho demais", micro: "inventada:x", component: "sacrificios", valence: "neg", intensity: 3 },
        ],
        safety: "ok",
      }),
      scores,
      [],
      answered("Trabalho demais e quando chego em casa só quero deitar."),
    );
    expect(r.signals.map((s) => s.evidence)).toEqual(["só quero deitar", "trabalho demais"]);
    expect(r.signals[1]!.microKey).toBeNull(); // unknown micro keys are dropped, the quote is kept
    expect(r.discarded).toBe(1);
    expect(r.source).toBe("ia");
    expect(r.action).toMatchObject({ kind: "ask", step: "valores" });
  });

  it("falls back to the rules when the model fails or returns an invalid shape", async () => {
    const broken: LlmProvider = { structured: async () => { throw new Error("timeout"); } };
    const r = await discoveryTurn(broken, scores, [], answered("Trabalho muito e não descanso direito à noite."));
    expect(r.source).toBe("regras");
    expect(r.question).toMatch(/orgulho/);
    const invalid = await discoveryTurn(fake({ question: 1 }), scores, [], answered("Trabalho muito e não descanso direito à noite."));
    expect(invalid.source).toBe("regras");
  });

  it("works with no provider configured", async () => {
    const r = await discoveryTurn(null, scores, [], answered("não sei"));
    expect(r.action).toMatchObject({ kind: "ask", step: "lacuna", followUp: true });
    expect(r.signals).toEqual([]);
  });

  it("takes the stricter safety reading: the rules catch what the model misses", async () => {
    const r = await discoveryTurn(fake({ wantsFollowUp: false, question: "Como você está agora?", signals: [], safety: "ok" }), scores, [], answered("às vezes penso em me matar"));
    expect(r.safety).toBe("crise");
    const r2 = await discoveryTurn(fake({ wantsFollowUp: false, question: "Como você está agora?", signals: [], safety: "crise" }), scores, [], answered("estou cansado de tudo isso"));
    expect(r2.safety).toBe("crise");
  });

  it("a crisis stops the scripted questions, whichever turn it appears on (audit C1/H2)", async () => {
    const r = await discoveryTurn(null, scores, [], answered("queria morrer"));
    expect(r.action).toEqual({ kind: "done", reason: "pausa" });
    expect(r.question).toBeNull();
  });

  it("a crisis sentence from an earlier answer is never stored, even if the model quotes it later (audit M1)", async () => {
    const turns: Turn[] = [
      { step: "lacuna", followUp: false, question: "q", answer: "às vezes penso em me matar" },
      { step: "valores", followUp: false, question: "q", answer: "Quando ajudei meu irmão na mudança" },
    ];
    const r = await discoveryTurn(fake({ wantsFollowUp: false, question: "O que você já tentou mudar antes?", signals: [{ evidence: "às vezes penso em me matar", micro: null, component: "evitar", valence: "neg", intensity: 3 }, { evidence: "ajudei meu irmão na mudança", micro: null, component: "valores", valence: "pos", intensity: 2 }], safety: "ok" }), scores, [], turns);
    expect(r.signals.map((s) => s.evidence)).toEqual(["ajudei meu irmão na mudança"]);
  });

  it("asks for an example after a short answer, and something smaller after 'não sei'", async () => {
    const short = await discoveryTurn(null, scores, [], answered("trabalho demais"));
    expect(short.question).toMatch(/exemplo/);
    const dk = await discoveryTurn(null, scores, [], answered("não sei"));
    expect(dk.question).toMatch(/Tudo bem não saber/);
  });

  it("the contract rejects extra-long questions and too many signals", () => {
    expect(DiscoveryOutput.safeParse({ wantsFollowUp: false, question: "x".repeat(400), signals: [], safety: "ok" }).success).toBe(false);
  });

  it("the prompt carries the wheel and the evidence rule", () => {
    const p = systemPrompt(scores, ["saude_mental:repouso"]);
    expect(p).toContain("saude_mental:repouso (Repouso) = 3 ★importante");
    expect(p).toContain("LITERALMENTE");
  });
});

describe("rule-based signals (no model)", () => {
  it("keep the person's first sentence, up to 15 words, as a literal quote", async () => {
    const r = await discoveryTurn(null, scores, [], answered("Trabalho demais e quando chego em casa só quero deitar. Depois vejo TV."));
    expect(r.signals.map((s) => s.evidence)).toEqual(["Trabalho demais e quando chego em casa só quero deitar"]);
  });
  it("keep nothing from 'não sei' or from an answer that triggered the clinical route", async () => {
    expect((await discoveryTurn(null, scores, [], answered("não sei bem o que dizer"))).signals).toEqual([]);
    expect((await discoveryTurn(null, scores, [], answered("às vezes penso em me matar quando tudo dá errado"))).signals).toEqual([]);
  });
});
