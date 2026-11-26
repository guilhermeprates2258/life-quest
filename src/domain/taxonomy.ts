/* The Balance Wheel taxonomy: 4 axes, 11 dimensions, 24 micro-areas.
   Order is clockwise from the top and must be preserved when drawing the wheel (spec §2). */

export const AXES = {
  SAUDE: { label: "Saúde", sub: "Corpo, mente e espírito", color: "#7FA98C" },
  RELACOES: { label: "Relações", sub: "Laços, afetos e pertencimento", color: "#C0705E" },
  PESSOAL: { label: "Desenv. Pessoal", sub: "Descobertas, prazeres e plenitude", color: "#8E86C4" },
  PROFISSIONAL: { label: "Desenv. Profissional", sub: "Sustento, evoluções e conquistas", color: "#C9A455" },
} as const;

export type AxisKey = keyof typeof AXES;
export const AXIS_KEYS = Object.keys(AXES) as AxisKey[];

export const DIMENSIONS = [
  { key: "espiritualidade", axis: "SAUDE", label: "Espiritualidade", micros: ["Individual", "Comunitária"] },
  { key: "esfera_intima", axis: "RELACOES", label: "Esfera íntima", micros: ["Familiar", "Conjugal / amorosa", "Amizades"] },
  { key: "esfera_coletiva", axis: "RELACOES", label: "Esfera coletiva", micros: ["Vida social (conexão)", "Comunidade (pertencimento)", "Sociedade (contribuição)"] },
  { key: "plenitude", axis: "PESSOAL", label: "Plenitude", micros: ["Bem-estar e autoestima", "Propósito, sentido e coerência"] },
  { key: "prazer", axis: "PESSOAL", label: "Prazer", micros: ["Diversão", "Hobbies"] },
  { key: "expansao", axis: "PESSOAL", label: "Expansão", micros: ["Novos interesses", "Novas experiências"] },
  { key: "financas", axis: "PROFISSIONAL", label: "Finanças", micros: ["Fluxo mensal", "Reservas e patrimônio"] },
  { key: "capacitacao", axis: "PROFISSIONAL", label: "Capacitação", micros: ["Técnica", "Comportamental"] },
  { key: "desempenho", axis: "PROFISSIONAL", label: "Desempenho", micros: ["Energia e motivação", "Entregas"] },
  { key: "saude_mental", axis: "SAUDE", label: "Saúde mental", micros: ["Repouso", "Pausa e reflexão"] },
  { key: "saude_fisica", axis: "SAUDE", label: "Saúde física", micros: ["Exercícios", "Nutrição"] },
] as const satisfies ReadonlyArray<{ key: string; axis: AxisKey; label: string; micros: readonly string[] }>;

export type DimensionKey = (typeof DIMENSIONS)[number]["key"];

/** Remove accents, lowercase, replace every run of non-alphanumerics with "_" and trim underscores. */
export function slug(label: string): string {
  return label
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export interface Micro {
  /** `${dimension}:${slug(label)}` — stable key stored in the database */
  key: string;
  label: string;
  /** label that makes sense on its own, outside the wheel ("Individual" → "Espiritualidade individual") */
  display: string;
  dimension: DimensionKey;
  dimensionLabel: string;
  axis: AxisKey;
  /** position on the wheel, 0..23, clockwise from the top */
  index: number;
}

const DISPLAY: Record<string, string> = {
  "espiritualidade:individual": "Espiritualidade individual",
  "espiritualidade:comunitaria": "Espiritualidade comunitária",
  "esfera_intima:familiar": "Família",
  "esfera_intima:conjugal_amorosa": "Vida amorosa",
  "capacitacao:tecnica": "Capacitação técnica",
  "capacitacao:comportamental": "Capacitação comportamental",
};

export const MICROS: readonly Micro[] = DIMENSIONS.flatMap((d) => d.micros.map((m) => ({ m, d }))).map(({ m, d }, index) => ({
  key: `${d.key}:${slug(m)}`,
  label: m,
  display: DISPLAY[`${d.key}:${slug(m)}`] ?? m,
  dimension: d.key,
  dimensionLabel: d.label,
  axis: d.axis,
  index,
}));

export const MICRO_COUNT = MICROS.length;
const BY_KEY = new Map(MICROS.map((m) => [m.key, m]));

export function microByKey(key: string): Micro | undefined {
  return BY_KEY.get(key);
}

export function isMicroKey(key: string): boolean {
  return BY_KEY.has(key);
}

export function microsOfAxis(axis: AxisKey): Micro[] {
  return MICROS.filter((m) => m.axis === axis);
}
