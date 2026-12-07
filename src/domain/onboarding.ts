/* The onboarding flow and "resume where I stopped" (R1.2). The next step is derived from what is saved, never from
   a client-side flag, so a person can close the app at any point and come back to the exact step. */
import { MICRO_COUNT } from "./taxonomy";
import { MAX_IMPORTANCE_MARKS } from "./wheel";
import type { Readiness } from "./motivation";

export const ONBOARDING_STEPS = [
  { key: "acordo", label: "Acordo", minutes: 0.3 },
  { key: "perfil", label: "Você", minutes: 0.5 },
  { key: "visao", label: "Visão", minutes: 6 },
  { key: "heroi", label: "Herói", minutes: 1.5 },
  { key: "roda", label: "Roda", minutes: 2 },
  { key: "importancia", label: "Importância", minutes: 0.7 },
  { key: "prontidao", label: "Momento", minutes: 0.25 },
  { key: "descoberta", label: "Perguntas", minutes: 5 },
] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number]["key"] | "concluido";

export interface OnboardingSnapshot {
  agreedAt: Date | string | null;
  displayName: string | null;
  birthYear: number | null;
  hero: { model: string; name: string } | null;
  /** the 5-year Life Vision exists (the first thing built after the profile) */
  hasVision?: boolean;
  scores: readonly (number | null)[] | null;
  importance: readonly string[] | null;
  readiness: Readiness | null;
  discoveryDone: boolean;
}

export function nextStep(s: OnboardingSnapshot): OnboardingStep {
  if (!s.agreedAt) return "acordo";
  if (!s.displayName || !s.birthYear) return "perfil";
  /* first access is short: the Life Vision and the hero, then the world. The wheel and the questions come when the
     person chooses to build the plan (a vision written before this change counts as done: hasVision undefined). */
  if (s.hasVision === false) return "visao";
  if (!s.hero) return "heroi";
  if (!s.scores || s.scores.length !== MICRO_COUNT || s.scores.some((v) => v === null)) return "roda";
  if (!s.importance) return "importancia";
  if (!s.readiness) return "prontidao";
  if (!s.discoveryDone) return "descoberta";
  return "concluido";
}

/** Profile rules: a display name of 2–40 visible characters; age 13–100 (the methodology addresses adults and teens
    with parental awareness; younger children are out of scope). */
export function validateProfile(name: string, birthYear: number, now = new Date()): { ok: true } | { ok: false; field: "name" | "birthYear"; message: string } {
  const n = name.replace(/\s+/g, " ").trim();
  if (n.length < 2 || n.length > 40) return { ok: false, field: "name", message: "Use de 2 a 40 caracteres." };
  const age = now.getUTCFullYear() - birthYear;
  if (!Number.isInteger(birthYear) || age < 13 || age > 100) return { ok: false, field: "birthYear", message: "O Life Quest é para quem tem de 13 a 100 anos." };
  return { ok: true };
}

export function validateImportance(keys: readonly string[], known: (k: string) => boolean): boolean {
  return keys.length <= MAX_IMPORTANCE_MARKS && new Set(keys).size === keys.length && keys.every(known);
}

/** The first part of the onboarding (vision and hero) is done: the world can open. */
export function firstPartDone(s: OnboardingSnapshot): boolean {
  const n = nextStep(s);
  return n !== "acordo" && n !== "perfil" && n !== "visao" && n !== "heroi";
}
