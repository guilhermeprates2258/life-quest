/* XP, levels, worlds and stagnation (spec §6), adjusted to the behavioral methodology:
   - the daily streak multiplier is replaced by weekly consistency (no punitive streaks; Silverman & Barasch 2023);
   - the first check-in after a pause earns a comeback bonus (best of 54 programs in Milkman et al. 2021);
   - one "camp" day per week does not count as a miss.
   The numbers are design hypotheses, centralised here so they can be calibrated with real use. */
import { priority } from "./wheel";

export type Difficulty = "leve" | "moderada" | "exigente";
export const XP_BASE: Record<Difficulty, number> = { leve: 10, moderada: 25, exigente: 50 };
export const XP_MILESTONE = 150;
export const DAILY_XP_CAP = 180;
export const DECAY_AFTER = 3; // from the 4th completion of the day
export const DECAY_FACTOR = 0.5;
export const CONSISTENCY_BONUS_MAX = 0.2; // 1.0 .. 1.2, same range as the old streak multiplier
export const COMEBACK_BONUS_XP = 20;
export const COMEBACK_AFTER_DAYS = 2; // days without any check-in (camp day excluded)

export interface XpInput {
  difficulty: Difficulty;
  /** the person's score for the activity's micro on the latest wheel */
  wheelScore: number;
  isGuard: boolean;
  /** share of last week's planned sessions that were done, 0..1 */
  weeklyConsistency: number;
  /** completions already recorded today, before this one */
  doneBeforeToday: number;
  /** XP already earned today, before this one */
  earnedToday: number;
  /** activities without a goal never earn XP (anti-farming, R5.3) */
  goalLinked: boolean;
}

export interface XpResult {
  xp: number;
  base: number;
  alignment: number;
  consistency: number;
  decay: number;
  capped: boolean;
  reason?: "sem_meta" | "teto_diario";
}

export function xpFor(i: XpInput): XpResult {
  const base = XP_BASE[i.difficulty];
  const alignment = 0.8 + (priority(i.wheelScore, i.isGuard) / 100) * 0.7;
  const consistency = 1 + Math.min(1, Math.max(0, i.weeklyConsistency)) * CONSISTENCY_BONUS_MAX;
  const decay = i.doneBeforeToday >= DECAY_AFTER ? DECAY_FACTOR : 1;
  if (!i.goalLinked) return { xp: 0, base, alignment, consistency, decay, capped: false, reason: "sem_meta" };
  const raw = Math.round(base * alignment * consistency * decay);
  const room = Math.max(0, DAILY_XP_CAP - i.earnedToday);
  const xp = Math.min(raw, room);
  return { xp, base, alignment, consistency, decay, capped: xp < raw, ...(xp < raw ? { reason: "teto_diario" as const } : {}) };
}

/** Days between two calendar dates (YYYY-MM-DD), ignoring time zones. */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000);
}

/** Comeback bonus: the first check-in after a pause of ≥ COMEBACK_AFTER_DAYS missed days. One camp day per calendar
    week of the gap is forgiven, so taking the weekly pause is never treated as a lapse. */
export function comebackBonus(lastCheckIn: string | null, today: string): number {
  if (!lastCheckIn) return 0;
  const gap = daysBetween(lastCheckIn, today) - 1; // days with no check-in
  if (gap <= 0) return 0;
  const forgiven = Math.ceil(gap / 7);
  return gap - forgiven >= COMEBACK_AFTER_DAYS ? COMEBACK_BONUS_XP : 0;
}

/** Weekly consistency: done ÷ planned sessions, where one planned session per week may be skipped as a camp day. */
export function weeklyConsistency(planned: number, done: number): number {
  if (planned <= 0) return 0;
  const target = Math.max(1, planned - 1);
  return Math.min(1, done / target);
}

/* ------------------------------------------------------------ levels: cumulative threshold round(80 × n^1.6) */
export const MAX_LEVEL = 80;

export function xpToReach(level: number): number {
  return level <= 1 ? 0 : Math.round(80 * Math.pow(level, 1.6));
}

export function levelFor(totalXp: number): number {
  let n = 1;
  while (n < MAX_LEVEL && totalXp >= xpToReach(n + 1)) n++;
  return n;
}

export function levelProgress(totalXp: number): { level: number; into: number; span: number } {
  const level = levelFor(totalXp);
  const lo = xpToReach(level), hi = xpToReach(level + 1);
  return { level, into: totalXp - lo, span: Math.max(1, hi - lo) };
}

/* ------------------------------------------------------------ worlds: double gate, level AND real milestones */
export interface World {
  name: string;
  minLevel: number;
  minMilestones: number;
  xpPerNode: number;
}

export const NODES_PER_WORLD = 8;
export const WORLDS: readonly World[] = [
  { name: "Cidade Zumbi", minLevel: 1, minMilestones: 0, xpPerNode: 120 },
  { name: "As Ruínas", minLevel: 4, minMilestones: 1, xpPerNode: 200 },
  { name: "Mundo 3", minLevel: 7, minMilestones: 3, xpPerNode: 320 },
  { name: "Mundo 4", minLevel: 10, minMilestones: 5, xpPerNode: 450 },
  { name: "Mundo 5", minLevel: 14, minMilestones: 8, xpPerNode: 600 },
];

export interface Position {
  level: number;
  world: number;
  /** 1..8 nodes reached in the current world */
  node: number;
  blocked: null | { nextWorld: number; needLevel: number | null; needMilestones: number | null };
  complete: boolean;
}

/** Only XP never opens a world: at the end of a trail the hero waits until both level and real milestones are met. */
export function position(totalXp: number, milestones: number): Position {
  const level = levelFor(totalXp);
  let rem = totalXp;
  for (let w = 0; w < WORLDS.length; w++) {
    const W = WORLDS[w]!, trail = W.xpPerNode * NODES_PER_WORLD;
    if (rem < trail) return { level, world: w, node: Math.min(NODES_PER_WORLD, 1 + Math.floor(rem / W.xpPerNode)), blocked: null, complete: false };
    rem -= trail;
    if (w === WORLDS.length - 1) return { level, world: w, node: NODES_PER_WORLD, blocked: null, complete: true };
    const N = WORLDS[w + 1]!;
    const needLevel = level < N.minLevel ? N.minLevel : null;
    const needMilestones = milestones < N.minMilestones ? N.minMilestones : null;
    if (needLevel !== null || needMilestones !== null) return { level, world: w, node: NODES_PER_WORLD, blocked: { nextWorld: w + 1, needLevel, needMilestones }, complete: false };
  }
  /* unreachable */
  return { level, world: 0, node: 1, blocked: null, complete: false };
}

/* ------------------------------------------------------------ stagnation: a mirror, never a punishment */
export type StagnationState = "active" | "slowing" | "stagnant" | "dormant";
export const STAGNATION_SATURATION: Record<StagnationState, number> = { active: 1, slowing: 0.75, stagnant: 0.45, dormant: 0.2 };

export function stagnation(daysWithoutAction: number): StagnationState {
  if (daysWithoutAction >= 14) return "dormant";
  if (daysWithoutAction >= 5) return "stagnant";
  if (daysWithoutAction >= 3) return "slowing";
  return "active";
}
