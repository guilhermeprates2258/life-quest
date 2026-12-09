"use server";
/* Server actions for daily actions, starred goals and the weekly planning (owner, 2026-12-07). Same contract as
   src/app/plano/actions.ts: the person comes from the session; every input passes the domain rules first. */
import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth/session";
import { db } from "@/db/client";
import * as repo from "@/db/repo";
import * as plan from "@/db/plan-repo";
import * as daily from "@/db/daily-repo";
import * as tasks from "@/db/task-repo";
import * as objectives from "@/db/objective-repo";
import { localDay } from "@/domain/plan";
import { reviewTarget } from "@/domain/review";
import { planWeekFor, validateHabit, validateWeekPlan } from "@/domain/daily";
import { validateTask } from "@/domain/tasks";
import { validateObjective } from "@/domain/objectives";

type Result = { error?: string; field?: string } | undefined;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

async function ready() {
  const u = await requireUser();
  const s = await repo.onboardingSnapshot(db(), u.userId);
  if (!s.discoveryDone) throw new Error("onboarding not finished");
  return u;
}

function refresh() {
  revalidatePath("/hoje");
  revalidatePath("/acoes");
  revalidatePath("/metas");
  revalidatePath("/semana");
}

/* ---------------------------------------------------------------- daily actions */
export async function markHabit(habitId: unknown, day: unknown, done: unknown) {
  const u = await ready();
  if (typeof habitId !== "string" || !UUID.test(habitId) || typeof day !== "string" || !DATE.test(day)) return { ok: false as const, error: "Ação inválida." };
  const s = await plan.planSnapshot(db(), u.userId);
  const r = await daily.markHabit(db(), u.userId, habitId, day, done === true, s.timezone);
  revalidatePath("/hoje");
  return r;
}

export async function saveHabit(id: unknown, input: unknown): Promise<Result> {
  const u = await ready();
  const s = await plan.planSnapshot(db(), u.userId);
  const habitId = typeof id === "string" && UUID.test(id) ? id : null;
  const list = habitId ? await daily.listHabits(db(), u.userId) : [];
  const builtin = list.find((h) => h.id === habitId)?.builtin ?? null;
  const v = validateHabit(input, s.goals.filter((g) => g.priceDecision === "aceito" && !g.parkedAt).map((g) => g.id), builtin);
  if (!v.ok) return { error: v.message, field: v.field };
  const r = await daily.saveHabit(db(), u.userId, habitId, v.habit);
  if (r === "limite") return { error: "Doze ações por dia já é muito. Tire uma antes de criar outra." };
  if (r === "nao_encontrada") return { error: "Ação não encontrada." };
  refresh();
  return undefined;
}

export async function removeHabit(id: unknown): Promise<Result> {
  const u = await ready();
  if (typeof id !== "string" || !UUID.test(id)) return { error: "Ação inválida." };
  if (!(await daily.archiveHabit(db(), u.userId, id))) return { error: "Beber água fica: o corpo precisa todo dia." };
  refresh();
  return undefined;
}

/* ---------------------------------------------------------------- starred goals */
export async function starGoal(goalId: unknown, starred: unknown): Promise<Result> {
  const u = await ready();
  if (typeof goalId !== "string" || !UUID.test(goalId)) return { error: "Meta inválida." };
  if (!(await plan.setStarred(db(), u.userId, goalId, starred === true))) return { error: "Meta inválida." };
  refresh();
  return undefined;
}

/* ---------------------------------------------------------------- weekly planning */
/** Saves which activities the person will do in the week after the one reviewed. Every active goal keeps at least
    one activity; guard activities always stay. */
export async function saveWeekPlan(selected: unknown): Promise<Result & { week?: string }> {
  const u = await ready();
  if (!Array.isArray(selected) || selected.length > 40 || !selected.every((x) => typeof x === "string" && UUID.test(x))) return { error: "Seleção inválida." };
  const s = await plan.planSnapshot(db(), u.userId);
  const parked = new Set(s.goals.filter((g) => g.parkedAt).map((g) => g.id));
  const acts = s.activities.filter((a) => !(a.goalId && parked.has(a.goalId)));
  const goals = s.goals.filter((g) => g.priceDecision === "aceito" && !g.parkedAt).map((g) => ({ id: g.id, title: g.title }));
  const v = validateWeekPlan(selected as string[], acts, goals);
  if (!v.ok) return { error: v.message, field: v.field };
  const week = planWeekFor(reviewTarget(localDay(new Date(), s.timezone).date, s.reviewWeekday));
  await plan.saveWeekPlan(db(), u.userId, week, v.ids);
  await plan.ensureScheduled(db(), u.userId);
  refresh();
  return { week };
}

/* ---------------------------------------------------------------- tasks of the week */
/** Adds a task to a week (planned on a day or for any day) or to today, already done ("Já fiz"). */
export async function addTask(input: unknown) {
  const u = await ready();
  const s = await plan.planSnapshot(db(), u.userId);
  const v = validateTask(input, localDay(new Date(), s.timezone).date);
  if (!v.ok) return { ok: false as const, error: v.message, field: v.field };
  const r = await tasks.addTask(db(), u.userId, v.task, s.timezone);
  refresh();
  return r;
}

export async function markTask(id: unknown, done: unknown) {
  const u = await ready();
  if (typeof id !== "string" || !UUID.test(id)) return { ok: false as const, error: "Tarefa inválida." };
  const s = await plan.planSnapshot(db(), u.userId);
  const r = await tasks.markTask(db(), u.userId, id, done === true, s.timezone);
  refresh();
  return r;
}

export async function removeTask(id: unknown): Promise<Result> {
  const u = await ready();
  if (typeof id !== "string" || !UUID.test(id)) return { error: "Tarefa inválida." };
  if (!(await tasks.archiveTask(db(), u.userId, id))) return { error: "Tarefa não encontrada." };
  refresh();
  return undefined;
}

/* ---------------------------------------------------------------- objectives in 5 and 3 years (owner, 2026-12-08, part 13) */
export async function addObjective(input: unknown) {
  const u = await ready();
  const v = validateObjective(input);
  if (!v.ok) return { ok: false as const, error: v.message, field: v.field };
  const r = await objectives.addObjective(db(), u.userId, v.objective);
  if (r.ok) revalidatePath("/metas");
  return r;
}

export async function markObjective(id: unknown, done: unknown): Promise<Result> {
  const u = await ready();
  if (typeof id !== "string" || !UUID.test(id)) return { error: "Objetivo inválido." };
  if (!(await objectives.setObjectiveDone(db(), u.userId, id, done === true))) return { error: "Objetivo não encontrado." };
  revalidatePath("/metas");
  return undefined;
}

export async function removeObjective(id: unknown): Promise<Result> {
  const u = await ready();
  if (typeof id !== "string" || !UUID.test(id)) return { error: "Objetivo inválido." };
  if (!(await objectives.archiveObjective(db(), u.userId, id))) return { error: "Objetivo não encontrado." };
  revalidatePath("/metas");
  return undefined;
}
