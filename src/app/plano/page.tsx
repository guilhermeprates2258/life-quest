import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth/session";
import { db } from "@/db/client";
import { listInsights, listTurns, onboardingSnapshot, openDiscovery } from "@/db/repo";
import { planSnapshot } from "@/db/plan-repo";
import { PLAN_STEPS, checkWeek, planStep, visionSeed, weeklyHours } from "@/domain/plan";
import { focusCandidates } from "@/domain/wheel";
import { capacity } from "@/domain/capacity";
import { VisionStep, FocusStep, RoutineStep, GoalStep, WeekStep } from "./steps";

export const metadata = { title: "Seu plano · Life Quest" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ editar?: string }> }) {
  const u = await requireUser();
  const o = await onboardingSnapshot(db(), u.userId);
  if (!o.discoveryDone) redirect("/jornada");
  const s = await planSnapshot(db(), u.userId);
  const { editar } = await searchParams;
  let step = planStep(s);
  /* after the plan is confirmed, the week can be reopened; nothing scheduled changes until it is confirmed again */
  if (step === "pronto" && editar === "semana") step = "semana";
  if (step === "pronto") redirect("/hoje");
  const idx = PLAN_STEPS.findIndex((x) => x.key === step);
  const scores = (o.scores ?? []) as number[];

  let body: React.ReactNode = null;
  if (step === "visao") {
    const sess = await openDiscovery(db(), u.userId);
    const turns = await listTurns(db(), u.userId, sess.id);
    const quotes = (await listInsights(db(), u.userId)).map((i) => i.evidence).slice(0, 8);
    body = <VisionStep seed={visionSeed(turns)} quotes={quotes} />;
  } else if (step === "foco") {
    body = <FocusStep scores={scores} suggested={focusCandidates(scores, o.importance ?? []).slice(0, 3)} important={[...(o.importance ?? [])]} initialFocus={s.focus} initialGuard={s.guard} />;
  } else if (step === "rotina") {
    body = <RoutineStep initial={s.routine} />;
  } else if (step === "metas") {
    const pending = s.focus.find((k) => !s.goals.some((g) => g.microKey === k && g.priceDecision === "aceito"))!;
    const existing = s.goals.find((g) => g.microKey === pending) ?? null;
    body = (
      <GoalStep
        key={pending}
        microKey={pending}
        position={s.focus.indexOf(pending) + 1}
        total={s.focus.length}
        routine={s.routine!}
        guardCount={s.guard.length}
        existing={existing && { title: existing.title, definitionOfDone: existing.definitionOfDone ?? "", priceText: existing.priceText ?? "", pressuredAxes: existing.pressuredAxes, priceDecision: existing.priceDecision, motives: existing.motives ?? null, obstacle: existing.obstacle ?? "", ifThen: existing.ifThen ?? "", estimatedHours: existing.estimatedHours ?? 40, deadlineWeeks: existing.deadlineWeeks ?? 24 }}
        visionValues={s.vision?.values ?? []}
      />
    );
  } else if (step === "semana") {
    const acts = s.activities.map((a) => ({ ...a, period: a.period as "manha" | "tarde" | "noite" | "qualquer", difficulty: a.difficulty as "leve" | "moderada" | "exigente", anchor: a.anchor ?? "", minimumVersion: a.minimumVersion ?? "" }));
    const week = checkWeek(acts, s.routine!, s.guard);
    body = (
      <WeekStep
        focus={s.focus}
        guard={s.guard}
        goals={s.goals.filter((g) => g.priceDecision === "aceito").map((g) => ({ microKey: g.microKey, title: g.title, ifThen: g.ifThen }))}
        activities={acts.map((a) => ({ id: a.id, microKey: a.microKey, title: a.title, durationMin: a.durationMin, period: a.period, days: a.days, anchor: a.anchor, minimumVersion: a.minimumVersion, protectsGuard: a.protectsGuard, difficulty: a.difficulty }))}
        week={{ ok: week.ok, leftOut: week.leftOut, guards: week.guards, days: week.days.map((d) => ({ day: d.day, used: d.plan.usedMin, ceiling: d.plan.capacity.ceilingMin, placed: d.plan.placed.map((p) => ({ id: p.id, start: p.start })) })) }}
        ceilingMin={capacity(s.routine!).ceilingMin}
        weeklyHours={weeklyHours(s.routine!)}
        editing={editar === "semana"}
      />
    );
  }

  return (
    <main className="shell">
      <div className="top">
        <span className="brand">LIFE QUEST</span>
        <Link className="small" href="/conta">Conta</Link>
      </div>
      <ol className="steps" aria-label={`Plano, etapa ${idx + 1} de ${PLAN_STEPS.length}: ${PLAN_STEPS[idx]?.label}`}>
        {PLAN_STEPS.map((x, i) => <li key={x.key} data-st={i < idx ? "done" : i === idx ? "now" : "next"} />)}
      </ol>
      <span className="kicker">Plano · {idx + 1} de {PLAN_STEPS.length} · {PLAN_STEPS[idx]?.label}</span>
      {body}
    </main>
  );
}
