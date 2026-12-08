/* Tasks of the week (owner, 2026-12-08, registro parte 5): the plain errands a week asks for besides the micrometas
   (buy milk, take the car to the mechanic, a doctor's appointment), each tied to one area of the wheel. They can be
   planned for the week (on a day or "any day") or written on the day itself, done or not. They pay little on purpose:
   creating many tasks must never be a way to level up (R5.3). Pure rules: no I/O here. */
import { addDays } from "./plan";
import { isMicroKey } from "./taxonomy";
import { tidy } from "./text";

/** XP of one task done, and how many tasks pay per local day. A light micrometa pays 10 XP before alignment. */
export const TASK_XP = 3;
export const TASK_DAY_MAX = 5;
export const TASK_LIMITS = { titleMin: 2, titleMax: 60, perWeek: 40 } as const;

/** The rule, as the screens say it. */
export const TASK_RULE = `Tarefas valem ${TASK_XP} XP, até ${TASK_DAY_MAX} por dia, e não contam na meta da semana nem na vida do herói. Micrometas valem de 10 a 50 XP: o que move as suas metas vale mais.`;

/** Quick picks: a title and its likely area ("" when only the person can say, like a doctor's appointment). */
export const TASK_SUGGEST: readonly (readonly [string, string])[] = [
  ["Fazer as compras do mercado", "saude_fisica:nutricao"],
  ["Comprar leite e pão", "saude_fisica:nutricao"],
  ["Pagar as contas", "financas:fluxo_mensal"],
  ["Levar o carro ao mecânico", "financas:fluxo_mensal"],
  ["Ir a uma consulta médica", ""],
  ["Arrumar a casa", "esfera_intima:familiar"],
  ["Visitar um parente", "esfera_intima:familiar"],
  ["Resolver uma pendência do trabalho", "desempenho:entregas"],
];

export interface TaskDraft {
  title: string;
  microKey: string;
  weekStart: string;
  /** the planned day inside the week, or null for "any day this week" */
  day: string | null;
  /** written as already done today ("Já fiz") */
  done: boolean;
}

type Check<T = object> = ({ ok: true } & T) | { ok: false; field: string; message: string };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const clean = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();
const isSunday = (d: string) => new Date(d + "T12:00:00Z").getUTCDay() === 0;

/** Checks a task typed by the person. `today` is the person's local day: past days of the week cannot be planned,
    and "Já fiz" only fits a task of today. */
export function validateTask(input: unknown, today: string): Check<{ task: TaskDraft }> {
  const d = (input ?? {}) as Record<string, unknown>;
  const title = tidy(clean(d.title), "titulo");
  if (title.length < TASK_LIMITS.titleMin || title.length > TASK_LIMITS.titleMax) return { ok: false, field: "title", message: "Dê um nome curto à tarefa (até 60 caracteres)." };
  const microKey = clean(d.microKey);
  if (!isMicroKey(microKey)) return { ok: false, field: "microKey", message: "Escolha a área da roda desta tarefa." };
  const weekStart = clean(d.weekStart);
  if (!DATE.test(weekStart) || !isSunday(weekStart)) return { ok: false, field: "weekStart", message: "Semana inválida." };
  if (addDays(weekStart, 6) < today) return { ok: false, field: "weekStart", message: "Essa semana já passou." };
  const done = d.done === true;
  let day = typeof d.day === "string" && d.day ? d.day : null;
  if (done) day = today;
  if (day !== null) {
    if (!DATE.test(day) || day < weekStart || day > addDays(weekStart, 6)) return { ok: false, field: "day", message: "Escolha um dia desta semana." };
    if (day < today) return { ok: false, field: "day", message: "Esse dia já passou. Escolha hoje ou um dia à frente." };
  }
  return { ok: true, task: { title, microKey, weekStart, day, done } };
}

/** What a task pays when it is done: TASK_XP while fewer than TASK_DAY_MAX tasks have paid on the day, then 0. */
export function taskXp(paidToday: number): number {
  return paidToday < TASK_DAY_MAX ? TASK_XP : 0;
}

/** Is the task on the list of this local day? A task with a day shows on that day; a task for "any day" shows every
    day of its week until it is done, then only on the day it was done. */
export function taskOnDay(t: { weekStart: string; day: string | null; doneDay: string | null }, date: string): boolean {
  if (t.day) return t.day === date;
  if (date < t.weekStart || date > addDays(t.weekStart, 6)) return false;
  return !t.doneDay || t.doneDay === date;
}
