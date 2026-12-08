/* Data access for the plan (vision, focus/guard, routine, goals, week) and the daily check-in. Same rule as repo.ts:
   every function takes the signed-in person's id from the session and filters by it. */
import { and, asc, desc, eq, gte, inArray, lt, notInArray, sql } from "drizzle-orm";
import type { Db } from "./client";
import * as t from "./schema";
import type { AxisKey } from "@/domain/taxonomy";
import type { Routine } from "@/domain/capacity";
import type { ActivityDraft, GoalDraft, VisionDraft } from "@/domain/plan";
import { addDays, localDay, zonedInstant } from "@/domain/plan";
import { comebackBonus, xpFor, COMEBACK_BONUS_XP, type Difficulty } from "@/domain/progression";
import { canCheckIn, creditedMinutes, isReturn, penaltyFor, weekStart, isPenaltyKind, type Obstacle, type PenaltyKind } from "@/domain/review";
import { cascade, firstOfMonth, milestoneRoute, monthlyDue, routeStatus, type Measurable } from "@/domain/cascade";
import { checkWeek, weekSlots } from "@/domain/plan";
import { microByKey } from "@/domain/taxonomy";
import { EXCUSED, freeStart, lastDayOfWeek, milestoneOpen, milestoneOpensOn, shouldCarry } from "@/domain/daily";
import { weekCredit } from "@/domain/ladder";
import { toMin } from "@/domain/capacity";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/* ---------------------------------------------------------------- snapshot */
export async function planSnapshot(db: Db, userId: string) {
  const [profile] = await db.select({ timezone: t.profiles.timezone, planConfirmedAt: t.profiles.planConfirmedAt, penaltyKind: t.profiles.penaltyKind, reviewWeekday: t.profiles.reviewWeekday, lastSeenAt: t.profiles.lastSeenAt }).from(t.profiles).where(eq(t.profiles.userId, userId));
  const [vision] = await db.select().from(t.lifeVisions).where(eq(t.lifeVisions.userId, userId)).orderBy(desc(t.lifeVisions.version)).limit(1);
  const fg = await db.select().from(t.focusGuard).where(eq(t.focusGuard.userId, userId));
  const [routine] = await db.select().from(t.routines).where(eq(t.routines.userId, userId));
  const goals = await db.select().from(t.goals).where(and(eq(t.goals.userId, userId), eq(t.goals.horizonYears, 1))).orderBy(asc(t.goals.createdAt));
  const activities = await db.select().from(t.activities).where(eq(t.activities.userId, userId)).orderBy(asc(t.activities.createdAt));
  return {
    timezone: profile?.timezone ?? "America/Sao_Paulo",
    planConfirmedAt: profile?.planConfirmedAt ?? null,
    penaltyKind: isPenaltyKind(profile?.penaltyKind) ? profile.penaltyKind : null,
    reviewWeekday: profile?.reviewWeekday ?? 0,
    lastSeenAt: profile?.lastSeenAt ?? null,
    vision: vision ?? null,
    focus: fg.filter((r) => r.kind === "foco").map((r) => r.microKey),
    guard: fg.filter((r) => r.kind === "guarda").map((r) => r.microKey),
    routine: routine ? toRoutine(routine) : null,
    goals,
    activities,
  };
}

export function toRoutine(r: typeof t.routines.$inferSelect): Routine {
  return {
    sleepStart: r.sleepStart,
    sleepEnd: r.sleepEnd,
    workHours: r.workHours,
    studyHours: r.studyHours,
    commuteHours: r.commuteHours,
    careHours: r.careHours,
    stress: r.stress as Routine["stress"],
    ...(r.workStart ? { workStart: r.workStart } : {}),
    ...(r.studyStart ? { studyStart: r.studyStart } : {}),
  };
}

/* ---------------------------------------------------------------- writes */
export async function saveVision(db: Db, userId: string, v: VisionDraft) {
  await db.transaction(async (tx) => {
    const [last] = await tx.select({ version: t.lifeVisions.version }).from(t.lifeVisions).where(eq(t.lifeVisions.userId, userId)).orderBy(desc(t.lifeVisions.version)).limit(1);
    await tx.insert(t.lifeVisions).values({ userId, version: (last?.version ?? 0) + 1, statement: v.statement, portrait: v.portrait, identities: v.identities, values: v.values, feared: v.feared, recognition: v.recognition, plausibility: v.plausibility });
  });
}

export async function saveFocusGuard(db: Db, userId: string, focus: readonly string[], guard: readonly string[]) {
  await db.transaction(async (tx) => {
    await tx.delete(t.focusGuard).where(eq(t.focusGuard.userId, userId));
    await tx.insert(t.focusGuard).values([...focus.map((microKey) => ({ userId, microKey, kind: "foco" })), ...guard.map((microKey) => ({ userId, microKey, kind: "guarda" }))]);
  });
}

export async function saveRoutine(db: Db, userId: string, r: Routine, timezone: string) {
  const row = { sleepStart: r.sleepStart, sleepEnd: r.sleepEnd, workHours: r.workHours, workStart: r.workStart ?? null, studyHours: r.studyHours, studyStart: r.studyStart ?? null, commuteHours: r.commuteHours, careHours: r.careHours, stress: r.stress, updatedAt: new Date() };
  await db.transaction(async (tx) => {
    await tx.insert(t.routines).values({ userId, ...row }).onConflictDoUpdate({ target: t.routines.userId, set: row });
    await tx.update(t.profiles).set({ timezone, updatedAt: new Date() }).where(eq(t.profiles.userId, userId));
  });
}

