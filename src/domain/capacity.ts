/* Time capacity and the scheduler (spec §6, R4). The plan never takes more than half of the free time, scaled down by
   stress, and an activity that does not fit is never squeezed in: it goes back to the person as a decision. */

export type Stress = "baixo" | "medio" | "alto";
export const STRESS_FACTOR: Record<Stress, number> = { baixo: 1, medio: 0.8, alto: 0.6 };
/** Share of the free time the plan may use; the rest stays as reserve. */
export const FREE_SHARE = 0.5;
export const SLOT_STEP_MIN = 15;
export const MIN_WINDOW_MIN = 15;

export interface Routine {
  sleepStart: string; // "23:00"
  sleepEnd: string; // "07:00"
  workHours: number;
  workStart?: string;
  studyHours: number;
  studyStart?: string;
  commuteHours: number;
  careHours: number;
  stress: Stress;
}

export function toMin(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) throw new Error(`Invalid time "${hhmm}"`);
  const h = Number(m[1]), mm = Number(m[2]);
  if (h > 23 || mm > 59) throw new Error(`Invalid time "${hhmm}"`);
  return h * 60 + mm;
}

export function fromMin(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export interface Capacity {
  sleepH: number;
  committedH: number;
  freeH: number;
  factor: number;
  /** minutes per day the plan may allocate */
  ceilingMin: number;
}

export function capacity(r: Routine): Capacity {
  const sleepH = ((toMin(r.sleepEnd) - toMin(r.sleepStart) + 1440) % 1440) / 60;
  const committedH = sleepH + nonNeg(r.workHours) + nonNeg(r.studyHours) + nonNeg(r.commuteHours) + nonNeg(r.careHours);
  const freeH = Math.max(0, 24 - committedH);
  const factor = STRESS_FACTOR[r.stress];
  return { sleepH, committedH, freeH, factor, ceilingMin: Math.round(freeH * FREE_SHARE * factor * 60) };
}

function nonNeg(v: number): number {
  return Number.isFinite(v) && v > 0 ? v : 0;
}

export interface Block {
  start: number; // minutes from 00:00
  end: number;
  kind: "sleep" | "work" | "study";
}

/** Busy blocks of a day; sleep that crosses midnight is split in two. */
export function busyBlocks(r: Routine): Block[] {
  const out: Block[] = [];
  const add = (start: number, end: number, kind: Block["kind"]) => {
    if (end <= start) return;
    if (end > 1440) {
      out.push({ start, end: 1440, kind });
      out.push({ start: 0, end: end - 1440, kind });
    } else out.push({ start, end, kind });
  };
  const ss = toMin(r.sleepStart), se = toMin(r.sleepEnd);
  if (ss > se) {
    add(ss, 1440, "sleep");
    add(0, se, "sleep");
  } else add(ss, se, "sleep");
  if (r.workHours > 0) add(toMin(r.workStart ?? "09:00"), toMin(r.workStart ?? "09:00") + r.workHours * 60, "work");
  if (r.studyHours > 0) add(toMin(r.studyStart ?? "19:00"), toMin(r.studyStart ?? "19:00") + r.studyHours * 60, "study");
  return out.sort((a, b) => a.start - b.start);
}

export interface Window {
  start: number;
  end: number;
}

export function freeWindows(blocks: readonly Block[]): Window[] {
  const merged: Window[] = [];
  for (const b of [...blocks].sort((x, y) => x.start - y.start)) {
    const last = merged[merged.length - 1];
    if (last && b.start <= last.end) last.end = Math.max(last.end, b.end);
    else merged.push({ start: b.start, end: b.end });
  }
  const out: Window[] = [];
  let cur = 0;
  for (const m of merged) {
    if (m.start - cur >= MIN_WINDOW_MIN) out.push({ start: cur, end: m.start });
    cur = Math.max(cur, m.end);
  }
  if (1440 - cur >= MIN_WINDOW_MIN) out.push({ start: cur, end: 1440 });
  return out;
}

export type Period = "manha" | "tarde" | "noite" | "qualquer";
export const PERIODS: Record<Period, [number, number]> = { manha: [300, 720], tarde: [720, 1080], noite: [1080, 1440], qualquer: [0, 1440] };

export interface ActivityRequest {
  id: string;
  durationMin: number;
  period: Period;
  /** guard-line activities are placed first so the boundary is protected even when the day is tight */
  protectsGuard?: boolean;
}

export interface Placed extends ActivityRequest {
  start: number;
  end: number;
}

export interface LeftOut {
  activity: ActivityRequest;
  reason: "teto_diario" | "sem_janela";
  detail: string;
}

export interface DayPlan {
  capacity: Capacity;
  windows: Window[];
  placed: Placed[];
  leftOut: LeftOut[];
  usedMin: number;
}

/** Places activities in free windows, first fit by period, in 15-minute steps, never overlapping and never past the
    daily ceiling. Guard-line activities go first. With `allowOver` the ceiling is a recommendation, not a wall: the
    person may plan more than it (owner, 2026-12-08, part 8) and the screen warns; only an activity with no free window
    is left out. */
export function planDay(requests: readonly ActivityRequest[], r: Routine, opts: { allowOver?: boolean } = {}): DayPlan {
  const cap = capacity(r);
  const windows = freeWindows(busyBlocks(r));
  const placed: Placed[] = [];
  const leftOut: LeftOut[] = [];
  let used = 0;
  const ordered = [...requests].sort((a, b) => Number(Boolean(b.protectsGuard)) - Number(Boolean(a.protectsGuard)));
  for (const a of ordered) {
    if (!(a.durationMin > 0)) continue;
    if (!opts.allowOver && used + a.durationMin > cap.ceilingMin) {
      leftOut.push({ activity: a, reason: "teto_diario", detail: `${used} de ${cap.ceilingMin} min do dia já planejados` });
      continue;
    }
    const [p0, p1] = PERIODS[a.period];
    let slot: number | null = null;
    for (const w of windows) {
      const lo = Math.ceil(Math.max(w.start, p0) / SLOT_STEP_MIN) * SLOT_STEP_MIN;
      const hi = Math.min(w.end, p1);
      for (let t = lo; t + a.durationMin <= hi; t += SLOT_STEP_MIN) {
        if (!placed.some((p) => t < p.end && t + a.durationMin > p.start)) {
          slot = t;
          break;
        }
      }
      if (slot !== null) break;
    }
    if (slot === null) {
      leftOut.push({ activity: a, reason: "sem_janela", detail: `Nenhuma janela livre de ${a.durationMin} min no período` });
      continue;
    }
    placed.push({ ...a, start: slot, end: slot + a.durationMin });
    used += a.durationMin;
  }
  placed.sort((x, y) => x.start - y.start);
  return { capacity: cap, windows, placed, leftOut, usedMin: used };
}

export function overlaps(a: { start: number; end: number }, b: { start: number; end: number }): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Guard line check (spec §5): each guard micro needs at least one activity that protects it. */
export function checkGuards(activities: readonly { micro: string }[], guardKeys: readonly string[]): { micro: string; protected: boolean }[] {
  return guardKeys.map((g) => ({ micro: g, protected: activities.some((a) => a.micro === g) }));
}
