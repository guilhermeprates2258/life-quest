"use server";
/* Server actions for the plan and the daily check-in. Same contract as src/app/actions.ts: the person comes from the
   session, every input is validated by the domain rules before anything is written. */
import { revalidatePath } from "next/cache";
import { requireUser } from "@/auth/session";
import { db } from "@/db/client";
import * as repo from "@/db/repo";
import * as plan from "@/db/plan-repo";
import { settleGoal, settleMonth } from "@/db/ladder-repo";
import { microByKey } from "@/domain/taxonomy";
import { diagnose, isObstacle, isPenaltyKind, reviewTarget } from "@/domain/review";
import { checkWeek, isTimeZone, localDay, newGoalRoom, validateActivity, validateFocusGuard, validateGoal, validateRoutine, validateVision, weekSlots } from "@/domain/plan";
import { tidy } from "@/domain/text";

/** `xp`: progress rewards just earned (goal ladder), for the screen to tell. */
type Result = { error?: string; field?: string; xp?: number } | undefined;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function ready() {
  const u = await requireUser();
  const s = await repo.onboardingSnapshot(db(), u.userId);
  if (!s.discoveryDone) throw new Error("onboarding not finished");
  return u;
}

/** The vision is written on first access, right after the profile (before the wheel and the questions). */
async function profileReady() {
  const u = await requireUser();
  const s = await repo.onboardingSnapshot(db(), u.userId);
  if (!s.agreedAt || !s.displayName || !s.birthYear) throw new Error("profile not finished");
  return u;
}

export async function saveVision(input: unknown): Promise<Result> {
  const u = await profileReady();
  const v = validateVision(input);
  if (!v.ok) return { error: v.message, field: v.field };
  await plan.saveVision(db(), u.userId, v.vision);
  /* outcome measure, optional: clarity right after writing the vision */
  const clarity = Number((input as { clarity?: unknown } | null)?.clarity);
  if (Number.isInteger(clarity) && clarity >= 1 && clarity <= 7) await plan.savePulse(db(), u.userId, "visao", clarity);
  revalidatePath("/plano");
  revalidatePath("/metas");
  revalidatePath("/jornada");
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
  await plan.saveGoal(db(), u.userId, v.goal, v.selfConcordance, localDay(new Date(), s.timezone).date);
  revalidatePath("/plano");
  revalidatePath("/metas");
  return undefined;
}

/** A new 1-year goal after the plan: the area enters the focus (within the limit) and the goal is saved, accepted. */
export async function saveNewGoal(input: unknown): Promise<Result> {
  const u = await ready();
  const s = await plan.planSnapshot(db(), u.userId);
  const d = (input ?? {}) as Record<string, unknown>;
  const room = newGoalRoom(s, String(d.microKey ?? ""));
  if ("error" in room) return { error: room.error };
  if (d.priceDecision !== "aceito") return { error: "Nada foi criado. Ajuste a meta ou volte para Metas." };
  const v = validateGoal(input, room.focus);
  if (!v.ok) return { error: v.message, field: v.field };
  await plan.saveFocusGuard(db(), u.userId, room.focus, room.guard);
  await plan.saveGoal(db(), u.userId, v.goal, v.selfConcordance, localDay(new Date(), s.timezone).date);
  revalidatePath("/metas");
  revalidatePath("/hoje");
  revalidatePath("/semana");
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
  /* a parked goal keeps its activities, unscheduled, until it is resumed */
  const parked = new Set(s.goals.filter((g) => g.parkedAt).map((g) => g.id));
  const acts = s.activities.filter((a) => !(a.goalId && parked.has(a.goalId))).map((a) => ({ ...a, goalId: a.goalId, period: a.period as "manha" | "tarde" | "noite" | "qualquer", difficulty: a.difficulty as "leve" | "moderada" | "exigente", anchor: a.anchor ?? "", minimumVersion: a.minimumVersion ?? "" }));
  const week = checkWeek(acts, s.routine, s.guard);
  if (!week.ok) return { error: week.guards.some((g) => !g.protected) ? "Cada área de guarda precisa de pelo menos uma atividade." : "Algumas atividades não têm horário livre. Ajuste duração, período ou dias." };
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
  if (typeof instanceId !== "string" || !UUID.test(instanceId)) return { ok: false as const, error: "Atividade inválida." };
  const s = await plan.planSnapshot(db(), u.userId);
  const r = await plan.completeInstance(db(), u.userId, instanceId, version === "minima" ? "minima" : "completa", s.timezone);
  revalidatePath("/hoje");
  return r;
}

