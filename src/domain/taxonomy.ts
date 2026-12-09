/* The Balance Wheel taxonomy: 4 axes, 11 dimensions, 24 micro-areas.
   Order is clockwise from the top and must be preserved when drawing the wheel (spec §2). */

export const AXES = {
  SAUDE: { label: "Saúde", full: "Saúde", sub: "Corpo, mente e espírito", color: "#7FA98C" },
  RELACOES: { label: "Relações", full: "Relações", sub: "Laços, afetos e pertencimento", color: "#C0705E" },
  PESSOAL: { label: "Desenv. Pessoal", full: "Desenvolvimento pessoal", sub: "Descobertas, prazeres e plenitude", color: "#8E86C4" },
  PROFISSIONAL: { label: "Desenv. Profissional", full: "Desenvolvimento profissional", sub: "Sustento, evoluções e conquistas", color: "#C9A455" },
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
  /** what the area means, in everyday words (beta test 2026-12-07: "a roda tem termos que não estão claros") */
  hint: string;
  /** short name written around the wheel (owner, 2026-12-08, part 7); the full name shows when the slice is touched */
  ring: string;
}

const HINT: Record<string, string> = {
  "espiritualidade:individual": "fé, silêncio, oração ou meditação: o que te conecta a algo maior",
  "espiritualidade:comunitaria": "viver a fé ou os valores junto de outras pessoas",
  "esfera_intima:familiar": "pais, filhos, irmãos: a convivência em casa e na família",
  "esfera_intima:conjugal_amorosa": "namoro ou casamento: cuidado, tempo e intimidade a dois",
  "esfera_intima:amizades": "amigos próximos: estar presente e poder contar",
  "esfera_coletiva:vida_social_conexao": "encontrar pessoas, sair, conversar, não ficar isolado",
  "esfera_coletiva:comunidade_pertencimento": "fazer parte de um grupo: bairro, igreja, time, turma",
  "esfera_coletiva:sociedade_contribuicao": "ajudar além de você: voluntariado, causas, deixar algo melhor",
  "plenitude:bem_estar_e_autoestima": "como você se sente consigo mesmo no dia a dia",
  "plenitude:proposito_sentido_e_coerencia": "saber por que faz o que faz, e viver de acordo com isso",
  "prazer:diversao": "rir, relaxar, fazer o que é bom sem precisar de motivo",
  "prazer:hobbies": "um passatempo seu: música, jogo, esporte, arte",
  "expansao:novos_interesses": "aprender algo novo só porque te interessa",
  "expansao:novas_experiencias": "lugares, pessoas e situações novas",
  "financas:fluxo_mensal": "o dinheiro do mês: o que entra, o que sai, contas em dia",
  "financas:reservas_e_patrimonio": "guardar dinheiro, reserva de emergência, investir, bens",
  "capacitacao:tecnica": "o que você sabe fazer no trabalho: cursos, ferramentas, idioma",
  "capacitacao:comportamental": "como você trabalha com pessoas: comunicação, liderança, organização",
  "desempenho:energia_e_motivacao": "a disposição para trabalhar e a vontade de fazer bem feito",
  "desempenho:entregas": "cumprir o que promete no trabalho, no prazo e com qualidade",
  "saude_mental:repouso": "dormir bem e descansar de verdade",
  "saude_mental:pausa_e_reflexao": "parar, respirar e pensar na própria vida sem pressa",
  "saude_fisica:exercicios": "mexer o corpo: caminhar, treinar, praticar esporte",
  "saude_fisica:nutricao": "comer bem: comida de verdade, horários, água",
};

const DISPLAY: Record<string, string> = {
  "espiritualidade:individual": "Espiritualidade individual",
  "espiritualidade:comunitaria": "Espiritualidade comunitária",
  "esfera_intima:familiar": "Família",
  "esfera_intima:conjugal_amorosa": "Vida amorosa",
  "capacitacao:tecnica": "Capacitação técnica",
  "capacitacao:comportamental": "Capacitação comportamental",
};

const RING: Record<string, string> = {
  "espiritualidade:individual": "Espirit. ind.",
  "espiritualidade:comunitaria": "Espirit. com.",
  "esfera_intima:familiar": "Família",
  "esfera_intima:conjugal_amorosa": "Vida amorosa",
  "esfera_intima:amizades": "Amizades",
  "esfera_coletiva:vida_social_conexao": "Vida social",
  "esfera_coletiva:comunidade_pertencimento": "Comunidade",
  "esfera_coletiva:sociedade_contribuicao": "Sociedade",
  "plenitude:bem_estar_e_autoestima": "Autoestima",
  "plenitude:proposito_sentido_e_coerencia": "Propósito",
  "prazer:diversao": "Diversão",
  "prazer:hobbies": "Hobbies",
  "expansao:novos_interesses": "Interesses",
  "expansao:novas_experiencias": "Experiências",
  "financas:fluxo_mensal": "Fluxo mensal",
  "financas:reservas_e_patrimonio": "Patrimônio",
  "capacitacao:tecnica": "Cap. técnica",
  "capacitacao:comportamental": "Cap. comport.",
  "desempenho:energia_e_motivacao": "Energia",
  "desempenho:entregas": "Entregas",
  "saude_mental:repouso": "Repouso",
  "saude_mental:pausa_e_reflexao": "Pausa",
  "saude_fisica:exercicios": "Exercícios",
  "saude_fisica:nutricao": "Nutrição",
};

export const MICROS: readonly Micro[] = DIMENSIONS.flatMap((d) => d.micros.map((m) => ({ m, d }))).map(({ m, d }, index) => ({
  key: `${d.key}:${slug(m)}`,
  label: m,
  display: DISPLAY[`${d.key}:${slug(m)}`] ?? m,
  dimension: d.key,
  dimensionLabel: d.label,
  axis: d.axis,
  index,
  hint: HINT[`${d.key}:${slug(m)}`] ?? "",
  ring: RING[`${d.key}:${slug(m)}`] ?? m,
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
