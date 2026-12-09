/* From the Discovery to the week: Life Vision, focus and guard line, real routine, 1-year goals with a price, and the
   weekly plan (methodology: "Como construir a Life Vision", mechanisms 2–4; prototype spec §5–§8).
   Everything here is a rule the code enforces; the AI may only propose text that then passes these checks. */
import { AXIS_KEYS, type AxisKey, isMicroKey, microByKey } from "./taxonomy";
import { MAX_FOCUS, MAX_GUARD } from "./wheel";
import { capacity, checkGuards, planDay, toMin, type ActivityRequest, type DayPlan, type Period, type Routine, type Stress } from "./capacity";
import { selfConcordance, viability, type Motives } from "./motivation";
import type { Difficulty } from "./progression";
import { anchorPhrase, inSentence, tidy } from "./text";

type Check<T = object> = ({ ok: true } & T) | { ok: false; field: string; message: string };
const clean = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();
const fail = (field: string, message: string) => ({ ok: false as const, field, message });

/* ------------------------------------------------------------------ Life Vision */
export const VISION_LIMITS = { portraitMin: 40, portraitMax: 900, identityMin: 8, identityMax: 200, valueMin: 2, valueMax: 40, total: 1700 } as const;
/** Approval needs the person to recognise herself (≥ 5 of 7) and to believe it is possible (≥ 5 of 7). */
export const VISION_APPROVAL_MIN = 5;
/** Labels of the four vision sentences (one per axis, 5 years ahead, in the person's own words). */
export const IDENTITY_PREFIX: Record<AxisKey, string> = {
  SAUDE: "Saúde, em 5 anos",
  RELACOES: "Relações, em 5 anos",
  PESSOAL: "Desenvolvimento pessoal, em 5 anos",
  PROFISSIONAL: "Desenvolvimento profissional, em 5 anos",
};
export const VISION_YEARS = 5;

export interface VisionDraft {
  /** the declaration: one sentence the person can say out loud ("Em 5 anos, eu…") */
  statement: string;
  portrait: string;
  identities: Record<AxisKey, string>;
  values: string[];
  feared: string | null;
  recognition: number;
  plausibility: number;
}

export function sentenceCount(text: string): number {
  return clean(text).split(/(?<=[.!?…])\s+/).filter((s) => /\p{L}/u.test(s)).length;
}

/** Seven criteria (methodology). "Her words" holds because every field starts from her own answers and she edits it;
    "vivid", "continuous" and "autonomous" are judged by her through the recognition score. The code checks the rest. */