/** One 1-year goal per focus area: saving again replaces it. */
export async function saveGoal(db: Db, userId: string, g: GoalDraft, sc: number, startDate: string) {
  const m = g.motives;
  const row = {
    kind: g.kind,
    indicator: g.indicator,
    unit: g.unit,
    baseline: g.baseline,
    target: g.target,
    quarterNotes: g.quarterNotes,
    title: g.title,
    definitionOfDone: g.definitionOfDone,
    pressuredAxes: g.pressuredAxes as AxisKey[],
    priceText: g.priceText,
    priceDecision: g.priceDecision,
    motives: [m.external, m.introjected, m.identified, m.intrinsic],
    selfConcordance: sc,
    obstacle: g.obstacle,
    ifThen: g.ifThen,
    estimatedHours: g.estimatedHours,
    deadlineWeeks: g.deadlineWeeks,
  };
  await db.transaction(async (tx) => {
    const [existing] = await tx.select({ id: t.goals.id }).from(t.goals).where(and(eq(t.goals.userId, userId), eq(t.goals.horizonYears, 1), eq(t.goals.microKey, g.microKey))).limit(1);
    /* the year starts when the goal is first written; rewriting it keeps the start so the route stays honest */
    /* milestones keep what was already ticked; a number goal carries none */
    const milestonesDone = g.kind === "marcos" ? sql`coalesce(${t.goals.milestonesDone}, '{f,f,f,f}'::boolean[])` : sql`null`;
    if (existing) await tx.update(t.goals).set({ ...row, milestonesDone, startDate: sql`coalesce(${t.goals.startDate}, ${startDate}::date)` }).where(and(eq(t.goals.id, existing.id), eq(t.goals.userId, userId)));
    else await tx.insert(t.goals).values({ userId, horizonYears: 1, microKey: g.microKey, startDate, ...row, milestonesDone: g.kind === "marcos" ? [false, false, false, false] : null });
  });
}

export async function addActivity(db: Db, userId: string, a: ActivityDraft) {
  const [row] = await db.insert(t.activities).values({ userId, ...a }).returning({ id: t.activities.id });
  return row!.id;
}

export async function removeActivity(db: Db, userId: string, id: string) {
  await db.delete(t.activities).where(and(eq(t.activities.id, id), eq(t.activities.userId, userId)));
}

/** Replaces the scheduled future with the confirmed week. Past and done instances are history and stay. */
export async function confirmPlan(db: Db, userId: string, slots: { activityId: string; start: Date; end: Date }[]) {
  await db.transaction(async (tx) => {
    await tx
      .update(t.activityInstances)
      .set({ status: "cancelled" })
      .where(and(eq(t.activityInstances.userId, userId), eq(t.activityInstances.status, "scheduled"), sql`lower(${t.activityInstances.slot}) >= now()`));
    if (slots.length) {
      await tx.insert(t.activityInstances).values(slots.map((s) => ({ userId, activityId: s.activityId, slot: `[${s.start.toISOString()},${s.end.toISOString()})` })));
    }
    await tx.update(t.profiles).set({ planConfirmedAt: new Date(), updatedAt: new Date() }).where(eq(t.profiles.userId, userId));
  });
}

/* ---------------------------------------------------------------- today and the check-in */
export function dayRange(date: string, tz: string) {
  return { from: zonedInstant(date, 0, tz), to: zonedInstant(addDays(date, 1), 0, tz) };
}

export async function instancesBetween(db: Db | Tx, userId: string, from: Date, to: Date) {
  return db
    .select({
      id: t.activityInstances.id,
      status: t.activityInstances.status,
      start: sql<Date>`lower(${t.activityInstances.slot})`.mapWith((v: string | Date) => new Date(v)),
      end: sql<Date>`upper(${t.activityInstances.slot})`.mapWith((v: string | Date) => new Date(v)),
      doneAt: t.activityInstances.doneAt,
      activityId: t.activities.id,
      title: t.activities.title,
      microKey: t.activities.microKey,
      goalId: t.activities.goalId,
      durationMin: t.activities.durationMin,
      difficulty: t.activities.difficulty,
      protectsGuard: t.activities.protectsGuard,
      anchor: t.activities.anchor,
      minimumVersion: t.activities.minimumVersion,
      doneVersion: t.activityInstances.doneVersion,
      skipReason: t.activityInstances.skipReason,
      /** this row is the copy of an avoided session, placed on the last day of the week */
      carriedFrom: t.activityInstances.carriedFrom,
      /** this row was avoided and moved to the last day of the week: it no longer counts as planned here */
      moved: sql<boolean>`exists (select 1 from activity_instances c where c.carried_from = ${t.activityInstances.id} and c.status <> 'cancelled')`.mapWith(Boolean),
    })
    .from(t.activityInstances)
    .innerJoin(t.activities, eq(t.activities.id, t.activityInstances.activityId))
    .where(and(eq(t.activityInstances.userId, userId), inArray(t.activityInstances.status, ["scheduled", "done", "skipped"]), sql`lower(${t.activityInstances.slot}) >= ${from.toISOString()}::timestamptz`, sql`lower(${t.activityInstances.slot}) < ${to.toISOString()}::timestamptz`))
    .orderBy(sql`lower(${t.activityInstances.slot})`);
}

export async function today(db: Db, userId: string, tz: string, now = new Date()) {
  const { date } = localDay(now, tz);
  const { from, to } = dayRange(date, tz);
  const items = await instancesBetween(db, userId, from, to);
  const [checkin] = await db.select().from(t.checkins).where(and(eq(t.checkins.userId, userId), eq(t.checkins.day, date)));
  return { date, items, reflection: checkin?.reflection ?? null };
}

export async function totalXp(db: Db | Tx, userId: string): Promise<number> {
  const [r] = await db.select({ s: sql<string>`coalesce(sum(${t.xpLedger.amount}),0)` }).from(t.xpLedger).where(eq(t.xpLedger.userId, userId));
  return Number(r?.s ?? 0);
}

