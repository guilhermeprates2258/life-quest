/* Text written by the person shows up all over the app (vision, goals, micro-goals). The owner's rule (2026-12-08):
   free text must not stay subject to grammar slips. Three layers:
   1. most texts are picked, not typed (src/domain/micro-library.ts and the vision phrases);
   2. what is typed is tidied by these deterministic rules before it is stored (spacing, capitals, punctuation and a
      short list of unambiguous accent slips);
   3. when an AI key is configured, a writing review is offered and only applied if the person accepts it.
   Nothing here changes meaning: no word is added, removed or reordered beyond the fixed list below. */

export type TextKind = "frase" | "titulo";

/* Unambiguous slips only: words that, without the accent, do not exist in Portuguese or are near-always a slip.
   Ambiguous pairs (esta/está, ate/até, so/só, e/é, pais/país, sabia/sábia) are left alone on purpose. */
const SLIPS: Record<string, string> = {
  voce: "você", voces: "vocês", nao: "não", tambem: "também", entao: "então", ja: "já", agua: "água", saude: "saúde",
  familia: "família", exercicio: "exercício", exercicios: "exercícios", ingles: "inglês",
  musica: "música", habito: "hábito", habitos: "hábitos", proposito: "propósito", rapido: "rápido",
  facil: "fácil", dificil: "difícil", possivel: "possível", proximo: "próximo", proxima: "próxima", numero: "número",
  pagina: "página", paginas: "páginas", ultimo: "último", ultima: "última", unico: "único", unica: "única",
  medico: "médico", tecnica: "técnica", tecnico: "técnico", pratica: "prática", silencio: "silêncio",
  oracao: "oração", meditacao: "meditação", alimentacao: "alimentação", reuniao: "reunião", licao: "lição", licoes: "lições",
  atencao: "atenção", relacao: "relação", relacoes: "relações", conversacao: "conversação", educacao: "educação",
  manha: "manhã", amanha: "amanhã", cafe: "café", almoco: "almoço", sabado: "sábado",
  mes: "mês", tres: "três", portugues: "português", frances: "francês", alemao: "alemão", japones: "japonês",
  pq: "porque", vc: "você", tb: "também", tbm: "também", mto: "muito", mta: "muita", q: "que", qdo: "quando", hj: "hoje",
  /* owner, 2026-12-08, part 10: "o texto inserido deve evitar ficar errado, mesmo o usuario preenchendo de forma errada" */
  video: "vídeo", videos: "vídeos", conteudo: "conteúdo", saudavel: "saudável", saudaveis: "saudáveis", fisico: "físico",
  fisica: "física", fisicos: "físicos", terca: "terça", lingua: "língua", linguas: "línguas", orcamento: "orçamento",
  salario: "salário", poupanca: "poupança", crianca: "criança", criancas: "crianças", nutricao: "nutrição",
  refeicao: "refeição", refeicoes: "refeições", acao: "ação", acoes: "ações", organizacao: "organização",
  comunicacao: "comunicação", lideranca: "liderança", programacao: "programação", informacao: "informação",
  solucao: "solução", decisao: "decisão", visao: "visão", missao: "missão", pao: "pão", mae: "mãe", maes: "mães",
  irmao: "irmão", irmaos: "irmãos", irma: "irmã", irmas: "irmãs", cao: "cão", coracao: "coração", ferias: "férias",
  voluntario: "voluntário", diario: "diário", minimo: "mínimo", maximo: "máximo", periodo: "período",
  remedio: "remédio", remedios: "remédios", mecanico: "mecânico", onibus: "ônibus", sao: "são",   oracoes: "orações", meditacoes: "meditações", reunioes: "reuniões",   academico: "acadêmico", financas: "finanças",   caminhao: "caminhão", aviao: "avião", portao: "portão", cancao: "canção", emocao: "emoção",
  emocoes: "emoções", gratidao: "gratidão", paciencia: "paciência", ciencia: "ciência",
    consciencia: "consciência", independencia: "independência", inteligencia: "inteligência",   obrigacao: "obrigação", obrigacoes: "obrigações",   basico: "básico",
  basica: "básica", otimo: "ótimo", otima: "ótima", pessimo: "péssimo", pessima: "péssima", rapida: "rápida",
  agil: "ágil", util: "útil", uteis: "úteis", dificeis: "difíceis", faceis: "fáceis",
  possiveis: "possíveis", impossivel: "impossível", disponivel: "disponível", responsavel: "responsável",
  responsaveis: "responsáveis", incrivel: "incrível", horario: "horário", horarios: "horários", calendario: "calendário",
  musculacao: "musculação", natacao: "natação", };

const LOWER_WORDS = new Set(Object.keys(SLIPS));