export function validateVision(input: unknown): Check<{ vision: VisionDraft }> {
  const d = (input ?? {}) as Partial<Record<keyof VisionDraft, unknown>>;
  const statement = clean(d.statement);
  if (statement.length < 20 || statement.length > 220) return fail("statement", "Escreva sua declaração em uma frase (20 a 220 caracteres): quem você é e como vive em 5 anos.");
  if (sentenceCount(statement) > 2) return fail("statement", "A declaração é uma frase só, para você conseguir dizer em voz alta.");
  const portrait = clean(d.portrait);
  if (portrait.length < VISION_LIMITS.portraitMin) return fail("portrait", "Descreva o dia comum com um pouco mais de detalhe: lugar, hora, pessoas, o que você faz.");
  if (portrait.length > VISION_LIMITS.portraitMax) return fail("portrait", "Deixe o retrato mais curto: ele precisa caber numa tela.");
  const n = sentenceCount(portrait);
  if (n < 2 || n > 8) return fail("portrait", "Use de 2 a 8 frases no retrato.");
  const ids = (d.identities ?? {}) as Record<string, unknown>;
  const identities = {} as Record<AxisKey, string>;
  for (const a of AXIS_KEYS) {
    const v = clean(ids[a]);
    if (v.length < VISION_LIMITS.identityMin || v.length > VISION_LIMITS.identityMax) return fail(`identity.${a}`, "Escreva uma frase para cada eixo (os quatro aparecem na visão), até 200 caracteres.");
    identities[a] = v;
  }
  const values = Array.isArray(d.values) ? d.values.map(clean).filter(Boolean) : [];
  if (values.length !== 3) return fail("values", "Escreva três valores-bússola.");
  if (values.some((v) => v.length < VISION_LIMITS.valueMin || v.length > VISION_LIMITS.valueMax)) return fail("values", "Cada valor cabe em poucas palavras.");
  if (new Set(values.map((v) => v.toLowerCase())).size !== 3) return fail("values", "Os três valores precisam ser diferentes.");
  const feared = clean(d.feared) || null;
  if (feared && feared.length > 400) return fail("feared", "Deixe o eu temido em até 400 caracteres.");
  const total = portrait.length + Object.values(identities).join("").length + values.join("").length;
  if (total > VISION_LIMITS.total) return fail("portrait", "A visão ficou longa demais para uma tela. Encurte o retrato ou as frases.");
  const recognition = Number(d.recognition), plausibility = Number(d.plausibility);
  if (![recognition, plausibility].every((v) => Number.isInteger(v) && v >= 1 && v <= 7)) return fail("recognition", "Responda as duas notas de 1 a 7.");
  if (recognition < VISION_APPROVAL_MIN) return fail("recognition", "O que está estranho? Reescreva só esse trecho e avalie de novo.");
  if (plausibility < VISION_APPROVAL_MIN) return fail("plausibility", "Se não parece possível, deixe o retrato mais próximo de hoje e avalie de novo.");
  /* stored tidy: the vision is read back at the top of Eu and Metas (owner, 2026-12-08: no grammar slips) */
  const tidyIds = Object.fromEntries(Object.entries(identities).map(([k, v]) => [k, tidy(v)])) as Record<AxisKey, string>;
  return { ok: true, vision: { statement: tidy(statement), portrait: tidy(portrait), identities: tidyIds, values: values.map((v) => tidy(v, "titulo")), feared: feared ? tidy(feared) : null, recognition, plausibility } };
}

/** Starting material for the Vision Builder, taken only from what the person wrote in the Discovery: the four
    5-year answers become the sentence of each axis and, together, the portrait; values come from the peak moment,
    its "why" and the legacy answer. */
export function visionSeed(turns: readonly { step: string; answer: string | null; followUp?: boolean }[]): { portrait: string; values: string[]; feared: string; identities: Record<AxisKey, string> } {
  const by = (step: string) => turns.filter((t) => t.step === step && t.answer && !/^n[ãa]o sei\b/i.test(t.answer.trim())).map((t) => clean(t.answer));
  const values = [...by("valores"), ...by("legado")]
    .join(", ")
    .split(/[,;.]|\be\b/)
    .map(clean)
    .filter((v) => v.length >= 3 && v.length <= 40)
    .slice(0, 3);
  const steps: Record<AxisKey, string> = { SAUDE: "visao_saude", RELACOES: "visao_relacoes", PESSOAL: "visao_pessoal", PROFISSIONAL: "visao_profissional" };
  const identities = Object.fromEntries(AXIS_KEYS.map((a) => [a, by(steps[a]).join(" ").slice(0, VISION_LIMITS.identityMax)])) as Record<AxisKey, string>;
  const portrait = AXIS_KEYS.map((a) => by(steps[a])[0] ?? "")
    .filter(Boolean)
    .map((x) => (/[.!?]$/.test(x) ? x : x + "."))
    .join(" ")
    .slice(0, VISION_LIMITS.portraitMax);
  return { portrait, values, feared: by("eu_temido").join(" ").slice(0, 400), identities };
}