/** Share of the last 7 days' planned sessions that were done (weekly consistency, never a daily streak). */
async function lastWeekConsistency(tx: Tx, userId: string, before: Date): Promise<number> {
  const from = new Date(before.getTime() - 7 * 86_400_000);
  const rows = (await instancesBetween(tx, userId, from, before)).filter((r) => !r.moved);
  if (!rows.length) return 0;
  return rows.filter((r) => r.status === "done").length / rows.length;
}

/** Planned and done, where a session moved to the last day of the week counts once (as its copy), not twice. */
export function tally(rows: readonly { status: string; moved: boolean }[]) {
  const counted = rows.filter((r) => !r.moved);
  return { planned: counted.length, done: counted.filter((r) => r.status === "done").length };
}

/** The day's first check-in (a session or a daily action): records the day and pays the comeback bonus after a
    pause (camp day forgiven). Returns the bonus paid now (0 if the day was already recorded). */
export async function firstCheckinOfDay(tx: Tx, userId: string, date: string): Promise<number> {
  const [prev] = await tx.select({ day: t.checkins.day }).from(t.checkins).where(and(eq(t.checkins.userId, userId), lt(t.checkins.day, date))).orderBy(desc(t.checkins.day)).limit(1);
  const inserted = await tx.insert(t.checkins).values({ userId, day: date }).onConflictDoNothing().returning({ day: t.checkins.day });
  if (!inserted.length || !prev) return 0;
  const bonus = comebackBonus(prev.day, date);
  if (bonus > 0) await tx.insert(t.xpLedger).values({ userId, amount: Math.min(bonus, COMEBACK_BONUS_XP), reason: "retomada" });
  return bonus;
}

export type CompleteResult = { ok: true; xp: number; comeback: number; reason?: string; total: number } | { ok: false; error: string };

/** Marks one instance done (full or 2-minute version) and writes XP to the append-only ledger, all in one
    transaction with the instance row locked, so a double tap can never pay twice (the ledger also has a unique
    index per instance). The 2-minute version counts for consistency and earns the light base. */
export async function completeInstance(db: Db, userId: string, instanceId: string, version: "completa" | "minima", tz: string, now = new Date()): Promise<CompleteResult> {
  return db.transaction(async (tx) => {
    const [inst] = await tx
      .select({ id: t.activityInstances.id, status: t.activityInstances.status, start: sql<string>`lower(${t.activityInstances.slot})`, microKey: t.activities.microKey, goalId: t.activities.goalId, difficulty: t.activities.difficulty, protectsGuard: t.activities.protectsGuard })
      .from(t.activityInstances)
      .innerJoin(t.activities, eq(t.activities.id, t.activityInstances.activityId))
      .where(and(eq(t.activityInstances.id, instanceId), eq(t.activityInstances.userId, userId)))
      .for("update", { of: t.activityInstances });
    if (!inst) return { ok: false as const, error: "Atividade não encontrada." };
    if (inst.status !== "scheduled") return { ok: false as const, error: "Essa atividade já foi registrada." };
    const { date } = localDay(now, tz);
    const instDay = localDay(new Date(inst.start), tz).date;
    if (!canCheckIn(instDay, date)) return { ok: false as const, error: "Dá para registrar só as atividades de hoje e de ontem." };
    const { from, to } = dayRange(date, tz);

    await tx.update(t.activityInstances).set({ status: "done", doneAt: now, doneVersion: version }).where(eq(t.activityInstances.id, inst.id));

    const doneToday = await tx
      .select({ n: sql<string>`count(*)` })
      .from(t.activityInstances)
      .where(and(eq(t.activityInstances.userId, userId), eq(t.activityInstances.status, "done"), gte(t.activityInstances.doneAt, from), lt(t.activityInstances.doneAt, to)));
    const [earned] = await tx
      .select({ s: sql<string>`coalesce(sum(${t.xpLedger.amount}),0)` })
      .from(t.xpLedger)
      /* one daily cap for everything done in the day (sessions and daily actions alike) */
      .where(and(eq(t.xpLedger.userId, userId), inArray(t.xpLedger.reason, ["atividade", "habito"]), gte(t.xpLedger.createdAt, from), lt(t.xpLedger.createdAt, to)));
    const [wheel] = await tx.select({ scores: t.wheelAssessments.scores }).from(t.wheelAssessments).where(and(eq(t.wheelAssessments.userId, userId), eq(t.wheelAssessments.complete, true))).orderBy(desc(t.wheelAssessments.createdAt)).limit(1);
    const idx = microByKey(inst.microKey)?.index ?? 0;
    const r = xpFor({
      difficulty: version === "minima" ? "leve" : (inst.difficulty as Difficulty),
      wheelScore: (wheel?.scores as number[] | undefined)?.[idx] ?? 5,
      isGuard: inst.protectsGuard,
      weeklyConsistency: await lastWeekConsistency(tx, userId, from),
      doneBeforeToday: Math.max(0, Number(doneToday[0]?.n ?? 1) - 1),
      earnedToday: Number(earned?.s ?? 0),
      goalLinked: inst.goalId !== null || inst.protectsGuard,
    });
    if (r.xp > 0) await tx.insert(t.xpLedger).values({ userId, amount: r.xp, reason: "atividade", instanceId: inst.id });

    const comeback = await firstCheckinOfDay(tx, userId, date);
    return { ok: true as const, xp: r.xp, comeback, ...(r.reason ? { reason: r.reason } : {}), total: await totalXp(tx, userId) };
  });
}

