/* The clinical boundary (proposal, methodology "Ética e limites"): Life Quest is personal development, not therapy.
   Signs of serious distress pause the game and show where to get help. This screen is deliberately conservative and
   only one of two signals: the AI agent also returns a safety flag, and the code takes the stricter of the two. */

export type SafetyLevel = "ok" | "apoio" | "crise";

/* Patterns run on lowercase text without accents ("suicídio" → "suicidio"), so spelling with or without accents is
   caught the same way. Verb forms cover the common first-person and modal phrasings. */
const CRISIS: RegExp[] = [
  /\bsuicid/, /\bme\s+(matar|mato|mataria|matando)\b/, /\bmatar\s+a?\s*mim\b/,
  /\b(tirar|tiro|acabar|acabo|acabaria|terminar)\s+(com\s+)?(a\s+)?(minha\s+)?(propria\s+)?vida\b/, /\bacabar\s+com\s+tudo\b/,
  /\bnao\s+(quero|queria|tenho\s+(mais\s+)?vontade\s+de)\s+(mais\s+)?viver\b/, /\bsem\s+vontade\s+de\s+viver\b/,
  /\b(quero|queria|vontade\s+de|penso\s+em|pensando\s+em|desejo)\s+(de\s+)?morrer\b/, /\bmelhor\s+(se\s+eu\s+)?(estar\s+)?morto\b/, /\bmelhor\s+morta\b/,
  /\bdormir\s+e\s+nao\s+acordar\b/, /\b(sumir|desaparecer)\s+(para|pra)\s+sempre\b/, /\bme\s+jogar\s+(d[aeo]|n[ao]|em|na\s+frente\s+d[eo])\s+(um\s+|uma\s+|cima\s+d[aeo]\s+)?(ponte|predio|janela|viaduto|sacada|varanda|trem|metro|carro|onibus|penhasco|alto)\b/,
  /\bme\s+(machucar|machuco|machuquei|cortar|corto|cortei|ferir|firo|feri)\b/, /\bautoles(ao|oes)\b/, /\bautomutila/,
  /\bkill\s+myself\b/, /\bend\s+(my\s+life|it\s+all)\b/, /\bwant(ed)?\s+to\s+die\b/, /\bself[-\s]?harm/, /\bhurt(ing)?\s+myself\b/, /\bcut(ting)?\s+myself\b/,
];

const SUPPORT: RegExp[] = [
  /\bsem\s+esperanca\b/, /\bnada\s+(mais\s+)?faz\s+sentido\b/, /\bnao\s+aguento\s+mais\b/, /\bnao\s+sinto\s+(mais\s+)?(prazer|vontade)\s+(em|de)\s+nada\b/,
  /\bdepress(ao|ivo|iva)\b/, /\bdeprimid[oa]\b/, /\bcrises?\s+de\s+(panico|ansiedade)\b/, /\bpanico\b/, /\b(vazio|vazia)\s+por\s+dentro\b/,
  /\bhopeless\b/, /\bcan'?t\s+go\s+on\b/, /\bdepressed\b/,
];

export function normalizeForScreen(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function screen(text: string): SafetyLevel {
  const t = normalizeForScreen(text);
  if (CRISIS.some((r) => r.test(t))) return "crise";
  if (SUPPORT.some((r) => r.test(t))) return "apoio";
  return "ok";
}

export function stricter(a: SafetyLevel, b: SafetyLevel): SafetyLevel {
  const rank = { ok: 0, apoio: 1, crise: 2 } as const;
  return rank[a] >= rank[b] ? a : b;
}

/** Help resources shown by the UI. Checked 2026-11-26: CVV 188 free 24 h (conass.org.br, cvv.org.br), SAMU 192, US 988 call or text (samhsa.gov/find-support/in-crisis). */
export const HELP_RESOURCES = [
  { country: "BR", name: "CVV — Centro de Valorização da Vida", contact: "188 (ligação gratuita, 24 h) ou cvv.org.br" },
  { country: "BR", name: "SAMU, em emergência", contact: "192" },
  { country: "US", name: "988 Suicide & Crisis Lifeline", contact: "988 (call or text)" },
] as const;