/* ------------------------------------------------------------------ Focus and guard line */
export function validateFocusGuard(focusIn: unknown, guardIn: unknown): Check<{ focus: string[]; guard: string[] }> {
  const focus = Array.isArray(focusIn) ? focusIn.map(String) : [];
  const guard = Array.isArray(guardIn) ? guardIn.map(String) : [];
  if (![...focus, ...guard].every(isMicroKey)) return fail("focus", "Área desconhecida.");
  if (new Set(focus).size !== focus.length || new Set(guard).size !== guard.length) return fail("focus", "Área repetida.");
  if (focus.length < 1 || focus.length > MAX_FOCUS) return fail("focus", `Escolha de 1 a ${MAX_FOCUS} áreas de foco.`);
  if (guard.length < 1 || guard.length > MAX_GUARD) return fail("guard", `Escolha de 1 a ${MAX_GUARD} áreas que você não vai sacrificar.`);
  if (focus.some((k) => guard.includes(k))) return fail("guard", "Uma área não pode ser foco e guarda ao mesmo tempo.");
  return { ok: true, focus, guard };
}

/* ------------------------------------------------------------------ Routine */
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export function validateRoutine(input: unknown): Check<{ routine: Routine }> {
  const d = (input ?? {}) as Record<string, unknown>;
  const sleepStart = clean(d.sleepStart), sleepEnd = clean(d.sleepEnd);
  if (!HHMM.test(sleepStart) || !HHMM.test(sleepEnd)) return fail("sleep", "Informe a hora de dormir e de acordar.");
  const hours = (k: string) => {
    const v = Number(d[k] ?? 0);
    return Number.isFinite(v) && v >= 0 && v <= 16 ? Math.round(v * 4) / 4 : NaN;
  };
  const workHours = hours("workHours"), studyHours = hours("studyHours"), commuteHours = hours("commuteHours"), careHours = hours("careHours");
  if ([workHours, studyHours, commuteHours, careHours].some(Number.isNaN)) return fail("hours", "Use horas entre 0 e 16.");
  const opt = (k: string) => {
    const v = clean(d[k]);
    return v ? v : undefined;
  };
  const workStart = opt("workStart"), studyStart = opt("studyStart");
  if ((workStart && !HHMM.test(workStart)) || (studyStart && !HHMM.test(studyStart))) return fail("hours", "Horário inválido.");
  const stress = d.stress as Stress;
  if (!["baixo", "medio", "alto"].includes(stress)) return fail("stress", "Escolha o nível de estresse.");
  const routine: Routine = { sleepStart, sleepEnd, workHours, studyHours, commuteHours, careHours, stress, ...(workStart ? { workStart } : {}), ...(studyStart ? { studyStart } : {}) };
  const c = capacity(routine);
  if (c.sleepH < 3 || c.sleepH > 14) return fail("sleep", "Confira os horários de sono (entre 3 e 14 horas).");
  if (c.committedH > 24) return fail("hours", "A soma passa de 24 horas. Confira os números.");
  /* with no room for even one 15-minute step the week could never be confirmed; say so now, not at the last step */
  if (c.ceilingMin < 15) return fail("hours", "Com essa rotina não sobra tempo para o plano. Se os números estão certos, o primeiro passo é abrir espaço: reduza uma das horas, nem que seja meia hora.");
  return { ok: true, routine };
}

/** Hours per week the plan may use (h_semana in the viability formula). */
export function weeklyHours(r: Routine): number {
  return (capacity(r).ceilingMin * 7) / 60;
}

/* ------------------------------------------------------------------ 1-year goals with a price */
export const PRICE_DECISIONS = ["aceito", "outra_rota"] as const;
export type PriceDecision = (typeof PRICE_DECISIONS)[number];

export interface GoalDraft {
  microKey: string;
  title: string;
  definitionOfDone: string;
  motives: Motives;
  priceText: string;
  pressuredAxes: AxisKey[];
  priceDecision: PriceDecision;
  obstacle: string;
  ifThen: string;
  estimatedHours: number;
  deadlineWeeks: number;
  /** "numero" moves an indicator; "marcos" is followed by four quarterly milestones */
  kind: GoalKind;
  indicator: string | null;
  unit: string | null;
  baseline: number | null;
  target: number | null;
  quarterNotes: string[];
}
export type GoalKind = "numero" | "marcos";