/** "Hoje não", with the optional reason. Like the check-in, only today's and yesterday's activities. */
export async function skipInstance(db: Db, userId: string, instanceId: string, reason: Obstacle | null, tz: string, now = new Date()) {
  const { date } = localDay(now, tz);
  const [inst] = await db.select({ start: sql<string>`lower(${t.activityInstances.slot})` }).from(t.activityInstances).where(and(eq(t.activityInstances.id, instanceId), eq(t.activityInstances.userId, userId)));
  if (!inst || !canCheckIn(localDay(new Date(inst.start), tz).date, date)) return false;
  const rows = await db
    .update(t.activityInstances)
    .set({ status: "skipped", skipReason: reason })
    .where(and(eq(t.activityInstances.id, instanceId), eq(t.activityInstances.userId, userId), eq(t.activityInstances.status, "scheduled")))
    .returning({ id: t.activityInstances.id });
  return rows.length > 0;
}

export async function saveReflection(db: Db, userId: string, date: string, text: string) {
  await db.insert(t.checkins).values({ userId, day: date, reflection: text }).onConflictDoUpdate({ target: [t.checkins.userId, t.checkins.day], set: { reflection: text } });
}

/** Planned vs done in the last 7 local days, for the weekly consistency shown on the today screen. */
export async function weekSummary(db: Db, userId: string, tz: string, now = new Date()) {
  const { date } = localDay(now, tz);
  const rows = await instancesBetween(db, userId, dayRange(addDays(date, -6), tz).from, dayRange(date, tz).to);
  return tally(rows);
}

/** What the game shows: real level and XP, and the XP earned since the last visit (marker moved atomically). */
export async function gameLife(db: Db, userId: string, tz: string) {
  /* the same calendar week the Semana tab shows (Sunday to Saturday), so the world and the app never disagree */
  const week = await weekView(db, userId, tz);
  return db.transaction(async (tx) => {
    const [p] = await tx.select({ seen: t.profiles.gameXpSeen }).from(t.profiles).where(eq(t.profiles.userId, userId)).for("update");
    const xp = await totalXp(tx, userId);
    const gainedXp = Math.max(0, xp - (p?.seen ?? 0));
    if (gainedXp > 0) await tx.update(t.profiles).set({ gameXpSeen: xp }).where(eq(t.profiles.userId, userId));
    /* the defence asks 70% of what was due so far (past days, plus what is already done today), not of the whole week */
    const todayFrom = dayRange(week.today, tz).from;
    const weekDue = tally(week.rows.filter((r) => r.start < todayFrom || r.status === "done")).planned;
    return { xp, gainedXp, weekDone: week.done, weekPlanned: week.planned, weekDue };
  });
}

/* ---------------------------------------------------------------- rolling schedule */
/** The confirmed week repeats: whenever the app is opened, the next 7 days are filled with the confirmed
    activities that are missing (never in the past, never twice, never on top of something already there).
    Activities added after the last confirmation wait until the week is confirmed again. */
/** The confirmed week as a pattern by weekday (activities added after the last confirmation, and those of a parked
    goal, are left out). Shared by the rolling schedule and the month view's projection. */
function confirmedPattern(s: Awaited<ReturnType<typeof planSnapshot>>) {
  if (!s.planConfirmedAt || !s.routine) return null;
  /* a parked goal's activities wait until it is resumed */
  const parked = new Set(s.goals.filter((g) => g.parkedAt).map((g) => g.id));
  const confirmed = s.activities.filter((a) => a.createdAt <= s.planConfirmedAt! && !(a.goalId && parked.has(a.goalId)));
  if (!confirmed.length) return null;
  const acts = confirmed.map((a) => ({ ...a, period: a.period as "manha" | "tarde" | "noite" | "qualquer", difficulty: a.difficulty as Difficulty, anchor: a.anchor ?? "", minimumVersion: a.minimumVersion ?? "" }));
  return { week: checkWeek(acts, s.routine, s.guard), byId: new Map(confirmed.map((a) => [a.id, a])) };
}

/** Opening the app keeps the next 7 days filled and moves what was avoided to Saturday. */
export async function ensureScheduled(db: Db, userId: string, now = new Date()): Promise<number> {
  const n = await fillSchedule(db, userId, now);
  await carryOver(db, userId, now);
  return n;
}

async function fillSchedule(db: Db, userId: string, now: Date): Promise<number> {
  const s = await planSnapshot(db, userId);
  const pattern = confirmedPattern(s);
  if (!pattern) return 0;
  const { date } = localDay(now, s.timezone);
  /* the weekly planning: in a week the person planned, only the chosen activities are scheduled */
  const plans = await weekPlansFrom(db, userId, weekStart(date));
  const slots = weekSlots(pattern.week, date, s.timezone, now).filter((x) => {
    const chosen = plans.get(weekStart(localDay(x.start, s.timezone).date));
    return !chosen || chosen.has(x.activityId);
  });
  if (!slots.length) return 0;
  return db.transaction(async (tx) => {
    /* one scheduler per person at a time: two tabs opening the app never insert the same day twice */
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
    const existing = await tx
      .select({ activityId: t.activityInstances.activityId, carriedFrom: t.activityInstances.carriedFrom, start: sql<string>`lower(${t.activityInstances.slot})`, end: sql<string>`upper(${t.activityInstances.slot})` })
      .from(t.activityInstances)
      .where(and(eq(t.activityInstances.userId, userId), inArray(t.activityInstances.status, ["scheduled", "done", "skipped"]), sql`upper(${t.activityInstances.slot}) > ${dayRange(date, s.timezone).from.toISOString()}::timestamptz`));
    /* a carried copy is extra: it never stands in for that day's own session */
    const have = new Set(existing.filter((e) => !e.carriedFrom).map((e) => e.activityId + "|" + localDay(new Date(e.start), s.timezone).date));
    const busy = existing.map((e) => [new Date(e.start).getTime(), new Date(e.end).getTime()] as const);
    const missing = slots.filter((x) => !have.has(x.activityId + "|" + localDay(x.start, s.timezone).date) && !busy.some(([a, b]) => x.start.getTime() < b && a < x.end.getTime()));
    if (!missing.length) return 0;
    await tx.insert(t.activityInstances).values(missing.map((x) => ({ userId, activityId: x.activityId, slot: `[${x.start.toISOString()},${x.end.toISOString()})` })));
    return missing.length;
  });
}

