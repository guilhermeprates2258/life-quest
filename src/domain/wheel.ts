/* Balance Wheel analytics: validation, axis averages, priorities and the reading patterns of the methodology.
   Everything here is a pure function of the scores (0..10 per micro, in MICROS order). */
import { AXIS_KEYS, MICROS, MICRO_COUNT, type AxisKey } from "./taxonomy";

export type Scores = readonly number[];

export const MAX_IMPORTANCE_MARKS = 6;
export const MAX_FOCUS = 3;
export const MAX_GUARD = 3;

export function isCompleteWheel(scores: readonly (number | null | undefined)[]): scores is Scores {
  return scores.length === MICRO_COUNT && scores.every((s) => Number.isInteger(s) && (s as number) >= 0 && (s as number) <= 10);
}

/** Converts a pointer on the wheel to (slice, level). Geometry from the spec: inner radius r0, outer R, ten rings,
    24 slices of 15°, starting at the top and growing clockwise. Returns null outside the wheel. */
export function wheelHit(dx: number, dy: number, r0: number, R: number): { slice: number; level: number } | null {
  const r = Math.hypot(dx, dy);
  if (r < r0 || r > R) return null;
  const level = Math.min(10, Math.max(1, Math.ceil((r - r0) / ((R - r0) / 10))));
  const slice = Math.floor(((Math.atan2(dy, dx) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI)) / ((2 * Math.PI) / MICRO_COUNT));
  return { slice: Math.min(MICRO_COUNT - 1, slice), level };
}

export function axisAverages(scores: Scores): Record<AxisKey, number> {
  const out = {} as Record<AxisKey, number>;
  for (const axis of AXIS_KEYS) {
    const v = MICROS.filter((m) => m.axis === axis).map((m) => scores[m.index] ?? 0);
    out[axis] = v.reduce((a, b) => a + b, 0) / v.length;
  }
  return out;
}