function fixWord(w: string): string {
  const lower = w.toLowerCase();
  if (!LOWER_WORDS.has(lower)) return w;
  const fix = SLIPS[lower]!;
  if (w === lower) return fix;
  if (w === w.toUpperCase() && w.length > 1) return fix.toUpperCase();
  if (w[0] === w[0]!.toUpperCase()) return fix[0]!.toUpperCase() + fix.slice(1);
  return fix;
}

/** Tidies text typed by the person. `frase` ends with punctuation; `titulo` never ends with a period. */
export function tidy(input: string, kind: TextKind = "frase"): string {
  let s = (input ?? "").normalize("NFC").replace(/[​-‍﻿]/g, "");
  s = s.replace(/\s+/g, " ").trim();
  if (!s) return "";
  /* spacing around punctuation: none before, one after commas and ; ! ? (1,5 and 10.000, 7:30 and site.com stay) */
  s = s.replace(/\s+([,.;:!?…])/g, "$1");
  s = s.replace(/([!?]){3,}/g, "$1").replace(/\.{4,}/g, "…").replace(/,{2,}/g, ",");
  s = s.replace(/([;!?…])(?=[^\s"'”)\]!?.…])/g, "$1 ");
  s = s.replace(/,(?=[^\s\d"'”)\]])/g, ", ");
  s = s.replace(/\(\s+/g, "(").replace(/\s+\)/g, ")");
  /* words: unambiguous accent slips */
  s = s.replace(/[A-Za-zÀ-ÿ]+/g, fixWord);
  /* capitals: the first letter and the first letter after a sentence end */
  s = s.replace(/^(["'“(]*)([a-zà-ÿ])/, (_, q, c) => q + c.toUpperCase());
  s = s.replace(/([.!?…]\s+["'“(]*)([a-zà-ÿ])/g, (_, q, c) => q + c.toUpperCase());
  if (kind === "titulo") return s.replace(/[.;,:]+$/, "").trim();
  if (!/[.!?…"”)]$/.test(s)) s += ".";
  return s;
}

/** Tidies a field as the person leaves it, keeping the ending they chose: a final period, question or exclamation mark
    stays, and none is added (the server decides when a sentence needs one). */
export function tidyTyped(input: string): string {
  const v = (input ?? "").trim();
  if (!v) return "";
  return /[.!?…]$/.test(v) ? tidy(v, "frase") : tidy(v, "titulo");
}

/** Tidies each item of a list of short phrases (values, identities) and drops the empty ones. */
export function tidyList(items: readonly string[], kind: TextKind = "titulo"): string[] {
  return items.map((x) => tidy(x, kind)).filter(Boolean);
}

/** Lowercases the first letter, for a title placed in the middle of a sentence ("Correr 5 km" → "correr 5 km").
    Acronyms and proper nouns at the start (two capitals in a row) stay as they are. */
export function inSentence(title: string): string {
  if (/^[A-ZÀ-Ý]{2}/.test(title)) return title;
  return title.charAt(0).toLowerCase() + title.slice(1);
}

/** Joins a preposition to the article that follows it, as Portuguese requires ("de o almoço" → "do almoço"). */
export function contract(s: string): string {
  return s
    .replace(/\b([Dd])e (o|a|os|as)\b/g, (_, d, a) => `${d}${a}`)
    .replace(/\b([Ee])m (o|a|os|as)\b/g, (_, e, a) => `${e === "E" ? "N" : "n"}${a}`)
    .replace(/\b([Dd])e (um|uma|uns|umas)\b/g, "$1e $2")
    .replace(/\b([Dd])e (ele|ela|eles|elas)\b/g, (_, d, p) => `${d}${p}`);
}

const MOMENT_START = /^(ao|à|às|aos|depois|antes|no|na|nos|nas|quando|durante|logo|assim|de manhã|de tarde|de noite|toda|todo|pela|pelo|em|entre|após|apos)\b/i;

/** The moment of a micro-goal as a complete phrase. New ones are picked as whole phrases ("Depois do almoço");
    older ones were typed after a "depois de" label, so they get it back, with the article contracted. */
export function anchorPhrase(anchor: string | null | undefined): string | null {
  const a = tidy(anchor ?? "", "titulo");
  if (!a) return null;
  if (MOMENT_START.test(a)) return a;
  return contract("Depois de " + inSentence(a));
}

/** Moments to pick for a micro-goal, in the order of a day. */
export const MOMENTS = [
  "Ao acordar", "Depois do café da manhã", "Ao sair de casa", "Ao chegar ao trabalho", "Depois do almoço", "No fim do expediente",
  "Ao chegar em casa", "Depois do jantar", "Antes de deitar",
] as const;