export async function skip(instanceId: unknown, reason?: unknown): Promise<{ error?: string; info?: string } | undefined> {
  const u = await ready();
  if (typeof instanceId !== "string" || !UUID.test(instanceId)) return { error: "Atividade inválida." };
  const s = await plan.planSnapshot(db(), u.userId);
  await plan.skipInstance(db(), u.userId, instanceId, isObstacle(reason) ? reason : null, s.timezone);
  /* what is avoided goes to Saturday (unless it is exercise, food or rest, or the day was heavy) */
  const moved = await plan.carryOver(db(), u.userId);
  revalidatePath("/hoje");
  revalidatePath("/semana");
  return { info: moved ? "Foi para sábado. O que fica para trás não some: vira pendência da semana." : reason === "imprevisto" ? "Tudo bem. Imprevisto não vira cobrança." : "Registrado." };
}

/** The end-of-day check-in: every pending activity of today and yesterday in one go, plus the optional sentence.
    Each entry goes through the same locked, append-only path as a single tap. */
export async function submitCheckin(entries: unknown, reflection: unknown) {
  const u = await ready();
  if (!Array.isArray(entries) || entries.length > 40) return { ok: false as const, error: "Check-in inválido." };
  const s = await plan.planSnapshot(db(), u.userId);
  let xp = 0, comeback = 0, done = 0, skipped = 0;
  for (const e of entries as { id?: unknown; status?: unknown; reason?: unknown }[]) {
    if (typeof e?.id !== "string" || !UUID.test(e.id)) continue;
    if (e.status === "completa" || e.status === "minima") {
      const r = await plan.completeInstance(db(), u.userId, e.id, e.status, s.timezone);
      if (r.ok) { xp += r.xp; comeback += r.comeback; done++; }
    } else if (e.status === "nao") {
      if (await plan.skipInstance(db(), u.userId, e.id, isObstacle(e.reason) ? e.reason : null, s.timezone)) skipped++;
    }
  }
  if (skipped) await plan.carryOver(db(), u.userId);
  const text = tidy(String(reflection ?? ""), "frase");
  if (text.length >= 2) await plan.saveReflection(db(), u.userId, localDay(new Date(), s.timezone).date, text.slice(0, 280));
  revalidatePath("/hoje");
  revalidatePath("/semana");
  revalidatePath("/metas");
  return { ok: true as const, xp, comeback, done, skipped, heavy: (entries as { reason?: unknown }[]).some((e) => e?.reason === "vida_pesada") };
}

/* ---------------------------------------------------------------- weekly review */
export async function saveReview(input: unknown): Promise<{ error?: string; cause?: number }> {
  const u = await ready();
  const d = (input ?? {}) as Record<string, unknown>;
  const s = await plan.planSnapshot(db(), u.userId);
  const w = await plan.weekView(db(), u.userId, s.timezone, new Date(), reviewTarget(localDay(new Date(), s.timezone).date, s.reviewWeekday));
  const goal = typeof d.goalId === "string" ? s.goals.find((g) => g.id === d.goalId) ?? null : null;
  let cause: number | null = null;
  const want = d.want === undefined || d.want === null ? null : Number(d.want);
  const ifEasy = typeof d.ifEasy === "boolean" ? d.ifEasy : null;
  const obstacle = isObstacle(d.obstacle) ? d.obstacle : null;
  if (goal) {
    if (want === null || !Number.isInteger(want) || want < 0 || want > 10 || ifEasy === null || !obstacle) return { error: "Responda as três perguntas." };
    cause = typeof d.cause === "number" && d.cause >= 1 && d.cause <= 8 ? d.cause : diagnose({ want, ifEasy, obstacle, selfConcordance: goal.selfConcordance });
  }
  const note = tidy(String(d.note ?? ""), "frase").slice(0, 280) || null;
  await plan.saveWeeklyReview(db(), u.userId, { weekStart: w.weekStart, planned: w.planned, done: w.done, goalId: goal?.id ?? null, want: goal ? want : null, ifEasy: goal ? ifEasy : null, obstacle: goal ? obstacle : null, cause, agreed: goal ? d.agreed !== false : null, note });
  revalidatePath("/semana");
  return cause ? { cause } : {};
}

export async function saveReflection(text: unknown): Promise<Result> {
  const u = await ready();
  const t = tidy(String(text ?? ""), "frase");
  if (t.length < 2 || t.length > 280) return { error: "Uma frase, até 280 caracteres." };
  const s = await plan.planSnapshot(db(), u.userId);
  await plan.saveReflection(db(), u.userId, localDay(new Date(), s.timezone).date, t);
  revalidatePath("/hoje");
  return undefined;
}

