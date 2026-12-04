import Link from "next/link";
import { db } from "@/db/client";
import { goalsOverview } from "@/db/plan-repo";
import { loopUser } from "../../guard";
import { MonthlyForm } from "./form";

export const metadata = { title: "Análise do mês · Life Quest" };
export const dynamic = "force-dynamic";

/** Monthly analysis: measure each goal, see whether it is on route, and check the vision still feels like yours. */
export default async function Page() {
  const { u, s } = await loopUser();
  const o = await goalsOverview(db(), u.userId, s.timezone);
  const goals = o.goals
    .filter((g) => g.priceDecision === "aceito" && !g.parked && ((g.measurable && g.unit) || g.milestones))
    .map((g) =>
      g.milestones
        ? { id: g.id, title: g.title, kind: "marcos" as const, startDate: g.startDate!, milestones: g.milestones }
        : { id: g.id, title: g.title, kind: "numero" as const, indicator: g.indicator ?? "", unit: g.unit!, last: g.current, measurable: g.measurable! },
    );
  return (
    <main className="shell app">
      {goals.length ? (
        <MonthlyForm goals={goals} today={o.today} statement={o.vision?.statement || o.vision?.portrait || ""} />
      ) : (
        <div className="ask">
          <h2>Nenhuma meta para analisar ainda</h2>
          <p className="sub">A análise do mês compara o que você mediu com o caminho de cada meta.</p>
          <Link className="btn" href="/metas">Voltar para metas</Link>
        </div>
      )}
    </main>
  );
}