export function validateGoal(input: unknown, focusKeys: readonly string[]): Check<{ goal: GoalDraft; selfConcordance: number }> {
  const d = (input ?? {}) as Record<string, unknown>;
  const microKey = String(d.microKey ?? "");
  if (!focusKeys.includes(microKey)) return fail("microKey", "A meta precisa ser de uma área de foco.");
  /* stored tidy (owner, 2026-12-08: free text must not keep grammar slips) */
  const title = tidy(clean(d.title), "titulo"), definitionOfDone = tidy(clean(d.definitionOfDone)), priceText = tidy(clean(d.priceText)), obstacle = tidy(clean(d.obstacle)), ifThen = tidy(clean(d.ifThen));
  if (title.length < 4 || title.length > 120) return fail("title", "Escreva a meta em até 120 caracteres.");
  if (definitionOfDone.length < 4 || definitionOfDone.length > 200) return fail("definitionOfDone", "Como você vai saber que chegou? Até 200 caracteres.");
  const m = (d.motives ?? {}) as Record<string, unknown>;
  const motives = { external: Number(m.external), introjected: Number(m.introjected), identified: Number(m.identified), intrinsic: Number(m.intrinsic) };
  if (!Object.values(motives).every((v) => Number.isInteger(v) && v >= 1 && v <= 7)) return fail("motives", "Responda os quatro motivos de 1 a 7.");
  if (priceText.length < 4 || priceText.length > 300) return fail("priceText", "Nenhuma meta existe sem preço: o que ela vai custar nas outras áreas?");
  const pressuredAxes = Array.isArray(d.pressuredAxes) ? [...new Set(d.pressuredAxes.map(String))] : [];
  if (!pressuredAxes.every((a) => (AXIS_KEYS as string[]).includes(a))) return fail("pressuredAxes", "Eixo desconhecido.");
  const priceDecision = d.priceDecision as PriceDecision;
  if (!PRICE_DECISIONS.includes(priceDecision)) return fail("priceDecision", "Diga se aceita esse preço ou se quer outra rota.");
  if (obstacle.length < 4 || obstacle.length > 200) return fail("obstacle", "Qual obstáculo em você pode atrapalhar? Até 200 caracteres.");
  /* the screen already frames it ("Se isso acontecer, então eu…"): the person writes the action, in her words */
  if (ifThen.length < 8 || ifThen.length > 240) return fail("ifThen", "Escreva o que você vai fazer quando o obstáculo aparecer.");
  const estimatedHours = Number(d.estimatedHours), deadlineWeeks = d.deadlineWeeks === undefined ? 52 : Number(d.deadlineWeeks);
  if (!Number.isFinite(estimatedHours) || estimatedHours < 1 || estimatedHours > 2000) return fail("estimatedHours", "Estime as horas totais (1 a 2000).");
  if (!Number.isInteger(deadlineWeeks) || deadlineWeeks < 4 || deadlineWeeks > 52) return fail("deadlineWeeks", "Uma meta de 1 ano tem prazo de 4 a 52 semanas.");
  const quarterNotes = Array.isArray(d.quarterNotes) ? d.quarterNotes.slice(0, 4).map((x) => tidy(clean(x), "titulo").slice(0, 120)) : [];
  const base = { microKey, title, definitionOfDone, motives, priceText, pressuredAxes: pressuredAxes as AxisKey[], priceDecision, obstacle, ifThen, estimatedHours: Math.round(estimatedHours), deadlineWeeks };
  /* milestones: for what a number would distort (being present, a character trait, work that depends on others),
     the year is followed by four things that must be true at the end of each quarter */
  if (d.kind === "marcos") {
    if (quarterNotes.length !== 4 || quarterNotes.some((n) => n.length < 3)) return fail("quarterNotes", "Escreva os quatro marcos: o que vai estar pronto ao fim de cada trimestre.");
    return { ok: true, goal: { ...base, kind: "marcos", indicator: null, unit: null, baseline: null, target: null, quarterNotes }, selfConcordance: selfConcordance(motives) };
  }
  /* measurable: a number that moves from today's value to the target, so every level of the cascade has a number */
  /* the indicator is read inside sentences ("Quanto está hoje: km corridos?"), so it starts in lowercase */
  const indicator = inSentence(tidy(clean(d.indicator), "titulo")), unit = clean(d.unit);
  if (indicator.length < 3 || indicator.length > 60) return fail("indicator", "O que você vai medir? Ex.: km corridos sem parar, projetos publicados, reais guardados.");
  if (unit.length < 1 || unit.length > 20) return fail("unit", "Em que unidade? Ex.: km, projetos, R$, livros.");
  const num = (v: unknown) => (typeof v === "string" ? Number(v.replace(",", ".")) : Number(v));
  const baseline = num(d.baseline), target = num(d.target);
  if (!Number.isFinite(baseline) || Math.abs(baseline) > 1e9) return fail("baseline", "Quanto é hoje? Use um número (pode ser 0).");
  if (!Number.isFinite(target) || Math.abs(target) > 1e9) return fail("target", "Quanto quer em 1 ano? Use um número.");
  if (target === baseline) return fail("target", "O alvo precisa ser diferente de hoje; senão não há caminho a medir.");
  return {
    ok: true,
    goal: { ...base, kind: "numero", indicator, unit, baseline, target, quarterNotes },
    selfConcordance: selfConcordance(motives),
  };
}

