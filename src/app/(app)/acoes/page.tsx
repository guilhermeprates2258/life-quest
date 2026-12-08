import Link from "next/link";
import { db } from "@/db/client";
import { listHabits } from "@/db/daily-repo";
import { daysWithoutStep } from "@/domain/daily";
import { loopUser } from "../guard";
import { HabitEditor } from "./editor";

export const metadata = { title: "Ações diárias · Life Quest" };
export const dynamic = "force-dynamic";

/* Where daily actions are created and configured (owner, 2026-12-07): water for everyone, then small steps tied to
   the goals, with suggestions taken from the person's own plan (the 2-minute versions they already wrote). */
export default async function Page({ searchParams }: { searchParams: Promise<{ meta?: string }> }) {
  const { u, s } = await loopUser();
  const forGoal = (await searchParams).meta;
  const habits = await listHabits(db(), u.userId);
  const goals = s.goals.filter((g) => g.priceDecision === "aceito" && !g.parkedAt).map((g) => ({ id: g.id, title: g.title }));
  const suggestions = s.activities
    .filter((a) => a.goalId && a.minimumVersion && !habits.some((h) => h.title.toLowerCase() === a.minimumVersion!.toLowerCase()))
    .map((a) => ({ title: a.minimumVersion!.slice(0, 60), goalId: a.goalId! }))
    .filter((x, i, arr) => x.title.length >= 2 && arr.findIndex((y) => y.title === x.title) === i)
    .slice(0, 6);
  const uncovered = daysWithoutStep(habits.map((h) => ({ days: h.days, goalId: h.goalId })), s.activities.map((a) => ({ days: a.days, goalId: a.goalId })));
  return (
    <main className="shell app">
      <div className="pagehead">
        <div className="stack" style={{ gap: 2 }}>
          <Link href="/hoje" className="linkbtn">← Hoje</Link>
          <h1>Ações diárias</h1>
        </div>
      </div>
      <p className="lead">Coisas pequenas, sem hora marcada, que mantêm a constância. As ligadas a uma meta dão XP; todas enchem a vida do herói.</p>
      <HabitEditor
        habits={habits.map((h) => ({ id: h.id, title: h.title, target: h.target, goalId: h.goalId, days: h.days, water: h.builtin === "agua" }))}
        goals={goals}
        suggestions={suggestions}
        uncovered={uncovered}
        /* "+ Ação diária para esta meta" opens the form already tied to that goal */
        initialGoal={goals.some((g) => g.id === forGoal) ? forGoal : undefined}
      />
    </main>
  );
}
