/* No insight without evidence (R2.5): every signal the AI extracts must carry a literal quote of what the person said,
   at most 15 words, or the code discards it before anything is stored. */

export const MAX_QUOTE_WORDS = 15;

/** Lowercase, unify quotes and dashes, collapse whitespace. Accents are kept: a quote must be the person's words. */
export function normalizeText(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[“”«»„]/g, '"')
    .replace(/[‘’`´]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function trimQuote(q: string): string {
  return q.replace(/^[\s"'“”‘’«».,;:!?()…-]+|[\s"'“”‘’«».,;:!?()…-]+$/g, "");
}

export function wordCount(s: string): number {
  const t = s.trim();
  return t ? t.split(/\s+/).length : 0;
}

export type QuoteCheck = { ok: true; quote: string } | { ok: false; reason: "vazia" | "longa" | "nao_literal" };

/** The quote must appear, word for word, in at least one of the person's own messages. */
export function checkQuote(quote: string, personMessages: readonly string[]): QuoteCheck {
  const q = trimQuote(quote ?? "");
  if (q.length < 3) return { ok: false, reason: "vazia" };
  if (wordCount(q) > MAX_QUOTE_WORDS) return { ok: false, reason: "longa" };
  const nq = normalizeText(q);
  const found = personMessages.some((m) => normalizeText(m).includes(nq));
  return found ? { ok: true, quote: q } : { ok: false, reason: "nao_literal" };
}

/** Keeps only the signals whose evidence passes; returns the discarded ones for logging. */
export function filterByEvidence<T extends { evidence: string }>(signals: readonly T[], personMessages: readonly string[]): { kept: T[]; discarded: { signal: T; reason: string }[] } {
  const kept: T[] = [];
  const discarded: { signal: T; reason: string }[] = [];
  for (const s of signals) {
    const c = checkQuote(s.evidence, personMessages);
    if (c.ok) kept.push({ ...s, evidence: c.quote });
    else discarded.push({ signal: s, reason: c.reason });
  }
  return { kept, discarded };
}