/* ---------------------------------------------------------------- check-in screen */
/** Yesterday's and today's activities: pending ones to register, registered ones to show. */
export async function checkinDays(db: Db, userId: string, tz: string, now = new Date()) {
  const { date } = localDay(now, tz);
  const yesterday = addDays(date, -1);
  const rows = await instancesBetween(db, userId, dayRange(yesterday, tz).from, dayRange(date, tz).to);
  const [checkin] = await db.select().from(t.checkins).where(and(eq(t.checkins.userId, userId), eq(t.checkins.day, date)));
  const byDay = (d: string) => rows.filter((r) => localDay(r.start, tz).date === d);
  return { date, yesterday, today: byDay(date), yesterdayItems: byDay(yesterday), reflection: checkin?.reflection ?? null };
}

/* ---------------------------------------------------------------- goals */
/** Every 1-year goal with its real progress: credited hours, this week's consistency and its activities. */
export async function goalsOverview(db: Db, userId: string, tz: string, now = new Date()) {
  const s = await planSnapshot(db, userId);
  const done = await db
    .select({ goalId: t.activities.goalId, durationMin: t.activities.durationMin, version: t.activityInstances.doneVersion })
    .from(t.activityInstances)
    .innerJoin(t.activities, eq(t.activities.id, t.activityInstances.activityId))
    .where(and(eq(t.activityInstances.userId, userId), eq(t.activityInstances.status, "done")));
  const { date } = localDay(now, tz);
  const week = await instancesBetween(db, userId, dayRange(weekStart(date), tz).from, dayRange(addDays(weekStart(date), 6), tz).to);
  const todayFrom = dayRange(date, tz).from;
  const readings = await db.select().from(t.goalMeasurements).where(eq(t.goalMeasurements.userId, userId)).orderBy(asc(t.goalMeasurements.measuredOn), asc(t.goalMeasurements.createdAt));
  const [lastMonthly] = await db.select().from(t.monthlyReviews).where(eq(t.monthlyReviews.userId, userId)).orderBy(desc(t.monthlyReviews.month)).limit(1);
  const followed = s.goals.filter((g) => !g.parkedAt && (measurableOf(g) || g.kind === "marcos") && g.startDate);
  const firstStart = followed.map((g) => g.startDate!).sort()[0] ?? null;
  return {
    today: date,
    monthly: {
      due: firstStart !== null && monthlyDue(firstStart, lastMonthly?.month ?? null, date) && lastMonthly?.month !== firstOfMonth(date),
      last: lastMonthly ?? null,
    },
    vision: s.vision,
    focus: s.focus,
    guard: s.guard,
    goals: s.goals.map((g) => {
      const m = measurableOf(g);
      const mine = readings.filter((r) => r.goalId === g.id);
      const last = mine.at(-1);
      const ms = g.kind === "marcos" && g.startDate ? cascade({ baseline: 0, target: 4, startDate: g.startDate }).quarters.map((q, i) => ({ label: q.label, date: q.date, opensOn: milestoneOpensOn(g.startDate!, i), text: g.quarterNotes?.[i] ?? "", done: !!g.milestonesDone?.[i] })) : null;
      const mr = ms && g.startDate ? milestoneRoute(g.startDate, ms.map((x) => x.done), date) : null;
      return {
      ...g,
      parked: !!g.parkedAt,
      measurable: m,
      milestones: ms,
      readings: mine.map((r) => ({ date: r.measuredOn, value: r.value, note: r.note })),
      current: last ? last.value : (g.baseline ?? null),
      route: g.parkedAt ? null : m ? routeStatus(m, last ? { value: last.value, date: last.measuredOn } : null) : mr ? { route: mr.route, expected: mr.due, progress: mr.progress } : null,
      doneMinutes: done.filter((d) => d.goalId === g.id).reduce((m, d) => m + creditedMinutes(d.durationMin, d.version), 0),
      weekPlanned: tally(week.filter((w) => w.goalId === g.id)).planned,
      weekDone: tally(week.filter((w) => w.goalId === g.id)).done,
      /* only sessions already past (or done): on a Tuesday, 1 of 5 for the whole week is not "stuck" */
      weekSoFar: tally(week.filter((w) => w.goalId === g.id && (w.start < todayFrom || w.status === "done"))),
      /* the week's target (goal ladder): excused skips do not count as planned, a 2-minute version is half */
      weekGoal: (() => {
        const rows = week.filter((w) => w.goalId === g.id && !w.moved && !(w.status === "skipped" && w.skipReason && (EXCUSED as readonly string[]).includes(w.skipReason)));
        return { planned: rows.length, credit: weekCredit(rows) };
      })(),
      activities: s.activities.filter((a) => a.goalId === g.id).map((a) => ({ id: a.id, title: a.title, durationMin: a.durationMin, days: a.days })),
      };
    }),
    guardActivities: s.activities.filter((a) => a.protectsGuard).map((a) => ({ id: a.id, title: a.title, microKey: a.microKey, days: a.days })),
  };
}

/* ---------------------------------------------------------------- the week and its review */
export async function weekView(db: Db, userId: string, tz: string, now = new Date(), anchor?: string) {
  const { date } = localDay(now, tz);
  const start = weekStart(anchor ?? date);
  const rows = await instancesBetween(db, userId, dayRange(start, tz).from, dayRange(addDays(start, 6), tz).to);
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const d = addDays(start, i);
    return { date: d, items: rows.filter((r) => localDay(r.start, tz).date === d) };
  });
  const [review] = await db.select().from(t.weeklyReviews).where(and(eq(t.weeklyReviews.userId, userId), eq(t.weeklyReviews.weekStart, start)));
  return { today: date, weekStart: start, days, ...tally(rows), rows, review: review ?? null };
}