/** Realism check for one goal, with the focus hours split evenly across the focus goals (the guard line is reserved
    first: one short session a week per guard area). */
export function goalViability(r: Routine, goalCount: number, guardCount: number, g: Pick<GoalDraft, "estimatedHours" | "deadlineWeeks">) {
  const guardReserve = guardCount * 0.5;
  const hoursPerWeek = Math.max(0, weeklyHours(r) - guardReserve);
  return { hoursPerWeek, ...viability({ hoursPerWeek, goalShare: 1 / Math.max(1, goalCount), weeks: g.deadlineWeeks, estimatedHours: g.estimatedHours }) };
}

/** The plan is generated only after every focus area has a goal whose price was accepted. */
export function goalsReady(focusKeys: readonly string[], goals: readonly { microKey: string | null; priceDecision: string; indicator?: string | null; kind?: string }[]): boolean {
  /* every focus area needs an accepted goal that can be followed: a number or four milestones (goals saved before
     either existed must be completed); a parked goal still holds its area */
  return focusKeys.length > 0 && focusKeys.every((k) => goals.some((g) => g.microKey === k && g.priceDecision === "aceito" && (g.kind === "marcos" || (g.indicator !== null && g.indicator !== ""))));
}

/** A new goal after the plan (owner, 2026-12-07: "não tem nenhum lugar em que eu possa cadastrar minhas metas").
    The focus limit stays (at most MAX_FOCUS active goals: fewer goals, more of each done); a parked goal's area can
    give its place. Returns the focus list the new goal needs, or why it cannot be created now. */
export function newGoalRoom(s: { focus: readonly string[]; guard: readonly string[]; goals: readonly { microKey: string | null; priceDecision: string; parkedAt?: unknown }[] }, key: string): { focus: string[]; guard: string[] } | { error: string } {
  if (!isMicroKey(key)) return { error: "Área desconhecida." };
  const here = s.goals.filter((g) => g.microKey === key && g.priceDecision === "aceito");
  if (here.some((g) => !g.parkedAt)) return { error: "Esta área já tem uma meta ativa." };
  if (here.length) return { error: "Esta área tem uma meta estacionada: retome-a em Metas." };
  const guard = s.guard.filter((k) => k !== key);
  if (!guard.length) return { error: "Esta é a sua única área de guarda. Escolha outra área para a meta." };
  if (s.focus.includes(key)) return { focus: [...s.focus], guard };
  if (s.focus.length < MAX_FOCUS) return { focus: [...s.focus, key], guard };
  const parked = s.focus.find((k) => s.goals.some((g) => g.microKey === k && g.parkedAt));
  if (parked) return { focus: s.focus.map((k) => (k === parked ? key : k)), guard };
  return { error: `Você já tem ${MAX_FOCUS} metas ativas. Para começar outra, estacione uma delas em Metas: menos metas, mais de cada uma feita.` };
}