/* ---------------------------------------------------------------- the cascade: measure, monthly analysis */
const NUM = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" ? Number(v.trim().replace(/\./g, (m, i, str) => (str.includes(",") ? "" : m)).replace(",", ".")) : NaN);

export async function measureGoal(goalId: unknown, value: unknown, note?: unknown): Promise<Result> {
  const u = await ready();
  if (typeof goalId !== "string" || !UUID.test(goalId)) return { error: "Meta inválida." };
  const v = NUM(value);
  if (!Number.isFinite(v) || Math.abs(v) > 1e9) return { error: "Use um número.", field: "value" };
  const n = typeof note === "string" && note.trim() ? tidy(note, "frase").slice(0, 280) : null;
  const s = await plan.planSnapshot(db(), u.userId);
  const today = localDay(new Date(), s.timezone).date;
  const ok = await plan.addMeasurement(db(), u.userId, goalId, v, today, n);
  if (!ok) return { error: "Esta meta ainda não tem um indicador." };
  const paid = await settleGoal(db(), u.userId, goalId, today);
  revalidatePath("/metas");
  revalidatePath("/semana");
  revalidatePath("/hoje");
  return paid.length ? { xp: paid.reduce((n, r) => n + r.amount, 0) } : undefined;
}

/** The monthly analysis: a reading per number goal and the milestones that are ready, a decision for every goal
    out of route (keep, adjust, park), whether the vision still feels like the person's, and how clear the direction
    feels (the product's outcome measure). */
export async function saveMonthly(input: unknown): Promise<Result> {
  const u = await ready();
  const i = (input ?? {}) as { readings?: unknown; milestones?: unknown; decisions?: unknown; recognition?: unknown; clarity?: unknown; note?: unknown };
  const recognition = Number(i.recognition);
  if (!Number.isInteger(recognition) || recognition < 1 || recognition > 7) return { error: "Responda de 1 a 7.", field: "recognition" };
  const clarity = i.clarity === undefined || i.clarity === null ? null : Number(i.clarity);
  if (clarity !== null && (!Number.isInteger(clarity) || clarity < 1 || clarity > 7)) return { error: "Responda de 1 a 7.", field: "clarity" };
  const readings = Array.isArray(i.readings) ? (i.readings as { goalId?: unknown; value?: unknown }[]) : [];
  const milestones = Array.isArray(i.milestones) ? (i.milestones as { goalId?: unknown; done?: unknown }[]) : [];
  const wheel = Array.isArray((i as { wheel?: unknown }).wheel) ? ((i as { wheel: { key?: unknown; score?: unknown }[] }).wheel) : [];
  if (wheel.length > 24 || wheel.some((w) => typeof w.key !== "string" || !Number.isInteger(w.score) || (w.score as number) < 0 || (w.score as number) > 10)) return { error: "Notas inválidas." };
  const decisions = Array.isArray(i.decisions) ? (i.decisions as { goalId?: unknown; decision?: unknown; route?: unknown }[]) : [];
  if (readings.length > 10 || milestones.length > 10 || decisions.length > 10) return { error: "Itens demais." };
  for (const r of readings) {
    if (typeof r.goalId !== "string" || !UUID.test(r.goalId)) return { error: "Meta inválida." };
    const v = NUM(r.value);
    if (!Number.isFinite(v) || Math.abs(v) > 1e9) return { error: "Use números nas medições.", field: "value" };
  }
  for (const m of milestones) if (typeof m.goalId !== "string" || !UUID.test(m.goalId) || !Array.isArray(m.done) || m.done.length !== 4) return { error: "Marcos inválidos." };
  for (const d of decisions) if (typeof d.goalId !== "string" || !UUID.test(d.goalId) || !["manter", "ajustar", "estacionar"].includes(String(d.decision))) return { error: "Decisão inválida." };
  const s = await plan.planSnapshot(db(), u.userId);
  const date = localDay(new Date(), s.timezone).date;
  for (const r of readings as { goalId: string; value: unknown }[]) await plan.addMeasurement(db(), u.userId, r.goalId, NUM(r.value), date, null);
  /* a milestone whose quarter has not started stays as it was (it cannot be ticked early) */
  for (const m of milestones as { goalId: string; done: unknown[] }[]) for (let k = 0; k < 4; k++) await plan.setMilestone(db(), u.userId, m.goalId, k, m.done[k] === true, date);
  for (const d of decisions as { goalId: string; decision: plan.Decision; route?: unknown }[]) await plan.decideGoal(db(), u.userId, d.goalId, d.decision, date, typeof d.route === "string" ? d.route.slice(0, 20) : null);
  const note = typeof i.note === "string" && i.note.trim() ? tidy(i.note, "frase").slice(0, 280) : null;
  await plan.saveMonthlyReview(db(), u.userId, date.slice(0, 8) + "01", recognition, note);
  if (clarity !== null) await plan.savePulse(db(), u.userId, "mensal", clarity);
  /* the wheel, re-scored for the focus areas: a new complete assessment, so the history shows the change */
  if (wheel.length) {
    const ob = await repo.onboardingSnapshot(db(), u.userId);
    if (ob.scores && ob.scores.length === 24) {
      const next = [...ob.scores];
      for (const w of wheel as { key: string; score: number }[]) {
        const m = microByKey(w.key);
        if (m && s.focus.includes(w.key)) next[m.index] = w.score;
      }
      /* a monthly re-score is a fixed point of the wheel history, like the first one: finalized at once */
      await repo.saveWheel(db(), u.userId, next, true);
      await repo.finalizeWheel(db(), u.userId);
    }
  }
  /* the goal ladder: the self-assessment itself, each goal that got closer, quarter points and goals reached */
  const paid = await settleMonth(db(), u.userId, date, (readings as { goalId: string; value: unknown }[]).map((r) => ({ goalId: r.goalId, value: NUM(r.value) })));
  for (const g of new Set([...readings, ...milestones].map((x) => x.goalId as string))) paid.push(...(await settleGoal(db(), u.userId, g, date)));
  revalidatePath("/metas");
  revalidatePath("/eu");
  revalidatePath("/hoje");
  revalidatePath("/semana");
  return { xp: paid.reduce((n, r) => n + r.amount, 0) };
}

