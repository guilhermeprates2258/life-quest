import Link from "next/link";
import { GoalStep } from "@/app/plano/steps";
import { loopUser } from "../../guard";
import { newGoalRoom } from "@/domain/plan";
import { AXES, AXIS_KEYS, microByKey, microsOfAxis } from "@/domain/taxonomy";
import { MAX_FOCUS } from "@/domain/wheel";

export const metadata = { title: "Novo objetivo do ano · Life Quest" };
export const dynamic = "force-dynamic";

/* A new 1-year goal after the plan (owner, 2026-12-07). First the area — every area of the wheel, explained in
   everyday words, with today's score — then the same guided goal flow as the first plan (vision line, number or
   milestones, the year split into quarters and months, motives, price, if-then, viability). */
export default async function Page({ searchParams }: { searchParams: Promise<{ area?: string }> }) {
  const { o, s } = await loopUser();
  const area = (await searchParams).area;
  const active = s.goals.filter((g) => g.priceDecision === "aceito" && !g.parkedAt).length;

  if (area && s.routine) {
    const room = newGoalRoom(s, area);
    const m = microByKey(area);
    if (!("error" in room) && m) {
      return (
        <main className="shell app">
          <div className="pagehead"><span className="kicker">Novo objetivo do ano · {active + 1} de {MAX_FOCUS}</span><Link href="/metas/nova" className="linkbtn">Trocar área</Link></div>
          <GoalStep
            microKey={area}
            position={room.focus.indexOf(area) + 1}
            total={room.focus.length}
            routine={s.routine}
            guardCount={room.guard.length}
            existing={null}
            visionLine={(s.vision?.identities as Record<string, string> | undefined)?.[m.axis]}
            visionValues={s.vision?.values ?? []}
            doneHref={`/metas?nova=${encodeURIComponent(area)}`}
            create
          />
        </main>
      );
    }
  }

  const scores = o.scores ?? [];
  return (
    <main className="shell app">
      <div className="pagehead">
        <div className="stack" style={{ gap: 2 }}>
          <Link href="/metas" className="linkbtn">← Metas</Link>
          <h1>Novo objetivo do ano</h1>
        </div>
      </div>
      <p className="lead">Escolha a área da vida em que você quer chegar a algum lugar em 1 ano. A meta vira passos de cada mês, de cada semana e de cada dia.</p>
      <p className="small">
        Metas ativas: {active} de {MAX_FOCUS}. Menos metas, mais de cada uma feita: para começar uma quarta, estacione uma em <Link href="/metas">Metas</Link>.
        A nota ao lado de cada área é a que você deu na roda da vida (0 a 10).
      </p>
      {AXIS_KEYS.map((ax) => (
        <section key={ax} className="stack area-pick" style={{ gap: 6 }} aria-labelledby={`ax-${ax}`}>
          <h2 className="period" id={`ax-${ax}`} style={{ ["--c" as string]: AXES[ax].color }}>{AXES[ax].full}</h2>
          {microsOfAxis(ax).map((m) => {
            const room = newGoalRoom(s, m.key);
            const score = scores[m.index];
            const body = (
              <>
                <span className="area-name">{m.display}{typeof score === "number" ? <b className="area-score" aria-label={`nota ${score} na roda`}>{score}</b> : null}</span>
                <small>{m.hint}</small>
                {"error" in room && <small className="area-why">{room.error}</small>}
              </>
            );
            return "error" in room ? (
              <div key={m.key} className="area-row" aria-disabled="true">{body}</div>
            ) : (
              <Link key={m.key} className="area-row" href={`/metas/nova?area=${encodeURIComponent(m.key)}`}>{body}</Link>
            );
          })}
        </section>
      ))}
    </main>
  );
}