export async function saveWeeklyReview(
  db: Db,
  userId: string,
  r: { weekStart: string; planned: number; done: number; goalId: string | null; want: number | null; ifEasy: boolean | null; obstacle: Obstacle | null; cause: number | null; agreed: boolean | null; note: string | null },
) {
  const row = { planned: r.planned, done: r.done, goalId: r.goalId, want: r.want, ifEasy: r.ifEasy, obstacle: r.obstacle, cause: r.cause, agreed: r.agreed, note: r.note };
  await db.insert(t.weeklyReviews).values({ userId, weekStart: r.weekStart, ...row }).onConflictDoUpdate({ target: [t.weeklyReviews.userId, t.weeklyReviews.weekStart], set: row });
}

/* ---------------------------------------------------------------- the measurable cascade */
export function measurableOf(g: { baseline: number | null; target: number | null; startDate: string | null; indicator: string | null }): Measurable | null {
  return g.indicator && g.baseline !== null && g.target !== null && g.startDate ? { baseline: g.baseline, target: g.target, startDate: g.startDate } : null;
}

/** One reading of a goal's indicator. Only for the person's own measurable goals, never in the future. */
export async function addMeasurement(db: Db, userId: string, goalId: string, value: number, date: string, note: string | null) {
  const [g] = await db.select({ id: t.goals.id, indicator: t.goals.indicator }).from(t.goals).where(and(eq(t.goals.id, goalId), eq(t.goals.userId, userId)));
  if (!g?.indicator) return false;
  await db.insert(t.goalMeasurements).values({ userId, goalId, measuredOn: date, value, note });
  return true;
}

export async function saveMonthlyReview(db: Db, userId: string, month: string, recognition: number, note: string | null) {
  const row = { recognition, note };
  await db.insert(t.monthlyReviews).values({ userId, month, ...row }).onConflictDoUpdate({ target: [t.monthlyReviews.userId, t.monthlyReviews.month], set: row });
}

/* ---------------------------------------------------------------- compensation */
export async function savePenaltyKind(db: Db, userId: string, kind: PenaltyKind | null) {
  await db.update(t.profiles).set({ penaltyKind: kind, updatedAt: new Date() }).where(eq(t.profiles.userId, userId));
}

/** Yesterday's compensation, recomputed on every visit until it is done (a late check-in of yesterday lowers it).
    Nothing before the plan was confirmed, nothing without a chosen kind, nothing on a heavy day. */
export async function yesterdayPenalty(db: Db, userId: string, tz: string, now = new Date()) {
  const s = await planSnapshot(db, userId);
  const { date } = localDay(now, tz);
  const day = addDays(date, -1);
  if (!s.penaltyKind || !s.planConfirmedAt || localDay(s.planConfirmedAt, tz).date > day) return null;
  const [row] = await db.select().from(t.penalties).where(and(eq(t.penalties.userId, userId), eq(t.penalties.day, day)));
  if (row?.doneAt) return { ...row, done: true, welcome: false as const };
  /* coming back after two or more silent days is welcomed, never billed */
  const startOf = sql<Date>`lower(${t.activityInstances.slot})`.mapWith((v: string | Date) => new Date(v));
  const [last] = await db.select({ start: startOf }).from(t.activityInstances)
    .where(and(eq(t.activityInstances.userId, userId), inArray(t.activityInstances.status, ["done", "skipped"]), sql`lower(${t.activityInstances.slot}) < ${dayRange(day, tz).to}`))
    .orderBy(desc(sql`lower(${t.activityInstances.slot})`)).limit(1);
  const lastActive = [last ? localDay(last.start, tz).date : "", localDay(s.planConfirmedAt, tz).date].sort().at(-1)!;
  if (isReturn(lastActive, day)) {
    if (row) await db.delete(t.penalties).where(and(eq(t.penalties.userId, userId), eq(t.penalties.day, day)));
    return { welcome: true as const };
  }
  const items = await instancesBetween(db, userId, dayRange(day, tz).from, dayRange(day, tz).to);
  /* a session moved to Saturday is not a miss yet: it is still owed this week */
  const missed = items.filter((i) => i.status !== "done" && !i.moved).length;
  const heavy = items.some((i) => i.skipReason === "vida_pesada" || i.skipReason === "imprevisto");
  const kind = (row && isPenaltyKind(row.kind) ? row.kind : s.penaltyKind) as PenaltyKind;
  const amount = penaltyFor(missed, kind, heavy);
  if (amount === 0) {
    if (row) await db.delete(t.penalties).where(and(eq(t.penalties.userId, userId), eq(t.penalties.day, day)));
    return null;
  }
  const values = { kind, missed, amount };
  const [saved] = await db.insert(t.penalties).values({ userId, day, ...values }).onConflictDoUpdate({ target: [t.penalties.userId, t.penalties.day], set: values }).returning();
  return { ...saved!, done: false, welcome: false as const };
}

export async function completePenalty(db: Db, userId: string, day: string) {
  const rows = await db.update(t.penalties).set({ doneAt: new Date() }).where(and(eq(t.penalties.userId, userId), eq(t.penalties.day, day), sql`${t.penalties.doneAt} is null`)).returning({ day: t.penalties.day });
  return rows.length > 0;
}

/* ---------------------------------------------------------------- milestones, decisions, parking, pulses */
/** Ticks or unticks a quarterly milestone. A milestone can only be ticked once its quarter has started (owner,
    2026-12-07: the fourth milestone is not "done" in the first month); unticking is always allowed. */
