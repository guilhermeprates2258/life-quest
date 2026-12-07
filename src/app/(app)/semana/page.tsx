import Link from "next/link";
import { db } from "@/db/client";
import { ensureScheduled, goalsOverview, monthView, weekView } from "@/db/plan-repo";
import { RouteChip } from "@/components/Trail";
import { microLabel } from "@/domain/plan";
import { CAUSES, reviewWindow, stalled, weekMessage, WEEKDAY_NAMES } from "@/domain/review";
import { microByKey, AXES } from "@/domain/taxonomy";
import { loopUser } from "../guard";
import { WeekDays } from "./days";
import { MonthGrid } from "./month";

export const metadata = { title: "Semana · Life Quest" };
export const dynamic = "force-dynamic";

/* The week as a pattern of dots, never a streak (Way of Life); one day at a time below the strip. */
export default async function Page({ searchParams }: { searchParams: Promise<{ ver?: string; mes?: string }> }) {
  const { u, s } = await loopUser();
  const sp = await searchParams;
  const asMonth = sp.ver === "mes";
  await ensureScheduled(db(), u.userId);
  const [w, o] = await Promise.all([weekView(db(), u.userId, s.timezone), goalsOverview(db(), u.userId, s.timezone)]);
  const win = reviewWindow(w.today, s.reviewWeekday);
  const reviewed = win.open ? (win.weekStart === w.weekStart ? w : await weekView(db(), u.userId, s.timezone, new Date(), win.weekStart)) : null;
  const routeOf = new Map(o.goals.map((g) => [g.id, g.route?.route]));
  const time = (d: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: s.timezone, hour: "2-digit", minute: "2-digit" }).format(d);
  const goals = s.goals.filter((g) => g.priceDecision === "aceito").map((g) => {
    const rows = w.rows.filter((r) => r.goalId === g.id);
    return { id: g.id, title: g.title, microKey: g.microKey ?? "", planned: rows.length, done: rows.filter((r) => r.status === "done").length };
  });
  const anyStalled = goals.some((g) => stalled(g.planned, g.done));
  /* the review card shows on the person's review day (and the two days after) until it is done */
  const offerReview = !!reviewed && !reviewed.review;
  /* the review that matters right now: the one of the open window's week, otherwise this week's */
  const lastReview = reviewed ? reviewed.review : w.review;
  const days = w.days.map((d) => ({
    date: d.date,
    items: d.items.map((x) => ({ id: x.id, time: time(x.start), title: x.title, area: microLabel(x.microKey), color: AXES[microByKey(x.microKey)?.axis ?? "SAUDE"].color, status: x.status, doneVersion: x.doneVersion })),
  }));
  return (
    <main className="shell app">
      <div className="pagehead">
        <div className="stack" style={{ gap: 2 }}>
          <span className="small">{w.weekStart.slice(8, 10)}/{w.weekStart.slice(5, 7)} a {w.days[6]!.date.slice(8, 10)}/{w.days[6]!.date.slice(5, 7)}</span>
          <h1>Semana</h1>
        </div>
        <Link className="linkbtn" href="/plano?editar=semana">Ajustar</Link>
      </div>

      <div className="today-sum" style={{ gridTemplateColumns: "minmax(0,1fr)" }}>
        <div>
          <b>{w.done} de {w.planned}</b>
          <p>{weekMessage(w.planned, w.done)}</p>
        </div>
      </div>

      {offerReview && (
        <div className="callout">
          <p><b>Revisão da semana</b> · 2 minutos{reviewed && reviewed.weekStart !== w.weekStart ? `, sobre a semana de ${reviewed.weekStart.slice(8, 10)}/${reviewed.weekStart.slice(5, 7)}` : ""}{anyStalled ? ". Uma meta travou; vamos entender o porquê." : "."}</p>
          <Link className="btn" href="/semana/revisao">Fazer a revisão</Link>
        </div>
      )}

      <div className="mode" role="group" aria-label="Ver por">
        <Link href="/semana" aria-current={!asMonth ? "page" : undefined}>Semana</Link>
        <Link href="/semana?ver=mes" aria-current={asMonth ? "page" : undefined}>Mês</Link>
      </div>

      {asMonth ? <MonthView userId={u.userId} month={sp.mes ?? null} /> : <WeekDays days={days} today={w.today} />}

      {goals.length > 0 && (
        <section className="stack" style={{ gap: 6 }} aria-labelledby="metas-semana">
          <h2 className="period" id="metas-semana">Metas nesta semana</h2>
          <p className="small">Atividades feitas na semana e, abaixo de cada meta, se a última medição está na rota do ano.</p>
          <div className="rows">
            {goals.map((g) => {
              const m = microByKey(g.microKey);
              return (
                <div key={g.id} className="rowline">
                  <span>{g.title}{routeOf.get(g.id) ? <><br /><RouteChip route={routeOf.get(g.id)!} /></> : null}</span>
                  <b>{g.done}/{g.planned}</b>
                  <div className="meter" role="progressbar" aria-label={g.title} aria-valuemin={0} aria-valuemax={g.planned} aria-valuenow={g.done} aria-valuetext={`${g.done} de ${g.planned}`}><i style={{ ["--p" as string]: `${g.planned ? (g.done / g.planned) * 100 : 0}%`, ["--c" as string]: m ? AXES[m.axis].color : "var(--neo)" }} /></div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {!offerReview && !lastReview && <p className="small">A revisão aparece toda {WEEKDAY_NAMES[s.reviewWeekday]}. <Link href="/eu#configuracoes">Mudar o dia</Link></p>}
      {lastReview ? (
        <p className="small">
          Revisão feita{lastReview.cause ? `: ${CAUSES[lastReview.cause]?.name.toLowerCase()}. ${CAUSES[lastReview.cause]?.action}` : "."}{" "}
          <Link href="/semana/revisao">Refazer</Link>
        </p>
      ) : (
        !offerReview && <Link className="linkbtn" href="/semana/revisao">Revisar a semana</Link>
      )}
    </main>
  );
}

async function MonthView({ userId, month }: { userId: string; month: string | null }) {
  const m = await monthView(db(), userId, month);
  const time = (d: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: m.timezone, hour: "2-digit", minute: "2-digit" }).format(d);
  const label = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(m.month + "-15T12:00:00Z"));
  const days = m.days.map((d) => ({
    date: d.date,
    projected: d.projected,
    items: d.items.map((x) => ({ id: x.id, time: time(x.start), title: x.title, area: microLabel(x.microKey ?? ""), color: AXES[microByKey(x.microKey ?? "")?.axis ?? "SAUDE"].color, status: x.status, doneVersion: x.doneVersion })),
  }));
  return (
    <section className="stack" style={{ gap: 10 }} aria-label={`Calendário de ${label}`}>
      <div className="monthhead">
        <Link className="linkbtn" href={`/semana?ver=mes&mes=${m.prev}`} aria-label="Mês anterior">‹</Link>
        <b>{label}</b>
        <Link className="linkbtn" href={`/semana?ver=mes&mes=${m.next}`} aria-label="Próximo mês">›</Link>
      </div>
      <MonthGrid days={days} today={m.today} />
    </section>
  );
}