/** Strongest and weakest micros; ties keep wheel order so the result is deterministic. */
export function extremes(scores: Scores, n = 3): { strongest: number[]; weakest: number[] } {
  const idx = MICROS.map((m) => m.index);
  const strongest = [...idx].sort((a, b) => (scores[b] ?? 0) - (scores[a] ?? 0) || a - b).slice(0, n);
  const weakest = [...idx].sort((a, b) => (scores[a] ?? 0) - (scores[b] ?? 0) || a - b).slice(0, n);
  return { strongest, weakest };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Priority of a micro, from the gap in the wheel and not from opinion (spec §6): (10 − score) × 8 + 20 if guard. */
export function priority(score: number, isGuard: boolean): number {
  return clamp((10 - score) * 8 + (isGuard ? 20 : 0), 0, 100);
}

/** Candidates for focus (methodology, importance pass): only micros the person marked as important, ranked by low
    satisfaction. Dissatisfaction in something unimportant never becomes a goal. If nothing was marked, every micro
    counts as important so the person still gets a ranking. */
export function focusCandidates(scores: Scores, importantKeys: readonly string[]): string[] {
  const marked = new Set(importantKeys);
  const pool = marked.size ? MICROS.filter((m) => marked.has(m.key)) : [...MICROS];
  return pool.sort((a, b) => (scores[a.index] ?? 0) - (scores[b.index] ?? 0) || a.index - b.index).map((m) => m.key);
}

/** The anchor of Discovery question 1: the lowest and the highest important micro, with their scores. */
export function gapAnchor(scores: Scores, importantKeys: readonly string[] = []): { low: { key: string; label: string; score: number }; high: { key: string; label: string; score: number } } {
  const marked = new Set(importantKeys);
  const byScore = (pool: readonly (typeof MICROS)[number][]) => [...pool].sort((a, b) => (scores[a.index] ?? 0) - (scores[b.index] ?? 0) || a.index - b.index);
  const important = marked.size ? byScore(MICROS.filter((m) => marked.has(m.key))) : [];
  const all = byScore(MICROS);
  /* the low end comes from what matters to the person; the high end is the strongest area anywhere that is higher */
  const lo = important[0] ?? all[0]!;
  const hi = [...all].reverse().find((m) => (scores[m.index] ?? 0) > (scores[lo.index] ?? 0)) ?? all[all.length - 1]!;
  const pack = (m: (typeof MICROS)[number]) => ({ key: m.key, label: m.display, score: scores[m.index] ?? 0 });
  return { low: pack(lo), high: pack(hi) };
}

/* ------------------------------------------------------------ combination patterns (C1–C14)
   Methodology tab 2: high = axis average ≥ 7, low = ≤ 4; only axes the person marked as important count.
   Each pattern is a hypothesis with a first question, never a label. */
export interface Pattern {
  id: string;
  hypothesis: string;
  question: string;
  mechanisms: string[];
  care?: string;
}

const P: Record<string, Pattern> = {
  C1: { id: "C1", hypothesis: "Fase difícil ou sofrimento; capacidade reduzida", question: "Parece um período pesado. Como você tem dormido e se sentido nas últimas semanas?", mechanisms: ["M19", "M20", "M14"], care: "Verificar sinais clínicos antes de qualquer plano" },
  C2: { id: "C2", hypothesis: "Vida boa, ou nota otimista; risco de estagnar sem direção", question: "O que faria uma dessas áreas virar 10?", mechanisms: ["M16", "M11"], care: "Não inventar problema onde não há" },
  C3: { id: "C3", hypothesis: "Trabalho consumindo o resto", question: "Quanto do seu tempo e energia o trabalho leva hoje?", mechanisms: ["M13", "M19"], care: "Respeitar fases de esforço escolhidas, com prazo" },
  C4: { id: "C4", hypothesis: "Transição ou estagnação de carreira", question: "O que mais pesa: direção, oportunidade ou dinheiro?", mechanisms: ["M12", "M11", "M15"] },
  C5: { id: "C5", hypothesis: "Ciclo trabalho-bem-estar", question: "Isso começou com o trabalho ou com a saúde?", mechanisms: ["M20", "M04", "M18"], care: "Rota clínica se houver sinais" },
  C6: { id: "C6", hypothesis: "Isolamento funcional: tudo anda, mas sozinho", question: "Com quem você divide as coisas boas e ruins hoje?", mechanisms: ["M01", "M17", "M10"], care: "Solidão persistente → indicar ajuda" },
  C7: { id: "C7", hypothesis: "O corpo virou gargalo", question: "Qual parte da saúde mais limita o resto: sono, energia ou movimento?", mechanisms: ["M19", "M05", "M06", "M03"], care: "Sintomas físicos → médico" },
  C8: { id: "C8", hypothesis: "Execução sem sentido: entrega, mas não cresce", question: "O que você faz que te faz perder a noção do tempo?", mechanisms: ["M16", "M15"] },
  C9: { id: "C9", hypothesis: "Aprende muito, converte pouco", question: "Que parte do que você aprendeu alguém pagaria para usar?", mechanisms: ["M11", "M12"] },
  C10: { id: "C10", hypothesis: "Cuida de todos, menos de si", question: "Quem cuida de você enquanto você cuida dos outros?", mechanisms: ["M04"], care: "Não culpar; carga real é limite real" },
  C11: { id: "C11", hypothesis: "Sono como raiz da queda", question: "Quantas horas você dormiu em média nesta semana?", mechanisms: ["M19"] },
  C12: { id: "C12", hypothesis: "Escassez ocupando a cabeça", question: "O dinheiro tem tirado seu foco de outras coisas?", mechanisms: ["M18"], care: "Sem julgamento; o app não dá conselho financeiro específico" },
  C13: { id: "C13", hypothesis: "Uma área financiando outra", question: "Esse desequilíbrio é uma escolha temporária ou foi acontecendo?", mechanisms: [], care: "Escolha consciente é legítima" },
  C14: { id: "C14", hypothesis: "Sem dor nem direção clara", question: "Se pudesse mudar uma área em 1 ano, qual seria?", mechanisms: ["M02", "M21"] },
};

const REST_KEY = "saude_mental:repouso";
const FLOW_KEY = "financas:fluxo_mensal";
const RESERVE_KEY = "financas:reservas_e_patrimonio";

/** Reads the wheel's combination patterns. Several can apply; they are returned most specific first. */
export function readPatterns(scores: Scores, importantKeys: readonly string[] = []): Pattern[] {
  const avg = axisAverages(scores);
  const marked = new Set(importantKeys);
  const importantAxes = new Set<AxisKey>(marked.size ? MICROS.filter((m) => marked.has(m.key)).map((m) => m.axis) : AXIS_KEYS);
  const counted = AXIS_KEYS.filter((a) => importantAxes.has(a));
  const hi = (a: AxisKey) => importantAxes.has(a) && avg[a] >= 7;
  const lo = (a: AxisKey) => importantAxes.has(a) && avg[a] <= 4;
  const mid = (a: AxisKey) => avg[a] > 4 && avg[a] < 7;
  const at = (k: string) => scores[MICROS.find((m) => m.key === k)!.index] ?? 0;
  const out: Pattern[] = [];
  const add = (id: string) => out.push(P[id]!);

  if (counted.length && counted.every(lo)) add("C1");
  if (counted.length && counted.every(hi)) add("C2");
  if (hi("PROFISSIONAL") && lo("SAUDE") && lo("RELACOES")) add("C3");
  if (lo("PROFISSIONAL") && lo("SAUDE")) add("C5");
  else if (lo("PROFISSIONAL") && (["SAUDE", "RELACOES", "PESSOAL"] as AxisKey[]).every((a) => !lo(a))) add("C4");
  if (lo("RELACOES") && (["SAUDE", "PESSOAL", "PROFISSIONAL"] as AxisKey[]).every((a) => hi(a) || !importantAxes.has(a))) add("C6");
  if (lo("SAUDE") && (["RELACOES", "PESSOAL", "PROFISSIONAL"] as AxisKey[]).every((a) => hi(a) || !importantAxes.has(a))) add("C7");
  if (lo("PESSOAL") && hi("PROFISSIONAL")) add("C8");
  if (hi("PESSOAL") && lo("PROFISSIONAL")) add("C9");
  if (hi("RELACOES") && lo("SAUDE")) add("C10");
  if (at(REST_KEY) <= 3 && !out.some((p) => p.id === "C1")) add("C11");
  if (Math.min(at(FLOW_KEY), at(RESERVE_KEY)) <= 3) add("C12");
  const vals = counted.map((a) => avg[a]);
  if (vals.length >= 2 && Math.max(...vals) - Math.min(...vals) >= 5) add("C13");
  if (counted.length && counted.every(mid) && !out.length) add("C14");
  return out;
}

/* Trajectory between two wheels (methodology): see-saw, general drop, plateau, rise in focus. */
export type Trajectory = "gangorra" | "queda_geral" | "plato" | "subida_no_foco" | "misto";

export function trajectory(prev: Scores, next: Scores, focusAxes: readonly AxisKey[] = []): Trajectory {
  const a = axisAverages(prev), b = axisAverages(next);
  const d = AXIS_KEYS.map((k) => b[k] - a[k]);
  const drops = d.filter((x) => x <= -2).length;
  if (d.filter((x) => x <= -1).length >= 3) return "queda_geral";
  if (d.some((x) => x >= 1) && drops >= 1) return "gangorra";
  if (d.every((x) => Math.abs(x) < 0.5)) return "plato";
  if (focusAxes.length && focusAxes.every((k) => b[k] - a[k] >= 0.5) && d.every((x) => x > -0.5)) return "subida_no_foco";
  return "misto";
}