export async function setMilestone(db: Db, userId: string, goalId: string, index: number, done: boolean, today: string): Promise<boolean | "fechado"> {
  if (!Number.isInteger(index) || index < 0 || index > 3) return false;
  if (done) {
    const [g] = await db.select({ startDate: t.goals.startDate }).from(t.goals).where(and(eq(t.goals.id, goalId), eq(t.goals.userId, userId)));
    if (!g?.startDate) return false;
    if (!milestoneOpen(g.startDate, index, today)) return "fechado";
  }
  const r = await db.execute(sql`update goals set milestones_done[${index + 1}] = ${done} where id = ${goalId} and user_id = ${userId} and kind = 'marcos' returning id`);
  return (r.rowCount ?? r.rows?.length ?? 0) > 0;
}

export type Decision = "manter" | "ajustar" | "estacionar" | "retomar";

/** Records what the person decided about a goal. Parking stops its future activities (nothing is deleted, the
    history stays); resuming lets the scheduler fill the week again. */
export async function decideGoal(db: Db, userId: string, goalId: string, decision: Decision, date: string, route: string | null, now = new Date()) {
  return db.transaction(async (tx) => {
    const [g] = await tx.select({ id: t.goals.id }).from(t.goals).where(and(eq(t.goals.id, goalId), eq(t.goals.userId, userId)));
    if (!g) return false;
    await tx.insert(t.goalDecisions).values({ userId, goalId, decidedOn: date, decision, route });
    if (decision === "estacionar") {
      await tx.update(t.goals).set({ parkedAt: now }).where(eq(t.goals.id, goalId));
      const acts = await tx.select({ id: t.activities.id }).from(t.activities).where(and(eq(t.activities.userId, userId), eq(t.activities.goalId, goalId)));
      if (acts.length)
        await tx
          .update(t.activityInstances)
          .set({ status: "cancelled" })
          .where(and(eq(t.activityInstances.userId, userId), eq(t.activityInstances.status, "scheduled"), inArray(t.activityInstances.activityId, acts.map((a) => a.id)), sql`lower(${t.activityInstances.slot}) >= ${now}`));
    }
    if (decision === "retomar") await tx.update(t.goals).set({ parkedAt: null }).where(eq(t.goals.id, goalId));
    return true;
  });
}

export type PulseMoment = "inicio" | "visao" | "mensal";
export async function savePulse(db: Db, userId: string, moment: PulseMoment, value: number) {
  await db.insert(t.pulses).values({ userId, question: "clareza", moment, value });
}

export async function hasPulse(db: Db, userId: string, moment: PulseMoment) {
  const [r] = await db.select({ id: t.pulses.id }).from(t.pulses).where(and(eq(t.pulses.userId, userId), eq(t.pulses.moment, moment))).limit(1);
  return !!r;
}

/* ---------------------------------------------------------------- looking ahead */
/** The next day (from tomorrow, up to a week ahead) that has activities, so an empty or finished today can show
    what comes next. Reads the already scheduled rows (the rolling schedule keeps the next 7 days filled). */
export async function nextDay(db: Db, userId: string, tz: string, now = new Date()) {
  const { date } = localDay(now, tz);
  const rows = await instancesBetween(db, userId, dayRange(addDays(date, 1), tz).from, dayRange(addDays(date, 7), tz).to);
  const first = rows.find((r) => r.status !== "skipped");
  if (!first) return null;
  const day = localDay(first.start, tz).date;
  return { date: day, tomorrow: day === addDays(date, 1), items: rows.filter((r) => localDay(r.start, tz).date === day) };
}

export type MonthDay = { date: string; projected: boolean; items: { id: string; start: Date; title: string; microKey: string | null; status: string; doneVersion: string | null }[] };

/** A calendar month: what happened and what is scheduled come from the database; days beyond the rolling schedule
    (more than a week ahead) are projected from the confirmed week, marked as projected (nothing is written). */
export async function monthView(db: Db, userId: string, month: string | null, now = new Date()) {
  const s = await planSnapshot(db, userId);
  const tz = s.timezone;
  const { date: today } = localDay(now, tz);
  const ym = month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : today.slice(0, 7);
  const first = `${ym}-01`;
  const next = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 1)).toISOString().slice(0, 10);
  const count = Math.round((Date.parse(next) - Date.parse(first)) / 86_400_000);
  const rows = await instancesBetween(db, userId, dayRange(first, tz).from, dayRange(addDays(next, -1), tz).to);
  const horizon = addDays(today, 6);
  const pattern = confirmedPattern(s);
  const days: MonthDay[] = [];
  for (let i = 0; i < count; i++) {
    const d = addDays(first, i);
    if (d > horizon && pattern) {
      const wd = new Date(d + "T12:00:00Z").getUTCDay();
      const placed = pattern.week.days[wd]?.plan.placed ?? [];
      days.push({
        date: d,
        projected: true,
        items: placed.map((p) => {
          const a = pattern.byId.get(p.id)!;
          return { id: `${p.id}:${d}`, start: zonedInstant(d, p.start, tz), title: a.title, microKey: a.microKey, status: "scheduled", doneVersion: null };
        }),
      });
    } else {
      days.push({ date: d, projected: false, items: rows.filter((r) => !r.moved && localDay(r.start, tz).date === d).map((r) => ({ id: r.id, start: r.start, title: r.title, microKey: r.microKey, status: r.status, doneVersion: r.doneVersion })) });
    }
  }
  const prev = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 2, 1)).toISOString().slice(0, 7);
  return { month: ym, today, days, prev, next: next.slice(0, 7), timezone: tz };
}

/* ---------------------------------------------------------------- settings and presence */
export async function setReviewWeekday(db: Db, userId: string, weekday: number) {
  await db.update(t.profiles).set({ reviewWeekday: weekday, updatedAt: new Date() }).where(eq(t.profiles.userId, userId));
}

/** Marks the app as opened, at most once every 10 minutes (one cheap conditional update). */
export async function touchSeen(db: Db, userId: string, now = new Date()) {
  await db
    .update(t.profiles)
    .set({ lastSeenAt: now })
    .where(and(eq(t.profiles.userId, userId), sql`(${t.profiles.lastSeenAt} is null or ${t.profiles.lastSeenAt} < ${new Date(now.getTime() - 600_000).toISOString()}::timestamptz)`));
}

