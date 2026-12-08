/* Daily actions, the hero's life bar, the weekly planning and the rule that what is avoided accumulates
   (owner's direction, 2026-12-07; registered in docs/product/registro). Pure rules: the screens and the database
   call these, nothing here touches I/O. */
import { addMonths } from "./cascade";
import { addDays, dayList } from "./plan";
import { weekStart } from "./review";
import { tidy } from "./text";

/* ------------------------------------------------------------------ daily actions */
export const HABIT_LIMITS = { titleMin: 2, titleMax: 60, targetMax: 30, max: 12 } as const;
/** Everyone has water: the body needs it every day. It can get an amount, never be removed or skip a day. */
export const WATER = { builtin: "agua", title: "Beber água", target: "2 L", days: 127 } as const;

export interface HabitDraft {
  title: string;
  target: string | null;
  goalId: string | null;
  days: number;
}

type Check<T = object> = ({ ok: true } & T) | { ok: false; field: string; message: string };
const clean = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();

export function validateHabit(input: unknown, goalIds: readonly string[], builtin: string | null = null): Check<{ habit: HabitDraft }> {
  const d = (input ?? {}) as Record<string, unknown>;
  const title = tidy(clean(d.title), "titulo");
  if (title.length < HABIT_LIMITS.titleMin || title.length > HABIT_LIMITS.titleMax) return { ok: false, field: "title", message: "Dê um nome curto à ação (até 60 caracteres)." };
  const target = clean(d.target) || null;
  if (target && target.length > HABIT_LIMITS.targetMax) return { ok: false, field: "target", message: "A quantidade cabe em poucas palavras (até 30 caracteres)." };
  const days = builtin === WATER.builtin ? WATER.days : Number(d.days);
  if (!Number.isInteger(days) || days < 1 || days > 127) return { ok: false, field: "days", message: "Escolha pelo menos um dia." };
  const goalId = typeof d.goalId === "string" && d.goalId ? d.goalId : null;
  if (goalId && !goalIds.includes(goalId)) return { ok: false, field: "goalId", message: "Meta desconhecida." };
  return { ok: true, habit: { title, target, goalId: builtin === WATER.builtin ? null : goalId, days } };
}

/** Is the action due on this weekday (0 = Sunday)? */
export const dueOn = (days: number, weekday: number) => (days & (1 << weekday)) !== 0;

/** Weekdays with no action tied to a goal: the constancy the owner asked for needs one small step toward a goal
    every day. Water alone does not count (it is care, not direction). */
export function daysWithoutStep(habits: readonly { days: number; goalId: string | null }[], activities: readonly { days: number; goalId: string | null }[]): number[] {
  const covered = [...habits, ...activities].filter((x) => x.goalId).reduce((m, x) => m | x.days, 0);
  return [0, 1, 2, 3, 4, 5, 6].filter((d) => !(covered & (1 << d)));
}

/** A daily action toward a goal pays the light base of an activity (10 XP before alignment); care-only actions
    (water) pay no XP but fill the life bar. XP without a goal would invite farming (R5.3). */
export const HABIT_DIFFICULTY = "leve" as const;

/* ------------------------------------------------------------------ the hero's life bar */
/** Life = how much of what was due in the last 7 days was done (daily actions and planned sessions together).
    Today's pending items do not count yet, so the bar never drops in the morning; what is done today counts at once.
    Nothing due → full life. Returned as 0..100. */
export function lifeBar(items: readonly { day: string; done: boolean }[], today: string): number {
  const from = addDays(today, -6);
  const due = items.filter((i) => i.day >= from && (i.day < today || (i.day === today && i.done)));
  if (!due.length) return 100;
  return Math.round((due.filter((i) => i.done).length / due.length) * 100);
}

export function lifeLabel(life: number): string {
  if (life >= 80) return "Firme";
  if (life >= 50) return "Oscilando";
  if (life >= 25) return "Cansado";
  return "Precisa de você";
}

/* ------------------------------------------------------------------ the sentence at the top of Hoje */
export type Mood = "volta" | "tudo_feito" | "comecando" | "andando" | "vida_baixa" | "livre";
const LINES: Record<Mood, readonly string[]> = {
  volta: ["Voltar conta mais do que nunca ter parado.", "Recomeço pequeno ainda é recomeço.", "Que bom te ver. Um passo e o herói levanta."],
  tudo_feito: ["Dia fechado. O herói agradece.", "Tudo feito. Descanse sem culpa.", "Hoje você foi quem disse que seria."],
  comecando: ["Um passo pequeno agora vale mais que um grande depois.", "Comece pelo menor. O resto vem atrás.", "Hoje é um bom dia para cumprir uma promessa."],
  andando: ["Já está em movimento. Mais um e o dia é seu.", "Constância é isso: um de cada vez.", "Você já começou. O mais difícil passou."],
  vida_baixa: ["Semana pesada? A versão de 2 minutos também conta.", "Não precisa ser perfeito, precisa ser hoje.", "Encolha o passo, não o caminho."],
  livre: ["Dia livre de sessões. Cuide das ações pequenas.", "Descanso também faz parte do plano."],
};

