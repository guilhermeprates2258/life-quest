/* Data model (R1, R2, R4, R5 and the methodology's MVP tables). Every row that belongs to a person carries `user_id`
   with ON DELETE CASCADE, so "delete my data" (R1.4) is one statement. Rules that protect the person live in the
   database too: the GiST exclusion on activity instances, the append-only XP ledger and the evidence check on
   insights are added in the custom migration `0001_guarantees.sql`. */
import { sql } from "drizzle-orm";
import { boolean, check, customType, date, index, integer, jsonb, pgTable, primaryKey, smallint, text, timestamp, uniqueIndex, uuid, bigserial, real } from "drizzle-orm/pg-core";

const tstzrange = customType<{ data: string; driverData: string }>({ dataType: () => "tstzrange" });

const id = () => uuid("id").primaryKey().defaultRandom();
const userRef = () => uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable(
  "users",
  {
    id: id(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("users_email_lower").on(sql`lower(${t.email})`)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    userId: userRef(),
    /** SHA-256 of the opaque token; the token itself only lives in the person's cookie */
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user").on(t.userId)],
);

export const profiles = pgTable(
  "profiles",
  {
    userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
    displayName: text("display_name"),
    birthYear: smallint("birth_year"),
    agreedAt: timestamp("agreed_at", { withTimezone: true }),
    readiness: text("readiness"),
    onboardingDoneAt: timestamp("onboarding_done_at", { withTimezone: true }),
    /** IANA zone used to turn the weekly plan into real times; taken from the browser at the routine step */
    timezone: text("timezone").notNull().default("America/Sao_Paulo"),
    planConfirmedAt: timestamp("plan_confirmed_at", { withTimezone: true }),
    /** total XP already shown in the game: the next visit announces only what was earned since */
    gameXpSeen: integer("game_xp_seen").notNull().default(0),
    /** how a missed day is compensated the next day: water or steps (the person's choice) */
    penaltyKind: text("penalty_kind"),
    /** the day of the week (0 = Sunday) the weekly review is offered; the person picks it in Eu → Configurações */
    reviewWeekday: smallint("review_weekday").notNull().default(0),
    /** last time the app was opened (throttled); the hero stops searching after 2 days away and the daily
        notification knows how long the person has been gone */
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("profiles_readiness", sql`${t.readiness} is null or ${t.readiness} in ('explorador','decidido','em_movimento','manutencao','retomada')`),
    check("profiles_name_len", sql`${t.displayName} is null or char_length(${t.displayName}) between 2 and 40`),
    check("profiles_review_weekday", sql`${t.reviewWeekday} between 0 and 6`),
  ],
);

export const heroes = pgTable("heroes", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  model: text("model").notNull(),
  name: text("name").notNull(),
  skin: smallint("skin").notNull().default(1),
  hair: text("hair").notNull(),
  hairColor: smallint("hair_color").notNull().default(0),
  eyes: smallint("eyes").notNull().default(0),
  sig: text("sig").notNull().default("#3f8b85"),
  beard: text("beard"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Append-only history of wheels; the latest row is the current snapshot, earlier rows give trajectories. */
export const wheelAssessments = pgTable(
  "wheel_assessments",
  {
    id: id(),
    userId: userRef(),
    scores: smallint("scores").array().notNull(),
    complete: boolean("complete").notNull().default(false),
    /** set when the person confirms the wheel; until then autosaves edit this same row (one row per assessment) */
    finalizedAt: timestamp("finalized_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("wheel_user_created").on(t.userId, t.createdAt),
    check("wheel_complete_no_nulls", sql`not ${t.complete} or array_position(${t.scores}, null) is null`),
    check("wheel_final_complete", sql`${t.finalizedAt} is null or ${t.complete}`),
    check("wheel_24", sql`array_length(${t.scores}, 1) = 24`),
    check("wheel_range", sql`0 <= all(${t.scores}) and 10 >= all(${t.scores})`),
  ],
);

export const importanceMarks = pgTable("importance_marks", { userId: userRef(), microKey: text("micro_key").notNull(), createdAt: createdAt() }, (t) => [primaryKey({ columns: [t.userId, t.microKey] })]);

export const discoverySessions = pgTable("discovery_sessions", {
  id: id(),
  userId: userRef(),
  status: text("status").notNull().default("aberta"),
  /** the wheel the questions were anchored on */
  wheelId: uuid("wheel_id").references(() => wheelAssessments.id, { onDelete: "set null" }),
  startedAt: createdAt(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});

export const discoveryTurns = pgTable(
  "discovery_turns",
  {
    id: id(),
    sessionId: uuid("session_id").notNull().references(() => discoverySessions.id, { onDelete: "cascade" }),
    userId: userRef(),
    position: smallint("position").notNull(),
    step: text("step").notNull(),
    followUp: boolean("follow_up").notNull().default(false),
    question: text("question").notNull(),
    answer: text("answer"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("turn_position").on(t.sessionId, t.position), check("turn_cap", sql`${t.position} between 0 and 14`)],
);

/** Signals extracted by the AI. `evidence` is the person's literal words (≤ 15 words); the code checks it is a
    substring of what they said, the database refuses empty or long quotes. */
export const insights = pgTable(
  "insights",
  {
    id: id(),
    userId: userRef(),
    sessionId: uuid("session_id").references(() => discoverySessions.id, { onDelete: "cascade" }),
    microKey: text("micro_key"),
    component: text("component"),
    valence: text("valence"),
    intensity: smallint("intensity"),
    evidence: text("evidence").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("insights_user").on(t.userId)],
);

/** Safety events keep no text: only that the clinical route was shown. */
export const safetyEvents = pgTable("safety_events", { id: id(), userId: userRef(), level: text("level").notNull(), source: text("source").notNull(), createdAt: createdAt() });

export const routines = pgTable(
  "routines",
  {
    userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
    sleepStart: text("sleep_start").notNull(),
    sleepEnd: text("sleep_end").notNull(),
    workHours: real("work_hours").notNull().default(0),
    workStart: text("work_start"),
    studyHours: real("study_hours").notNull().default(0),
    studyStart: text("study_start"),
    commuteHours: real("commute_hours").notNull().default(0),
    careHours: real("care_hours").notNull().default(0),
    stress: text("stress").notNull().default("medio"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("routine_stress", sql`${t.stress} in ('baixo','medio','alto')`), check("routine_hours", sql`${t.workHours} + ${t.studyHours} + ${t.commuteHours} + ${t.careHours} <= 24`)],
);

export const focusGuard = pgTable("focus_guard", { userId: userRef(), microKey: text("micro_key").notNull(), kind: text("kind").notNull() }, (t) => [primaryKey({ columns: [t.userId, t.microKey, t.kind] }), check("fg_kind", sql`${t.kind} in ('foco','guarda')`)]);

/** The 10 → 5 → 3 → 1 chain; every 1-year goal declares its price and needs a decision before any plan exists. */
export const goals = pgTable(
  "goals",
  {
    id: id(),
    userId: userRef(),
    parentId: uuid("parent_id"),
    horizonYears: smallint("horizon_years").notNull(),
    microKey: text("micro_key"),
    title: text("title").notNull(),
    definitionOfDone: text("definition_of_done"),
    pressuredAxes: text("pressured_axes").array().notNull().default(sql`'{}'::text[]`),
    priceText: text("price_text"),
    priceDecision: text("price_decision").notNull().default("pendente"),
    readiness: text("readiness"),
    /** external, introjected, identified, intrinsic (1..7 each) */
    motives: smallint("motives").array(),
    selfConcordance: smallint("self_concordance"),
    obstacle: text("obstacle"),
    ifThen: text("if_then"),
    estimatedHours: integer("estimated_hours"),
    deadlineWeeks: smallint("deadline_weeks"),
    /** measurable: what is counted, in which unit, where it starts and where it must be at the deadline */
    indicator: text("indicator"),
    unit: text("unit"),
    baseline: real("baseline"),
    target: real("target"),
    startDate: date("start_date"),
    /** what must be true at the end of each quarter (written from the last to the first) */
    quarterNotes: text("quarter_notes").array(),
    /** "numero": an indicator moves from baseline to target; "marcos": four quarterly milestones, for goals that a
        number would distort (relationships, character, work that depends on others) */
    kind: text("kind").notNull().default("numero"),
    milestonesDone: boolean("milestones_done").array(),
    /** parked by the person (priorities changed): its activities stop, nothing is deleted, it can be resumed */
    parkedAt: timestamp("parked_at", { withTimezone: true }),
    /** the goals the person values most: shown first in Semana and Metas (owner, 2026-12-07) */
    starred: boolean("starred").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    check("goal_motives", sql`${t.motives} is null or (cardinality(${t.motives}) = 4 and 1 <= all(${t.motives}) and 7 >= all(${t.motives}))`),
    check("goal_deadline", sql`${t.deadlineWeeks} is null or ${t.deadlineWeeks} between 4 and 520`),
    check("goal_horizon", sql`${t.horizonYears} in (1,3,5,10)`),
    check("goal_price_decision", sql`${t.priceDecision} in ('pendente','aceito','outra_rota')`),
    check("goal_price_required", sql`${t.horizonYears} <> 1 or ${t.priceText} is not null`),
    check("goal_kind", sql`${t.kind} in ('numero','marcos')`),
    check("goal_milestones", sql`${t.kind} <> 'marcos' or (${t.indicator} is null and ${t.startDate} is not null and cardinality(${t.quarterNotes}) = 4 and cardinality(${t.milestonesDone}) = 4)`),
  ],
);

export const activities = pgTable(
  "activities",
  {
    id: id(),
    userId: userRef(),
    goalId: uuid("goal_id").references(() => goals.id, { onDelete: "set null" }),
    microKey: text("micro_key").notNull(),
    title: text("title").notNull(),
    durationMin: smallint("duration_min").notNull(),
    difficulty: text("difficulty").notNull(),
    period: text("period").notNull().default("qualquer"),
    protectsGuard: boolean("protects_guard").notNull().default(false),
    anchor: text("anchor"),
    minimumVersion: text("minimum_version"),
    /** weekdays bitmask, bit 0 = Sunday */
    days: smallint("days").notNull().default(127),
    createdAt: createdAt(),
  },
  (t) => [index("act_user").on(t.userId), check("act_days", sql`${t.days} between 1 and 127`), check("act_duration", sql`${t.durationMin} between 5 and 180`), check("act_difficulty", sql`${t.difficulty} in ('leve','moderada','exigente')`)],
);

export const activityInstances = pgTable(
  "activity_instances",
  {
    id: id(),
    userId: userRef(),
    activityId: uuid("activity_id").notNull().references(() => activities.id, { onDelete: "cascade" }),
    slot: tstzrange("slot").notNull(),
    status: text("status").notNull().default("scheduled"),
    doneAt: timestamp("done_at", { withTimezone: true }),
    /** which version was done: the full one or the 2-minute one (both count for consistency) */
    doneVersion: text("done_version"),
    /** why it was not done, in the person's choice of words (methodology: "O que mais atrapalhou?") */
    skipReason: text("skip_reason"),
    /** set on the copy placed on the last day of the week when a session was skipped or left without a record:
        what is avoided accumulates instead of disappearing (owner, 2026-12-07). One copy per original. */
    carriedFrom: uuid("carried_from"),
  },
  (t) => [
    index("inst_user").on(t.userId),
    uniqueIndex("inst_carried_once").on(t.carriedFrom).where(sql`${t.carriedFrom} is not null`),
    check("inst_status", sql`${t.status} in ('scheduled','done','skipped','cancelled')`),
    check("inst_version", sql`${t.doneVersion} is null or ${t.doneVersion} in ('completa','minima')`),
    check("inst_skip_reason", sql`${t.skipReason} is null or ${t.skipReason} in ('nao_sei_como','nao_consigo','tempo_energia','deixei_depois','esqueci','nao_importante','vida_pesada','imprevisto')`),
  ],
);

/** Append-only: rows are never updated; they disappear only with the account. */
export const xpLedger = pgTable(
  "xp_ledger",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: userRef(),
    amount: integer("amount").notNull(),
    reason: text("reason").notNull(),
    instanceId: uuid("instance_id").references(() => activityInstances.id, { onDelete: "set null" }),
    /** a daily action paid once per day (the unique index below), like an instance is paid once */
    habitId: uuid("habit_id"),
    habitDay: date("habit_day"),
    /** progress rewards (the goal ladder, src/domain/ladder.ts): the goal and the period they were earned for (the
        week's start, the month, the quarter's start, the year's start). No FK: the ledger never changes. */
    goalId: uuid("goal_id"),
    period: date("period"),
    /** a task of the week (src/domain/tasks.ts) is paid at most once, even if it is unmarked and marked again */
    taskId: uuid("task_id"),
    createdAt: createdAt(),
  },
  (t) => [
    index("xp_user").on(t.userId),
    check("xp_reason", sql`${t.reason} in ('atividade','marco','retomada','habito','semana','mes','meta','tarefa')`),
    check("xp_nonneg", sql`${t.amount} >= 0`),
    uniqueIndex("xp_once_per_habit_day").on(t.habitId, t.habitDay).where(sql`${t.habitId} is not null`),
    /* each progress reward is paid once: per goal and period, or per period when it is not about one goal */
    uniqueIndex("xp_once_per_goal_period").on(t.userId, t.reason, t.goalId, t.period).where(sql`${t.goalId} is not null and ${t.period} is not null`),
    uniqueIndex("xp_once_per_period").on(t.userId, t.reason, t.period).where(sql`${t.goalId} is null and ${t.period} is not null`),
    uniqueIndex("xp_once_per_task").on(t.taskId).where(sql`${t.taskId} is not null`),
  ],
);

/** Daily actions: small things that happen on chosen weekdays with no fixed time (drink water, read one page). They
    keep the constancy that a weekly plan alone does not. Water is created for everyone and is every day; the others
    may serve a 1-year goal (then they earn XP) or simply care for the person (they fill the hero's life bar). */
export const habits = pgTable(
  "habits",
  {
    id: id(),
    userId: userRef(),
    title: text("title").notNull(),
    /** optional amount in the person's words: "2 L", "10 páginas" */
    target: text("target"),
    goalId: uuid("goal_id").references(() => goals.id, { onDelete: "set null" }),
    /** weekdays bitmask, bit 0 = Sunday */
    days: smallint("days").notNull().default(127),
    /** "agua" for the base habit everyone has (cannot be removed, always every day) */
    builtin: text("builtin"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("habits_user").on(t.userId),
    uniqueIndex("habits_builtin_once").on(t.userId, t.builtin).where(sql`${t.builtin} is not null`),
    check("habit_days", sql`${t.days} between 1 and 127`),
    check("habit_title_len", sql`char_length(${t.title}) between 2 and 60`),
    check("habit_target_len", sql`${t.target} is null or char_length(${t.target}) <= 30`),
    check("habit_builtin", sql`${t.builtin} is null or (${t.builtin} = 'agua' and ${t.days} = 127)`),
  ],
);

/** One row per daily action done on a local day (the primary key makes a double tap harmless). */
export const habitLogs = pgTable(
  "habit_logs",
  {
    userId: userRef(),
    habitId: uuid("habit_id").notNull().references(() => habits.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    doneAt: timestamp("done_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.habitId, t.day] }), index("habit_logs_user_day").on(t.userId, t.day)],
);

/** The weekly planning: which of the confirmed activities the person chose for a week (Sunday to Saturday). Without
    a row the whole confirmed week applies. Every active goal keeps at least one activity (checked in the code). */
export const weekPlans = pgTable(
  "week_plans",
  {
    userId: userRef(),
    weekStart: date("week_start").notNull(),
    activityIds: uuid("activity_ids").array().notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.weekStart] })],
);

/** Tasks of the week (owner, 2026-12-08): plain errands tied to one area of the wheel, planned on a day of the week
    or for "any day", or written on the day itself. They pay little XP (src/domain/tasks.ts) and count neither for the
    week goal nor for the hero's life. Removing archives the row: the XP already paid stays in the ledger. */
export const tasks = pgTable(
  "tasks",
  {
    id: id(),
    userId: userRef(),
    title: text("title").notNull(),
    microKey: text("micro_key").notNull(),
    /** Sunday of the week the task belongs to */
    weekStart: date("week_start").notNull(),
    /** the planned day, or null for any day of the week */
    day: date("day"),
    /** the local day it was done */
    doneDay: date("done_day"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("tasks_user_week").on(t.userId, t.weekStart),
    check("task_title_len", sql`char_length(${t.title}) between 2 and 60`),
    check("task_week_sunday", sql`extract(dow from ${t.weekStart}) = 0`),
    check("task_day_in_week", sql`${t.day} is null or (${t.day} >= ${t.weekStart} and ${t.day} <= ${t.weekStart} + 6)`),
  ],
);

/** Objectives in 5 and 3 years (owner, 2026-12-08, part 13): what the person wants to have reached on the way to the
    Life Vision, one area of the wheel each. The 1-year horizon is the goals table. Removing one archives it. */
export const objectives = pgTable(
  "objectives",
  {
    id: id(),
    userId: userRef(),
    /** 5 or 3 years */
    horizon: smallint("horizon").notNull(),
    microKey: text("micro_key").notNull(),
    title: text("title").notNull(),
    /** how the person will know it was reached (optional) */
    how: text("how"),
    doneAt: timestamp("done_at", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("objectives_user").on(t.userId, t.horizon),
    check("objective_horizon", sql`${t.horizon} in (3, 5)`),
    check("objective_title_len", sql`char_length(${t.title}) between 3 and 80`),
    check("objective_how_len", sql`${t.how} is null or char_length(${t.how}) <= 80`),
  ],
);

/** Versions of the Life Vision; the latest is current, earlier ones are chapters of the history. */
export const lifeVisions = pgTable(
  "life_visions",
  {
    id: id(),
    userId: userRef(),
    version: smallint("version").notNull(),
    portrait: text("portrait").notNull(),
    /** the declaration: one sentence, shown at the top of the Eu tab */
    statement: text("statement"),
    identities: jsonb("identities").$type<Record<string, string>>().notNull(),
    values: text("values").array().notNull(),
    feared: text("feared"),
    recognition: smallint("recognition").notNull(),
    plausibility: smallint("plausibility").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("vision_user_version").on(t.userId, t.version),
    check("vision_scores", sql`${t.recognition} between 1 and 7 and ${t.plausibility} between 1 and 7`),
    check("vision_values", sql`cardinality(${t.values}) = 3`),
    check("vision_portrait_len", sql`char_length(${t.portrait}) <= 900`),
  ],
);

/** One check-in per local day: the optional one-sentence review ("O que hoje te aproximou de …?"). */
export const checkins = pgTable(
  "checkins",
  {
    userId: userRef(),
    day: date("day").notNull(),
    reflection: text("reflection"),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] }), check("checkin_reflection_len", sql`${t.reflection} is null or char_length(${t.reflection}) <= 280`)],
);

/** Shared fixed-window limiter for sign-in/sign-up (works across server instances). Keys are SHA-256 hashes, so no
    email or IP address is stored in clear. Not personal data of an account: rows expire on their own. */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  windowEnd: timestamp("window_end", { withTimezone: true }).notNull(),
});

/** The weekly review: what was planned and done, and, when a goal stalled, the short diagnosis and the cause the
    person agreed with (methodology: "Como o app descobre a causa"). One per person per week. */
export const weeklyReviews = pgTable(
  "weekly_reviews",
  {
    userId: userRef(),
    /** local date of the Sunday that starts the week */
    weekStart: date("week_start").notNull(),
    planned: smallint("planned").notNull(),
    done: smallint("done").notNull(),
    goalId: uuid("goal_id").references(() => goals.id, { onDelete: "set null" }),
    want: smallint("want"),
    ifEasy: boolean("if_easy"),
    obstacle: text("obstacle"),
    cause: smallint("cause"),
    agreed: boolean("agreed"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.weekStart] }),
    check("review_want", sql`${t.want} is null or ${t.want} between 0 and 10`),
    check("review_cause", sql`${t.cause} is null or ${t.cause} between 1 and 8`),
    check("review_note_len", sql`${t.note} is null or char_length(${t.note}) <= 280`),
  ],
);

/** Readings of a goal's indicator over time: how "na rota" is measured. */
export const goalMeasurements = pgTable(
  "goal_measurements",
  {
    id: id(),
    userId: userRef(),
    goalId: uuid("goal_id").notNull().references(() => goals.id, { onDelete: "cascade" }),
    measuredOn: date("measured_on").notNull(),
    value: real("value").notNull(),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("measure_goal").on(t.goalId, t.measuredOn), check("measure_note_len", sql`${t.note} is null or char_length(${t.note}) <= 280`)],
);

/** The monthly analysis: is the vision still recognised, and a sentence about the month. One per month. */
export const monthlyReviews = pgTable(
  "monthly_reviews",
  {
    userId: userRef(),
    /** first day of the month, local */
    month: date("month").notNull(),
    recognition: smallint("recognition").notNull(),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.month] }), check("monthly_recognition", sql`${t.recognition} between 1 and 7`), check("monthly_note_len", sql`${t.note} is null or char_length(${t.note}) <= 280`)],
);

