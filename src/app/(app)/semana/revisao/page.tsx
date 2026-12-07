import { db } from "@/db/client";
import { weekView } from "@/db/plan-repo";
import { reviewTarget, stalled, weekMessage } from "@/domain/review";
import { localDay } from "@/domain/plan";
import { loopUser } from "../../guard";
import { ReviewForm } from "./form";

export const metadata = { title: "Revisão da semana · Life Quest" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { u, s } = await loopUser();
  const w = await weekView(db(), u.userId, s.timezone, new Date(), reviewTarget(localDay(new Date(), s.timezone).date, s.reviewWeekday));
  const goals = s.goals.filter((g) => g.priceDecision === "aceito").map((g) => {
    const rows = w.rows.filter((r) => r.goalId === g.id);
    return { id: g.id, title: g.title, planned: rows.length, done: rows.filter((r) => r.status === "done").length, selfConcordance: g.selfConcordance };
  });
  /* the conversation is about the goal that stalled the most (below 40%), never about the person */
  const stuck = goals.filter((g) => stalled(g.planned, g.done)).sort((a, b) => a.done / a.planned - b.done / b.planned)[0] ?? null;
  return (
    <main className="shell app">
      <h1 className="sr-only">Revisão da semana</h1>
      <ReviewForm goal={stuck} summary={`${w.done} de ${w.planned} na semana de ${w.weekStart.slice(8, 10)}/${w.weekStart.slice(5, 7)}. ${weekMessage(w.planned, w.done)}`} />
    </main>
  );
}
