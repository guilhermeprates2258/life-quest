import Link from "next/link";
import { notFound } from "next/navigation";
import { GoalStep } from "@/app/plano/steps";
import { loopUser } from "../../guard";

export const metadata = { title: "Editar meta · Life Quest" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { s } = await loopUser();
  /* only the signed-in person's own goals are ever looked up */
  const g = s.goals.find((x) => x.id === id);
  if (!g || !g.microKey || !s.routine) notFound();
  return (
    <main className="shell app">
      <div className="pagehead"><span className="kicker">Editar meta</span><Link href="/metas" className="small">Voltar</Link></div>
      <GoalStep
        microKey={g.microKey}
        position={s.focus.indexOf(g.microKey) + 1}
        total={s.focus.length}
        routine={s.routine}
        guardCount={s.guard.length}
        existing={{ title: g.title, definitionOfDone: g.definitionOfDone ?? "", priceText: g.priceText ?? "", pressuredAxes: g.pressuredAxes, priceDecision: g.priceDecision, motives: g.motives ?? null, obstacle: g.obstacle ?? "", ifThen: g.ifThen ?? "", estimatedHours: g.estimatedHours ?? 40, deadlineWeeks: g.deadlineWeeks ?? 24 }}
        visionValues={s.vision?.values ?? []}
        doneHref="/metas"
      />
    </main>
  );
}