/** What the person decided about a goal in an analysis (keep, adjust, park, resume): the record of choices that
    the validation of the product needs ("did people decide, or just look?"). */
export const goalDecisions = pgTable(
  "goal_decisions",
  {
    id: id(),
    userId: userRef(),
    goalId: uuid("goal_id").notNull().references(() => goals.id, { onDelete: "cascade" }),
    decidedOn: date("decided_on").notNull(),
    decision: text("decision").notNull(),
    route: text("route"),
    createdAt: createdAt(),
  },
  (t) => [index("goal_decisions_user").on(t.userId), check("goal_decision", sql`${t.decision} in ('manter','ajustar','estacionar','retomar')`)],
);

/** Self-reported outcome, 1–7: how clear the direction of one's life feels. Asked before the first question, after
    the vision and in each monthly analysis — the product's main outcome measure (not usage). */
export const pulses = pgTable(
  "pulses",
  {
    id: id(),
    userId: userRef(),
    question: text("question").notNull(),
    moment: text("moment").notNull(),
    value: smallint("value").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("pulses_user").on(t.userId),
    check("pulse_question", sql`${t.question} in ('clareza')`),
    check("pulse_moment", sql`${t.moment} in ('inicio','visao','mensal')`),
    check("pulse_value", sql`${t.value} between 1 and 7`),
  ],
);