export async function hasReview(db: Db, userId: string, weekStartDate: string): Promise<boolean> {
  const [r] = await db.select({ w: t.weeklyReviews.weekStart }).from(t.weeklyReviews).where(and(eq(t.weeklyReviews.userId, userId), eq(t.weeklyReviews.weekStart, weekStartDate)));
  return !!r;
}

/* ---------------------------------------------------------------- weekly planning (owner, 2026-12-07) */
/** The plans the person made for this week and the ones after it, as sets of chosen activity ids. */
export async function weekPlansFrom(db: Db | Tx, userId: string, fromWeek: string) {
  const rows = await db.select().from(t.weekPlans).where(and(eq(t.weekPlans.userId, userId), gte(t.weekPlans.weekStart, fromWeek)));
  return new Map(rows.map((r) => [r.weekStart, new Set(r.activityIds)]));
}

export async function weekPlanFor(db: Db, userId: string, week: string): Promise<string[] | null> {
  const [r] = await db.select().from(t.weekPlans).where(and(eq(t.weekPlans.userId, userId), eq(t.weekPlans.weekStart, week)));
  return r?.activityIds ?? null;
}

/** Saves the chosen activities for a week. Sessions of that week that were scheduled for activities left out, and
    have not happened yet, are cancelled; the scheduler fills in the chosen ones the next time the app is opened. */
export async function saveWeekPlan(db: Db, userId: string, week: string, ids: string[], now = new Date()) {
  await db.transaction(async (tx) => {
    await tx.insert(t.weekPlans).values({ userId, weekStart: week, activityIds: ids }).onConflictDoUpdate({ target: [t.weekPlans.userId, t.weekPlans.weekStart], set: { activityIds: ids, createdAt: now } });
    const [p] = await tx.select({ tz: t.profiles.timezone }).from(t.profiles).where(eq(t.profiles.userId, userId));
    const tz = p?.tz ?? "America/Sao_Paulo";
    const from = dayRange(week, tz).from, to = dayRange(addDays(week, 6), tz).to;
    const left = ids.length ? notInArray(t.activityInstances.activityId, ids) : sql`true`;
    await tx
      .update(t.activityInstances)
      .set({ status: "cancelled" })
      .where(and(eq(t.activityInstances.userId, userId), eq(t.activityInstances.status, "scheduled"), sql`${t.activityInstances.carriedFrom} is null`, left, sql`lower(${t.activityInstances.slot}) >= greatest(${from.toISOString()}::timestamptz, ${now.toISOString()}::timestamptz)`, sql`lower(${t.activityInstances.slot}) < ${to.toISOString()}::timestamptz`));
  });
}

/* ---------------------------------------------------------------- what is avoided accumulates */
/** Sessions of the current week that were skipped, or left without a record once the check-in window closed, get a
    copy on Saturday at the first free time between waking and sleeping (exercise, food and rest never pile up; a
    "vida pesada" day never carries). Safe to call on every visit: one copy per original (unique index). */
export async function carryOver(db: Db, userId: string, now = new Date()): Promise<number> {
  const s = await planSnapshot(db, userId);
  if (!s.routine) return 0;
  const tz = s.timezone;
  const { date } = localDay(now, tz);
  const start = weekStart(date), last = lastDayOfWeek(date);
  if (date >= last) return 0;
  const rows = await instancesBetween(db, userId, dayRange(start, tz).from, dayRange(addDays(last, -1), tz).to);
  const parked = new Set(s.goals.filter((g) => g.parkedAt).map((g) => g.id));
  const todo = rows.filter((r) => !r.moved && !(r.goalId && parked.has(r.goalId)) && shouldCarry({ day: localDay(r.start, tz).date, status: r.status, microKey: r.microKey, carriedFrom: r.carriedFrom, skipReason: r.skipReason }, date));
  if (!todo.length) return 0;
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
    const sat = await instancesBetween(tx, userId, dayRange(last, tz).from, dayRange(last, tz).to);
    const midnight = zonedInstant(last, 0, tz).getTime();
    const busy: [number, number][] = sat.filter((r) => r.status !== "skipped").map((r) => [(r.start.getTime() - midnight) / 60_000, (r.end.getTime() - midnight) / 60_000]);
    let n = 0;
    for (const r of todo) {
      const at = freeStart(busy, r.durationMin, toMin(s.routine!.sleepEnd), toMin(s.routine!.sleepStart));
      if (at === null) break;
      const st = zonedInstant(last, at, tz), en = zonedInstant(last, at + r.durationMin, tz);
      const ins = await tx.insert(t.activityInstances).values({ userId, activityId: r.activityId, carriedFrom: r.id, slot: `[${st.toISOString()},${en.toISOString()})` }).onConflictDoNothing().returning({ id: t.activityInstances.id });
      if (ins.length) { busy.push([at, at + r.durationMin]); n++; }
    }
    return n;
  });
}

/* ---------------------------------------------------------------- starred goals */
export async function setStarred(db: Db, userId: string, goalId: string, starred: boolean) {
  const rows = await db.update(t.goals).set({ starred }).where(and(eq(t.goals.id, goalId), eq(t.goals.userId, userId))).returning({ id: t.goals.id });
  return rows.length > 0;
}

/** Weekly reviews saved, by the Sunday of the week they were about (for the gold marks of the month view). */
export async function reviewedWeeks(db: Db, userId: string): Promise<Set<string>> {
  const rows = await db.select({ w: t.weeklyReviews.weekStart }).from(t.weeklyReviews).where(eq(t.weeklyReviews.userId, userId));
  return new Set(rows.map((r) => r.w));
}
