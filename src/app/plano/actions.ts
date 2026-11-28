"use server";
/* Server actions for the plan and the daily check-in. Same contract as src/app/actions.ts: the person comes from the
   session, every input is validated by the domain rules before anything is written. */
import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth/session";
import { db } from "@/db/client";
import * as repo from "@/db/repo";
import * as plan from "@/db/plan-repo";
import { checkWeek, isTimeZone, localDay, validateActivity, validateFocusGuard, validateGoal, validateRoutine, validateVision, weekSlots } from "@/domain/plan";

type Result = { error?: string; field?: string } | undefined;

async function ready() {
  const u = await requireUser();
  const s = await repo.onboardingSnapshot(db(), u.userId);
  if (!s.discoveryDone) throw new Error("onboarding not finished");
  return u;
}

export async function saveVision(input: unknown): Promise<Result> {
  const u = await ready();
  const v = validateVision(input);
  if (!v.ok) return { error: v.message, field: v.field };
  await plan.saveVision(db(), u.userId, v.vision);
  revalidatePath("/plano");
  return undefined;
}

export async function saveFocusGuard(focus: unknown, guard: unknown): Promise<Result> {
  const u = await ready();
  const v = validateFocusGuard(focus, guard);
  if (!v.ok) return { error: v.message, field: v.field };
  await plan.saveFocusGuard(db(), u.userId, v.focus, v.guard);
  revalidatePath("/plano");
  return undefined;
}

export async function saveRoutine(input: unknown, timezone: unknown): Promise<Result> {
  const u = await ready();
  const v = validateRoutine(input);
  if (!v.ok) return { error: v.message, field: v.field };
  const tz = typeof timezone === "string" && isTimeZone(timezone) ? timezone : "America/Sao_Paulo";
  await plan.saveRoutine(db(), u.userId, v.routine, tz);
  revalidatePath("/plano");
  return undefined;
}

export async function saveGoal(input: unknown): Promise<Result> {
  const u = await ready();
  const s = await plan.planSnapshot(db(), u.userId);
  const v = validateGoal(input, s.focus);
  if (!v.ok) return { error: v.message, field: v.field };
  await plan.saveGoal(db(), u.userId, v.goal, v.selfConcordance);
  revalidatePath("/plano");
  return undefined;
}

export async function addActivity(input: unknown): Promise<Result> {
  const u = await ready();
  const s = await plan.planSnapshot(db(), u.userId);
  if (s.activities.length >= 30) return { error: "Uma semana com mais de 30 atividades não cabe na vida real." };
  const v = validateActivity(input, { focus: s.focus, guard: s.guard, goals: s.goals.filter((g) => g.priceDecision === "aceito") });
  if (!v.ok) return { error: v.message, field: v.field };
  await plan.addActivity(db(), u.userId, v.activity);
  revalidatePath("/plano");
  return undefined;
}

export async function removeActivity(id: unknown): Promise<Result> {
  const u = await ready();
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) return { error: "Atividade inválida." };
  await plan.removeActivity(db(), u.userId, id);
  revalidatePath("/plano");
  return undefined;
}

/** The scheduler places the week; the plan is confirmed only if every guard is protected and nothing was left out. */
export async function confirmWeek(): Promise<Result> {
  const u = await ready();
  const s = await plan.planSnapshot(db(), u.userId);
  if (!s.routine) return { error: "Falta a rotina." };
  const acts = s.activities.map((a) => ({ ...a, goalId: a.goalId, period: a.period as "manha" | "tarde" | "noite" | "qualquer", difficulty: a.difficulty as "leve" | "moderada" | "exigente", anchor: a.anchor ?? "", minimumVersion: a.minimumVersion ?? "" }));
  const week = checkWeek(acts, s.routine, s.guard);
  if (!week.ok) return { error: week.guards.some((g) => !g.protected) ? "Cada área de guarda precisa de pelo menos uma atividade." : "Algumas atividades não cabem. Ajuste duração, período ou dias." };
  const now = new Date();
  const { date } = localDay(now, s.timezone);
  try {
    await plan.confirmPlan(db(), u.userId, weekSlots(week, date, s.timezone, now));
  } catch {
    /* the database refuses overlapping slots (GiST exclusion): an existing done activity sits in the same time */
    return { error: "Um horário da semana coincide com uma atividade que você já registrou. Ajuste o período e confirme de novo." };
  }
  revalidatePath("/plano");
  revalidatePath("/hoje");
  return undefined;
}

/* ---------------------------------------------------------------- today */
export async function complete(instanceId: unknown, version: unknown) {
  const u = await ready();
  if (typeof instanceId !== "string" || !/^[0-9a-f-]{36}$/.test(instanceId)) return { ok: false as const, error: "Atividade inválida." };
  const s = await plan.planSnapshot(db(), u.userId);
  const r = await plan.completeInstance(db(), u.userId, instanceId, version === "minima" ? "minima" : "completa", s.timezone);
  revalidatePath("/hoje");
  return r;
}

export async function skip(instanceId: unknown): Promise<Result> {
  const u = await ready();
  if (typeof instanceId !== "string" || !/^[0-9a-f-]{36}$/.test(instanceId)) return { error: "Atividade inválida." };
  await plan.skipInstance(db(), u.userId, instanceId);
  revalidatePath("/hoje");
  return undefined;
}

export async function saveReflection(text: unknown): Promise<Result> {
  const u = await ready();
  const t = String(text ?? "").replace(/\s+/g, " ").trim();
  if (t.length < 2 || t.length > 280) return { error: "Uma frase, até 280 caracteres." };
  const s = await plan.planSnapshot(db(), u.userId);
  await plan.saveReflection(db(), u.userId, localDay(new Date(), s.timezone).date, t);
  revalidatePath("/hoje");
  return undefined;
}