export async function toggleMilestone(goalId: unknown, index: unknown, done: unknown): Promise<Result> {
  const u = await ready();
  if (typeof goalId !== "string" || !UUID.test(goalId)) return { error: "Meta inválida." };
  const s = await plan.planSnapshot(db(), u.userId);
  const today = localDay(new Date(), s.timezone).date;
  const ok = await plan.setMilestone(db(), u.userId, goalId, Number(index), done === true, today);
  if (ok === "fechado") return { error: "Este marco só abre quando o trimestre dele começar." };
  if (!ok) return { error: "Marco inválido." };
  const paid = done === true ? await settleGoal(db(), u.userId, goalId, today) : [];
  revalidatePath("/metas");
  revalidatePath("/hoje");
  return paid.length ? { xp: paid.reduce((n, r) => n + r.amount, 0) } : undefined;
}

/** Park or resume a goal outside the monthly analysis (priorities change between analyses too). */
export async function parkGoal(goalId: unknown, park: unknown): Promise<Result> {
  const u = await ready();
  if (typeof goalId !== "string" || !UUID.test(goalId)) return { error: "Meta inválida." };
  const s = await plan.planSnapshot(db(), u.userId);
  const ok = await plan.decideGoal(db(), u.userId, goalId, park === true ? "estacionar" : "retomar", localDay(new Date(), s.timezone).date, null);
  if (!ok) return { error: "Meta inválida." };
  revalidatePath("/metas");
  revalidatePath("/hoje");
  revalidatePath("/semana");
  return undefined;
}

/* ---------------------------------------------------------------- settings */
export async function setReviewDay(weekday: unknown): Promise<Result> {
  const u = await ready();
  if (typeof weekday !== "number" || !Number.isInteger(weekday) || weekday < 0 || weekday > 6) return { error: "Escolha um dia da semana." };
  await plan.setReviewWeekday(db(), u.userId, weekday);
  revalidatePath("/eu");
  revalidatePath("/semana");
  revalidatePath("/hoje");
  return undefined;
}

/* ---------------------------------------------------------------- compensation */
export async function setPenaltyKind(kind: unknown): Promise<Result> {
  const u = await ready();
  if (kind !== null && kind !== "nenhuma" && !isPenaltyKind(kind)) return { error: "Escolha água ou passos." };
  await plan.savePenaltyKind(db(), u.userId, isPenaltyKind(kind) ? kind : null);
  revalidatePath("/plano");
  revalidatePath("/eu");
  revalidatePath("/hoje");
  return undefined;
}

export async function completePenalty(day: unknown): Promise<Result> {
  const u = await ready();
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "Dia inválido." };
  await plan.completePenalty(db(), u.userId, day);
  revalidatePath("/hoje");
  return undefined;
}
