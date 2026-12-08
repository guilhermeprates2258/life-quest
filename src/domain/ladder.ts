/* The goal ladder (owner, 2026-12-07, part 2): a 1-year goal is followed on four rungs — year, month, week, today —
   and the hero is rewarded on every rung, so the game depends on real progress at every scale, not only on taps:
     today  → sessions and daily actions linked to the goal (xpFor, unchanged);
     week   → the week's target: 70% of the sessions planned for the goal (the same 70% the horde defence uses);
     month  → the monthly self-assessment (measuring is rewarded, honestly, whatever the number) and getting closer;
     quarter→ a milestone ticked, or the quarter's point of the yearly route reached;
     year   → the goal reached.
   Process over outcome: most XP still comes from doing (what the person controls); outcome rewards are fewer and
   larger, paid once (unique index in the ledger), never taken back. The numbers are design hypotheses, kept here. */
import { addMonths, cascade, type Measurable, type Route } from "./cascade";

export const WEEK_GOAL_RATIO = 0.7;
export const XP_WEEK_GOAL = 40;
export const XP_MONTHLY_CHECK = 50;
export const XP_MONTH_CLOSER = 60;
export const XP_QUARTER = 250;
export const XP_GOAL_DONE = 800;

/** Sessions needed to meet the week's target for one goal. Excused skips (illness, heavy life) are not in `planned`.
    A 2-minute version counts as half a session here (MINIMAL_WEEK_CREDIT): it keeps the habit alive, it is not the
    week's work — so marking only minimums never meets the week (seen in the simulation, scripts/simulate-gamification.ts). */
export const MINIMAL_WEEK_CREDIT = 0.5;
export function weekCredit(rows: readonly { status: string; doneVersion?: string | null }[]): number {
  return rows.reduce((n, r) => n + (r.status !== "done" ? 0 : r.doneVersion === "minima" ? MINIMAL_WEEK_CREDIT : 1), 0);
}
export function weekTarget(planned: number): number {
  return planned > 0 ? Math.max(1, Math.ceil(planned * WEEK_GOAL_RATIO)) : 0;
}

export function weekGoalMet(planned: number, done: number): boolean {
  return planned > 0 && done >= weekTarget(planned);
}

/** Did the reading move toward the target since the previous one? (works for falling targets too) */
export function closer(prev: number | null, now: number, m: Pick<Measurable, "baseline" | "target">): boolean {
  const from = prev ?? m.baseline;
  return m.target >= m.baseline ? now > from : now < from;
}

export function reached(value: number, goal: number, m: Pick<Measurable, "baseline" | "target">): boolean {
  return m.target >= m.baseline ? value >= goal : value <= goal;
}

/** Quarters (0..3) whose point on the yearly route the reading has reached, counting only quarters already open
    (a quarter's reward cannot be taken before it begins: no shortcut by typing the final number on day one). */
export function quartersReached(m: Measurable, value: number, today: string): number[] {
  const qs = cascade(m).quarters;
  return qs.map((q, i) => (reached(value, q.value, m) && today >= addMonths(m.startDate, 3 * i) ? i : -1)).filter((i) => i >= 0);
}

export function goalDone(m: Measurable | null, value: number | null, milestones: boolean[] | null): boolean {
  if (m && value !== null) return reached(value, m.target, m);
  if (milestones) return milestones.length === 4 && milestones.every(Boolean);
  return false;
}

/* ------------------------------------------------------------------ the ladder shown on Hoje, Semana and Metas */
export type Rung = { key: "ano" | "mes" | "semana" | "hoje"; label: string; text: string; state: "feito" | "andando" | "atrasado" | "aberto" };

export interface LadderInput {
  /** yearly: "4 de 21 km" or "1 de 4 marcos" */
  yearText: string;
  route: Route | null;
  /** this month: the expected point at month end, or the milestone of the quarter */
  monthText: string;
  week: { planned: number; done: number };
  today: { due: number; done: number };
}

export function ladder(i: LadderInput): Rung[] {
  const target = weekTarget(i.week.planned);
  return [
    { key: "ano", label: "Ano", text: i.yearText, state: i.route === "na_rota" ? "andando" : i.route === "sem_medicao" || !i.route ? "aberto" : "atrasado" },
    { key: "mes", label: "Mês", text: i.monthText, state: i.route === "fora" ? "atrasado" : "aberto" },
    {
      key: "semana",
      label: "Semana",
      text: i.week.planned ? `${i.week.done} de ${target} ${target === 1 ? "sessão" : "sessões"} (meta da semana)` : "nada planejado",
      state: !i.week.planned ? "aberto" : weekGoalMet(i.week.planned, i.week.done) ? "feito" : "andando",
    },
    {
      key: "hoje",
      label: "Hoje",
      text: i.today.due ? `${i.today.done} de ${i.today.due} ${i.today.due === 1 ? "passo" : "passos"}` : "sem passo hoje",
      state: !i.today.due ? "aberto" : i.today.done >= i.today.due ? "feito" : "andando",
    },
  ];
}

/* ------------------------------------------------------------------ the hero's life in the game */
/** The game's maximum HP follows the real life bar (last 7 days of what was due and done): a constant week keeps
    the hero at full strength, an empty one leaves him at half — never dead, never reset (no punishment spiral). */
export function gameMaxHp(gearHp: number, life: number): number {
  const f = 0.5 + Math.max(0, Math.min(100, life)) / 200;
  return Math.max(1, Math.round(gearHp * f));
}
