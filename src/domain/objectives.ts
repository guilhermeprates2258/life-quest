/* Objectives in 5 and 3 years (owner, 2026-12-08, part 13): what the person wants to have reached on the way to the
   Life Vision, each tied to one area of the wheel. The 1-year horizon is the goals themselves (with their ladder of
   month, week and today), so it is not stored here. Pure rules: no I/O here. */
import { isMicroKey } from "./taxonomy";
import { tidy } from "./text";

export const HORIZONS = [5, 3] as const;
export type Horizon = (typeof HORIZONS)[number];
export const OBJECTIVE_LIMITS = { titleMin: 3, titleMax: 80, howMax: 80, perHorizon: 12 } as const;

export interface ObjectiveDraft {
  horizon: Horizon;
  microKey: string;
  title: string;
  /** how the person will know it was reached; optional */
  how: string | null;
}

type Check<T = object> = ({ ok: true } & T) | { ok: false; field: string; message: string };
const clean = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();

export const isHorizon = (h: unknown): h is Horizon => h === 5 || h === 3;

/** Checks an objective typed by the person; the title and the "how" are tidied the same way as everywhere else. */
export function validateObjective(input: unknown): Check<{ objective: ObjectiveDraft }> {
  const d = (input ?? {}) as Record<string, unknown>;
  const horizon = typeof d.horizon === "string" ? Number(d.horizon) : d.horizon;
  if (!isHorizon(horizon)) return { ok: false, field: "horizon", message: "Escolha o horizonte: 5 ou 3 anos." };
  const title = tidy(clean(d.title), "titulo");
  if (title.length < OBJECTIVE_LIMITS.titleMin || title.length > OBJECTIVE_LIMITS.titleMax) return { ok: false, field: "title", message: "Escreva o objetivo (de 3 a 80 caracteres)." };
  const microKey = clean(d.microKey);
  if (!isMicroKey(microKey)) return { ok: false, field: "microKey", message: "Escolha a área da roda deste objetivo." };
  const rawHow = clean(d.how);
  const how = rawHow ? tidy(rawHow, "frase") : null;
  if (how && how.length > OBJECTIVE_LIMITS.howMax) return { ok: false, field: "how", message: "Diga em poucas palavras como vai saber que chegou (até 80 caracteres)." };
  return { ok: true, objective: { horizon, microKey, title, how } };
}
