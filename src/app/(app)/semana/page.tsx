import Link from "next/link";
import { db } from "@/db/client";
import { ensureScheduled, weekView } from "@/db/plan-repo";
import { WEEKDAYS, microLabel } from "@/domain/plan";
import { CAUSES, stalled, weekMessage } from "@/domain/review";
import { microByKey, AXES } from "@/domain/taxonomy";
import { loopUser } from "../guard";

export const metadata = { title: "Semana · Life Quest" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { u, s } = await loopUser();
  await ensureScheduled(db(), u.userId);
  const w = await weekView(db(), u.userId, s.timezone);
  const time = (d: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: s.timezone, hour: "2-digit", minute: "2-digit" }).format(d);
  const goals = s.goals.filter((g) => g.priceDecision === "aceito").map((g) => {
    const rows = w.rows.filter((r) => r.goalId === g.id);
    return { id: g.id, title: g.title, microKey: g.microKey ?? "", planned: rows.length, done: rows.filter((r) => r.status === "done").length };
  });
  const anyStalled = goals.some((g) => stalled(g.planned, g.done));
  const weekday = new Date(w.today + "T12:00:00Z").getUTCDay();
  const reviewTime = weekday === 0 || weekday === 6 || anyStalled;
  return (
    <main className="shell app">
      <div className="pagehead">
        <div className="stack" style={{ gap: 4 }}>
          <span className="kicker">Domingo {w.weekStart.slice(8, 10)}/{w.weekStart.slice(5, 7)} a sábado</span>
          <h1>Semana</h1>
        </div>
        <span className="xp" style={{ fontSize: 22 }}>{w.done}/{w.planned}</span>
      </div>
      <div className="panel neo stack" style={{ gap: 8 }}>
        <div className="meter" aria-hidden="true"><i style={{ ["--p" as string]: `${w.planned ? (w.done / w.planned) * 100 : 0}%`, ["--c" as string]: "var(--ok)" }} /></div>
        <p className="lead">{weekMessage(w.planned, w.done)}</p>
        <p className="small">Consistência semanal, não sequência: um dia de pausa por semana não quebra nada.</p>
      </div>

      <nav className="daystrip" aria-label="Dias da semana">
        {w.days.map((d, i) => (
          <a key={d.date} href={`#d-${d.date}`} data-today={d.date === w.today}>
            <span>{WEEKDAYS[i]}</span>
            <b>{d.date.slice(8, 10)}</b>
            <span className="dots">{d.items.map((x) => <i key={x.id} data-st={x.status} />)}</span>
          </a>
        ))}
      </nav>

      {goals.length > 0 && (
        <div className="panel stack" style={{ gap: 10 }}>
          <span className="label">Metas nesta semana</span>
          {goals.map((g) => {
            const m = microByKey(g.microKey);
            return (
              <div key={g.id} className="stack" style={{ gap: 4 }}>
                <div className="row" style={{ justifyContent: "space-between" }}><span>{g.title}</span><b className="small">{g.done}/{g.planned}</b></div>
                <div className="meter" role="progressbar" aria-label={g.title} aria-valuemin={0} aria-valuemax={g.planned} aria-valuenow={g.done} aria-valuetext={`${g.done} de ${g.planned}`}><i style={{ ["--p" as string]: `${g.planned ? (g.done / g.planned) * 100 : 0}%`, ["--c" as string]: m ? AXES[m.axis].color : "var(--neo)" }} /></div>
              </div>
            );
          })}
        </div>
      )}

      {w.review ? (
        <div className="panel stack">
          <span className="kicker">Revisão feita</span>
          <p className="lead">{w.review.cause ? `${CAUSES[w.review.cause]?.name}: ${CAUSES[w.review.cause]?.action}` : "Semana revisada."}</p>
          {w.review.note && <p className="small">“{w.review.note}”</p>}
          <Link className="btn ghost sm" href="/semana/revisao">Refazer a revisão</Link>
        </div>
      ) : (
        <Link className={reviewTime ? "btn" : "btn ghost"} href="/semana/revisao">Revisão da semana{anyStalled ? " · algo travou" : ""}</Link>
      )}
      <Link className="btn ghost" href="/plano?editar=semana">Ajustar as atividades</Link>

      {w.days.map((d, i) => (
        <section key={d.date} id={`d-${d.date}`} className="stack" style={{ gap: 6, scrollMarginTop: 12 }}>
          <span className="kicker" style={{ color: d.date === w.today ? "var(--neo)" : "var(--muted)" }}>{WEEKDAYS[i]} {d.date.slice(8, 10)}{d.date === w.today ? " · hoje" : ""}</span>
          {d.items.length ? d.items.map((x) => (
            <div key={x.id} className="check" data-ok={x.status === "done" ? "true" : x.status === "skipped" ? "false" : undefined}>
              <span>{time(x.start)} · {x.title} <span className="small">({microLabel(x.microKey)})</span></span>
              <b>{x.status === "done" ? (x.doneVersion === "minima" ? "2 min" : "feito") : x.status === "skipped" ? "não" : "—"}</b>
            </div>
          )) : <p className="small">Livre.</p>}
        </section>
      ))}
    </main>
  );
}
