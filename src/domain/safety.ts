/* The clinical boundary (proposal, methodology "Ética e limites"): Life Quest is personal development, not therapy.
   Signs of serious distress pause the game and show where to get help. This screen is deliberately conservative and
   only one of two signals: the AI agent also returns a safety flag, and the code takes the stricter of the two. */

export type SafetyLevel = "ok" | "apoio" | "crise";

const CRISIS: RegExp[] = [
  /\bme\s+matar\b/, /\bmatar\s+a?\s*mim\b/, /\bsuicid/, /\btirar\s+(a\s+)?(minha\s+)?(pr[oó]pria\s+)?vida\b/, /\bn[aã]o\s+quero\s+(mais\s+)?viver\b/,
  /\bquero\s+morrer\b/, /\bme\s+machucar\b/, /\bautoles[aã]o\b/, /\bautomutila/, /\bme\s+cortar\b/, /\bsumir\s+para\s+sempre\b/,
  /\bkill\s+myself\b/, /\bend\s+my\s+life\b/, /\bwant\s+to\s+die\b/, /\bself[-\s]?harm/, /\bhurt\s+myself\b/,
];

const SUPPORT: RegExp[] = [
  /\bsem\s+esperan[çc]a\b/, /\bnada\s+(mais\s+)?faz\s+sentido\b/, /\bn[aã]o\s+aguento\s+mais\b/, /\bn[aã]o\s+sinto\s+(mais\s+)?(prazer|vontade)\s+(em|de)\s+nada\b/,
  /\bdepress(ão|ao|ivo|iva)\b/, /\bcrises?\s+de\s+(p[aâ]nico|ansiedade)\b/, /\bhopeless\b/, /\bcan'?t\s+go\s+on\b/,
];

export function screen(text: string): SafetyLevel {
  const t = text.normalize("NFC").toLowerCase();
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