/** Compensation for a missed day, due the next day: water (mL) or steps, capped for safety. */
export const penalties = pgTable(
  "penalties",
  {
    userId: userRef(),
    /** the local day that had missed activities */
    day: date("day").notNull(),
    kind: text("kind").notNull(),
    missed: smallint("missed").notNull(),
    amount: integer("amount").notNull(),
    doneAt: timestamp("done_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.day] }),
    check("penalty_kind", sql`${t.kind} in ('agua','passos')`),
    check("penalty_cap", sql`(${t.kind} = 'agua' and ${t.amount} between 0 and 1000) or (${t.kind} = 'passos' and ${t.amount} between 0 and 6000)`),
  ],
);

/* ---------------------------------------------------------------- notifications */
/** Browser push subscriptions (Web Push). The endpoint belongs to the browser's push service; the keys encrypt the
    message so only that browser can read it. Removed when the person turns notifications off or the service says
    the subscription is gone. */
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: id(),
    userId: userRef(),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("push_user").on(t.userId), check("push_endpoint_https", sql`${t.endpoint} like 'https://%' and char_length(${t.endpoint}) <= 1000`)],
);

/** At most one notification per person per local day (the database refuses a second one). */
export const notificationLog = pgTable(
  "notification_log",
  {
    userId: userRef(),
    day: date("day").notNull(),
    kind: text("kind").notNull(),
    text: text("text").notNull(),
    sent: smallint("sent").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

/** Server-side keys generated on first use (the Web Push VAPID pair); never sent to the browser except the public key. */
export const appKeys = pgTable("app_keys", {
  name: text("name").primaryKey(),
  value: jsonb("value").notNull(),
  createdAt: createdAt(),
});

/* ---------------------------------------------------------------- game */
/** The game's own state (inventory, gold spent, the shop's stock, infusions, scenario). Cosmetic: it never feeds
    back into the plan; size-capped by the database. */
export const gameStates = pgTable(
  "game_states",
  {
    userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
    state: jsonb("state").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("game_state_size", sql`octet_length(${t.state}::text) <= 65536`)],
);

/** What the hero found while the person was away (keys and chests). Created by the server, claimed by the game. */
export const gameFinds = pgTable(
  "game_finds",
  {
    id: id(),
    userId: userRef(),
    kind: text("kind").notNull(),
    /** the 8-hour search window the find belongs to: one find per window at most */
    window: integer("window").notNull(),
    foundAt: timestamp("found_at", { withTimezone: true }).notNull(),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("game_finds_window").on(t.userId, t.window), check("game_find_kind", sql`${t.kind} in ('bau','chave')`)],
);