/** One short line, chosen by the state of the day and stable for the whole day (no flicker between visits). */
export function encouragement(m: { welcomeBack: boolean; due: number; done: number; life: number }, date: string): { mood: Mood; text: string } {
  const mood: Mood = m.welcomeBack ? "volta" : m.due === 0 ? "livre" : m.done >= m.due ? "tudo_feito" : m.life < 50 ? "vida_baixa" : m.done > 0 ? "andando" : "comecando";
  const list = LINES[mood];
  const seed = [...date].reduce((s, c) => s + c.charCodeAt(0), 0);
  return { mood, text: list[seed % list.length]! };
}

/* ------------------------------------------------------------------ what is avoided accumulates */
/** Exercise and food cannot pile up (three workouts on Saturday hurt; meals do not move), and neither can rest:
    those are simply missed and go to the weekly review. Everything else moves to the last day of the week. */
export const NON_ACCUMULABLE = ["saude_fisica:exercicios", "saude_fisica:nutricao", "saude_mental:repouso"] as const;
export const accumulates = (microKey: string) => !(NON_ACCUMULABLE as readonly string[]).includes(microKey);

/** Reasons that never carry nor bill: the person is not punished for illness, the unforeseen or a heavy life. */
export const EXCUSED: readonly string[] = ["vida_pesada", "imprevisto"];

/** The last day of the week (Saturday), where avoided sessions land. */
export const lastDayOfWeek = (date: string) => addDays(weekStart(date), 6);

/** Should a session that was not done be carried to Saturday? Only before Saturday, only once, never a copy of a
    copy, never after "a vida está pesada" or "doença ou imprevisto" (then the plan shrinks instead: responsibility,
    not guilt). */
export function shouldCarry(i: { day: string; status: string; microKey: string; carriedFrom: string | null; skipReason: string | null }, today: string): boolean {
  const last = lastDayOfWeek(i.day);
  if (i.carriedFrom || !accumulates(i.microKey) || i.day >= last || today > last) return false;
  if (i.status === "skipped") return !EXCUSED.includes(i.skipReason ?? "");
  /* without a record: once it can no longer be checked in (today and yesterday are still open) */
  return i.status === "scheduled" && i.day < addDays(today, -1);
}

/** First free start (minutes from midnight) on a day for a session of `duration`, between waking and sleeping,
    avoiding what is already there. Searches in 5-minute steps; null when the day is truly full. */
export function freeStart(busy: readonly [number, number][], duration: number, wake: number, sleep: number): number | null {
  const end = sleep > wake ? sleep : 24 * 60;
  for (let s = Math.ceil(wake / 5) * 5; s + duration <= end; s += 5) {
    if (!busy.some(([a, b]) => s < b && a < s + duration)) return s;
  }
  return null;
}

/* ------------------------------------------------------------------ weekly planning */
/** The week a planning made today is for: the week after the one reviewed. */
export const planWeekFor = (reviewedWeekStart: string) => addDays(reviewedWeekStart, 7);

/** The selection must keep at least one activity of every active goal: a goal can be parked on purpose, never
    dropped silently by leaving it out of the week. Guard activities are always kept. */
export function validateWeekPlan(
  selected: readonly string[],
  activities: readonly { id: string; goalId: string | null; protectsGuard: boolean }[],
  activeGoals: readonly { id: string; title: string }[],
): Check<{ ids: string[] }> {
  const known = new Set(activities.map((a) => a.id));
  const ids = [...new Set(selected.filter((x) => known.has(x)))];
  for (const a of activities) if (a.protectsGuard && !ids.includes(a.id)) ids.push(a.id);
  for (const g of activeGoals) {
    const own = activities.filter((a) => a.goalId === g.id);
    if (own.length && !own.some((a) => ids.includes(a.id))) return { ok: false, field: g.id, message: `Escolha pelo menos uma atividade de “${g.title}”. Se ela não cabe agora, estacione a meta em Metas.` };
  }
  return { ok: true, ids };
}

/* ------------------------------------------------------------------ milestones open in their own quarter */
/** A milestone can be marked only once its quarter has started: the fourth one is not "done" in the first month.
    Returns the opening date. */
export const milestoneOpensOn = (startDate: string, index: number) => addMonths(startDate, 3 * index);
export const milestoneOpen = (startDate: string, index: number, today: string) => today >= milestoneOpensOn(startDate, index);

export { dayList };
