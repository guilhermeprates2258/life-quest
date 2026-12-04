/* The measurable cascade from the 5-year Life Vision down to today (owner's direction, Dec 2026; methodology
   Mechanism 2 "Decomposição de trás para frente"):
     Life Vision (5 years) → 1-year goal with an indicator (today → target)
       → semester → quarters → months → this week's activities → today's steps.
   Every level has a number on the same indicator, so "am I on route?" is a comparison, not a feeling. Code computes
   it; nothing here comes from a model. */
import { addDays } from "./plan";

export interface Measurable {
  baseline: number;
  target: number;
  /** local date the year starts (YYYY-MM-DD) */
  startDate: string;
}

export function addMonths(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, last));
  return t.toISOString().slice(0, 10);
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000);
}

/** Decimals to show: whole when every month lands on a whole number (0 → 24 books); otherwise one decimal. */
function roundLike(g: Measurable, v: number): number {
  const whole = Number.isInteger(g.baseline) && Number.isInteger(g.target) && (g.target - g.baseline) % 12 === 0;
  return whole ? Math.round(v) : Math.round(v * 10) / 10;
}

export interface Checkpoint {
  label: string;
  date: string;
  value: number;
}

/** The numbers each level must reach: 12 months, 4 quarters, the semester and the year (linear from today's value). */
export function cascade(g: Measurable) {
  const at = (k: number): Checkpoint => ({ label: "", date: addMonths(g.startDate, k), value: roundLike(g, g.baseline + ((g.target - g.baseline) * k) / 12) });
  const months = Array.from({ length: 12 }, (_, i) => ({ ...at(i + 1), label: `Mês ${i + 1}` }));
  const quarters = [3, 6, 9, 12].map((k, i) => ({ ...at(k), label: `T${i + 1}` }));
  return { year: { ...at(12), label: "1 ano" }, semester: { ...at(6), label: "Semestre" }, quarters, months };
}

/** Expected value on a date (linear between today's value and the target over the year). */
export function expectedOn(g: Measurable, date: string): number {
  const total = daysBetween(g.startDate, addMonths(g.startDate, 12));
  const elapsed = Math.min(total, Math.max(0, daysBetween(g.startDate, date)));
  return roundLike(g, g.baseline + ((g.target - g.baseline) * elapsed) / total);
}

/** Which checkpoint is current for a date: the month, the quarter and the semester the person is in. */
export function currentCheckpoints(g: Measurable, date: string) {
  const c = cascade(g);
  const month = c.months.find((m) => m.date >= date) ?? c.months[11]!;
  const quarter = c.quarters.find((q) => q.date >= date) ?? c.quarters[3]!;
  const semester = date <= c.semester.date ? c.semester : c.year;
  return { month, quarter, semester, year: c.year };
}

export type Route = "na_rota" | "atencao" | "fora" | "sem_medicao";
export const ROUTE_LABEL: Record<Route, string> = { na_rota: "Na rota", atencao: "Atenção", fora: "Fora da rota", sem_medicao: "Sem medição" };

/** On route when the latest reading covers at least 90% of the progress expected by its date; attention from 70%.
    Works for goals that go down too (e.g. a debt from 5000 to 0). The first two weeks are always on route. */
export function routeStatus(g: Measurable, last: { value: number; date: string } | null): { route: Route; expected: number; progress: number } {
  if (!last) return { route: "sem_medicao", expected: g.baseline, progress: 0 };
  const expected = expectedOn(g, last.date);
  const dir = Math.sign(g.target - g.baseline);
  const progress = Math.max(0, ((last.value - g.baseline) * dir) / Math.abs(g.target - g.baseline));
  const wanted = ((expected - g.baseline) * dir) / Math.abs(g.target - g.baseline);
  if (daysBetween(g.startDate, last.date) < 14 || wanted <= 0) return { route: "na_rota", expected, progress };
  const ratio = progress / wanted;
  return { route: ratio >= 0.9 ? "na_rota" : ratio >= 0.7 ? "atencao" : "fora", expected, progress };
}

/** A milestone goal: by each quarter's end its milestone should be true. On route when every milestone due by now is
    done; attention when one is missing; off route beyond that. Before the first quarter ends there is nothing due. */
export function milestoneRoute(startDate: string, done: readonly boolean[], date: string): { route: Route; due: number; done: number; progress: number } {
  const due = cascade({ baseline: 0, target: 4, startDate }).quarters.filter((q) => q.date <= date).length;
  const n = done.filter(Boolean).length;
  const route: Route = n >= due ? "na_rota" : n === due - 1 ? "atencao" : "fora";
  return { route, due, done: n, progress: n / 4 };
}

/** The monthly analysis is due a month after the year starts and every month after the last one. */
export function monthlyDue(startDate: string, lastMonthly: string | null, today: string): boolean {
  const from = lastMonthly ?? startDate;
  return today >= addMonths(from, 1) || (lastMonthly === null && daysBetween(startDate, today) >= 28);
}

export function firstOfMonth(date: string): string {
  return date.slice(0, 8) + "01";
}

export { addDays };