/* ------------------------------------------------------------------ Weekly plan */
export const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;
export interface ActivityDraft {
  microKey: string;
  goalId: string | null;
  title: string;
  durationMin: number;
  difficulty: Difficulty;
  period: Period;
  /** bitmask, bit 0 = Sunday */
  days: number;
  anchor: string;
  minimumVersion: string;
  protectsGuard: boolean;
}

export function dayList(mask: number): number[] {
  return [0, 1, 2, 3, 4, 5, 6].filter((d) => mask & (1 << d));
}

export function validateActivity(input: unknown, ctx: { focus: readonly string[]; guard: readonly string[]; goals: readonly { id: string; microKey: string | null }[] }): Check<{ activity: ActivityDraft }> {
  const d = (input ?? {}) as Record<string, unknown>;
  const microKey = String(d.microKey ?? "");
  const isGuard = ctx.guard.includes(microKey);
  if (!ctx.focus.includes(microKey) && !isGuard) return fail("microKey", "A atividade precisa servir a uma área de foco ou de guarda.");
  const goal = ctx.goals.find((g) => g.microKey === microKey) ?? null;
  const title = clean(d.title), anchor = clean(d.anchor), minimumVersion = clean(d.minimumVersion);
  if (title.length < 3 || title.length > 80) return fail("title", "Dê um nome curto à atividade.");
  const durationMin = Number(d.durationMin);
  if (!Number.isInteger(durationMin) || durationMin < 15 || durationMin > 90 || durationMin % 5) return fail("durationMin", "Duração de 15 a 90 minutos.");
  const difficulty = d.difficulty as Difficulty;
  if (!["leve", "moderada", "exigente"].includes(difficulty)) return fail("difficulty", "Escolha a dificuldade.");
  const period = d.period as Period;
  if (!["manha", "tarde", "noite", "qualquer"].includes(period)) return fail("period", "Escolha o período.");
  const days = Number(d.days);
  if (!Number.isInteger(days) || days < 1 || days > 127) return fail("days", "Escolha pelo menos um dia.");
  if (anchor.length < 4 || anchor.length > 80) return fail("anchor", "Escolha o momento do dia em que ela acontece, como \"Depois do almoço\".");
  if (minimumVersion.length < 3 || minimumVersion.length > 80) return fail("minimumVersion", "Qual é a versão de 2 minutos para os dias difíceis?");
  return { ok: true, activity: { microKey, goalId: goal?.id ?? null, title: tidy(title, "titulo"), durationMin, difficulty, period, days, anchor: anchorPhrase(anchor.replace(/^depois de\s+/i, "")) ?? anchor, minimumVersion: tidy(minimumVersion, "titulo"), protectsGuard: isGuard } };
}

export interface WeekCheck {
  days: { day: number; plan: DayPlan }[];
  guards: { micro: string; protected: boolean }[];
  /** activities that have no free window on at least one of their days */
  leftOut: string[];
  /** days planned past the recommended daily ceiling: allowed, with a warning (owner, 2026-12-08, part 8) */
  overDays: { day: number; overMin: number }[];
  ok: boolean;
}

/** Runs the scheduler for each weekday and the guard check. The plan is confirmed when every guard area has an
    activity and every activity found a free window. Going past the daily ceiling is allowed and shown as a warning
    (owner, 2026-12-08, part 8: "ele não permite que eu passe do tempo"); overlapping or impossible times are not. */
