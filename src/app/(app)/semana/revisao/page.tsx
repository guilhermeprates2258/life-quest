import { db } from "@/db/client";
import { dayRange, instancesBetween, weekPlanFor, weekView } from "@/db/plan-repo";
import { reviewTarget, stalled, weekMessage } from "@/domain/review";
import { addDays, localDay, microLabel, WEEKDAYS } from "@/domain/plan";
import { accumulates, planWeekFor } from "@/domain/daily";
import { loopUser } from "../../guard";
import { ReviewForm, type PlanGoal } from "./form";
import { tasksOfWeek } from "@/db/task-repo";
import { TaskSection } from "@/components/Tasks";
import { taskItems } from "../../task-items";

export const metadata = { title: "Revisão da semana · Life Quest" };
export const dynamic = "force-dynamic";

/* The weekly review looks back with the real numbers, then plans the next week: which activities of each goal enter
   it. Activities that keep being postponed are flagged (owner, 2026-12-07). */
export default async function Page({ searchParams }: { searchParams: Promise<{ so?: string }> }) {
  const { u, s } = await loopUser();
  const onlyPlan = (await searchParams).so === "planejar";
  const today = localDay(new Date(), s.timezone).date;
  const target = reviewTarget(today, s.reviewWeekday);
  const w = await weekView(db(), u.userId, s.timezone, new Date(), target);
  const active = s.goals.filter((g) => g.priceDecision === "aceito" && !g.parkedAt);
  const goals = active.map((g) => {
    const rows = w.rows.filter((r) => r.goalId === g.id && !r.moved);
    return { id: g.id, title: g.title, planned: rows.length, done: rows.filter((r) => r.status === "done").length, selfConcordance: g.selfConcordance };
  });
  /* the conversation is about the goal that stalled the most (below 40%), never about the person */
  const stuck = goals.filter((g) => stalled(g.planned, g.done)).sort((a, b) => a.done / a.planned - b.done / b.planned)[0] ?? null;
  const counted = w.rows.filter((r) => !r.moved);
  const skipped = counted.filter((r) => r.status === "skipped").length;
  const noRecord = counted.filter((r) => r.status === "scheduled" && localDay(r.start, s.timezone).date < today).length;
  const carried = w.rows.filter((r) => r.carriedFrom).length;

  /* postponements in the last 4 weeks, per activity: skipped or left without a record */
  const recent = await instancesBetween(db(), u.userId, dayRange(addDays(today, -28), s.timezone).from, dayRange(today, s.timezone).from);
  const postponed = new Map<string, number>();
  for (const r of recent) if (!r.carriedFrom && (r.status === "skipped" || r.status === "scheduled")) postponed.set(r.activityId, (postponed.get(r.activityId) ?? 0) + 1);

  const planWeek = planWeekFor(target);
  const chosen = await weekPlanFor(db(), u.userId, planWeek);
  const planTasks = await tasksOfWeek(db(), u.userId, planWeek);
  const parked = new Set(s.goals.filter((g) => g.parkedAt).map((g) => g.id));
  const acts = s.activities.filter((a) => !(a.goalId && parked.has(a.goalId)));
  const days = (mask: number) => (mask === 127 ? "todo dia" : WEEKDAYS.filter((_, i) => mask & (1 << i)).join(", "));
  const toItem = (a: (typeof acts)[number]) => ({ id: a.id, title: a.title, detail: `${a.durationMin} min · ${days(a.days)}`, postponed: postponed.get(a.id) ?? 0, accumulates: accumulates(a.microKey), guard: a.protectsGuard, on: chosen ? chosen.includes(a.id) : true });
  const plan: PlanGoal[] = [
    ...active.map((g) => ({ id: g.id, title: g.title, starred: g.starred, items: acts.filter((a) => a.goalId === g.id).map(toItem) })).filter((g) => g.items.length).sort((a, b) => Number(b.starred) - Number(a.starred)),
    ...(acts.some((a) => a.protectsGuard) ? [{ id: "guarda", title: "Linha de guarda (sempre fica)", starred: false, items: acts.filter((a) => a.protectsGuard).map(toItem) }] : []),
  ];
  const ddmm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  return (
    <main className="shell app">
      <h1 className="sr-only">Revisão da semana</h1>
      <ReviewForm
        onlyPlan={onlyPlan}
        goal={stuck}
        weekLabel={ddmm(w.weekStart)}
        planLabel={`${ddmm(planWeek)} a ${ddmm(addDays(planWeek, 6))}`}
        planStarted={planWeek < today}
        summary={{ planned: w.planned, done: w.done, skipped, noRecord, carried, message: weekMessage(w.planned, w.done) }}
        goals={goals.map((g) => ({ title: g.title, planned: g.planned, done: g.done }))}
        plan={plan}
        areaOf={Object.fromEntries(acts.map((a) => [a.id, microLabel(a.microKey)]))}
        tasks={<TaskSection
          title={`Tarefas da semana de ${ddmm(planWeek)}`}
          hint="Compras, consultas, recados: o que a semana pede além das micrometas. Ligue cada uma a uma área da roda."
          items={taskItems(planTasks)}
          markable={false}
          weekStart={planWeek}
          today={today}
          days={Array.from({ length: 7 }, (_, i) => addDays(planWeek, i))}
          empty="Nenhuma tarefa planejada ainda."
        />}
      />
    </main>
  );
}