export function checkWeek(acts: readonly (ActivityDraft & { id: string })[], r: Routine, guardKeys: readonly string[]): WeekCheck {
  const days = [0, 1, 2, 3, 4, 5, 6].map((day) => {
    const reqs: ActivityRequest[] = acts.filter((a) => a.days & (1 << day)).map((a) => ({ id: a.id, durationMin: a.durationMin, period: a.period, protectsGuard: a.protectsGuard }));
    return { day, plan: planDay(reqs, r, { allowOver: true }) };
  });
  const leftOut = [...new Set(days.flatMap((d) => d.plan.leftOut.map((l) => l.activity.id)))];
  const guards = checkGuards(acts.map((a) => ({ micro: a.microKey })), guardKeys);
  const overDays = days.map((d) => ({ day: d.day, overMin: d.plan.usedMin - d.plan.capacity.ceilingMin })).filter((d) => d.overMin > 0);
  return { days, guards, leftOut, overDays, ok: acts.length > 0 && leftOut.length === 0 && guards.every((g) => g.protected) };
}

export function microLabel(key: string): string {
  return microByKey(key)?.display ?? key;
}

/* ------------------------------------------------------------------ Dates in the person's time zone */
export function isTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz.length <= 64;
  } catch {
    return false;
  }
}

/** Local calendar date (YYYY-MM-DD) and weekday of an instant in a time zone. */
export function localDay(at: Date, tz: string): { date: string; weekday: number } {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" }).formatToParts(at);
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday")) };
}

/** The UTC instant of a local wall-clock time (minutes from midnight) on a local date in a time zone. */
export function zonedInstant(date: string, minutes: number, tz: string): Date {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const guess = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
  /* offset of the zone at that moment, applied twice to settle DST edges */
  const offsetAt = (t: number) => {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(t));
    const g = (k: string) => Number(p.find((x) => x.type === k)?.value);
    return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second")) - t;
  };
  let t = guess - offsetAt(guess);
  t = guess - offsetAt(t);
  return new Date(t);
}

export function addDays(date: string, n: number): string {
  const t = Date.parse(date + "T00:00:00Z") + n * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

export { toMin };

/* ------------------------------------------------------------------ Plan steps (resume where the person stopped) */
export const PLAN_STEPS = [
  { key: "visao", label: "Visão" },
  { key: "foco", label: "Foco e guarda" },
  { key: "rotina", label: "Rotina" },
  { key: "metas", label: "Metas" },
  { key: "compensacao", label: "Compensação" },
  { key: "semana", label: "Semana" },
] as const;
export type PlanStep = (typeof PLAN_STEPS)[number]["key"] | "pronto";

export function planStep(s: { vision: unknown; focus: readonly string[]; guard: readonly string[]; routine: unknown; goals: readonly { microKey: string | null; priceDecision: string; indicator?: string | null; kind?: string }[]; planConfirmedAt: unknown; penaltyKind?: string | null }): PlanStep {
  if (!s.vision) return "visao";
  if (!s.focus.length || !s.guard.length) return "foco";
  if (!s.routine) return "rotina";
  if (!goalsReady(s.focus, s.goals)) return "metas";
  if (!s.penaltyKind) return "compensacao";
  if (!s.planConfirmedAt) return "semana";
  return "pronto";
}

/** Turns the checked week into real instants for the next 7 local days, starting today; slots already past are skipped. */
export function weekSlots(week: WeekCheck, today: string, tz: string, now: Date): { activityId: string; start: Date; end: Date }[] {
  const out: { activityId: string; start: Date; end: Date }[] = [];
  const todayWeekday = new Date(today + "T12:00:00Z").getUTCDay();
  for (let i = 0; i < 7; i++) {
    const date = addDays(today, i);
    const weekday = (todayWeekday + i) % 7;
    for (const p of week.days[weekday]?.plan.placed ?? []) {
      const start = zonedInstant(date, p.start, tz), end = zonedInstant(date, p.end, tz);
      if (start > now) out.push({ activityId: p.id, start, end });
    }
  }
  return out;
}
