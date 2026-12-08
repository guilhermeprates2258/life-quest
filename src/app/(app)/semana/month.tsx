"use client";
/* The month as a calendar: one cell per day with a dot per activity (done, planned, missed). Tapping a day lists it
   below. Days more than a week ahead are projected from the confirmed week and say so. */
import { useState } from "react";
import { WEEKDAYS } from "@/domain/plan";

type Item = { id: string; time: string; title: string; area: string; color: string; status: string; doneVersion: string | null };
type Day = { date: string; projected: boolean; items: Item[]; review?: "feita" | "prevista" | "perdida" };

export function MonthGrid({ days, today }: { days: Day[]; today: string }) {
  const inMonth = days.some((d) => d.date === today);
  const [sel, setSel] = useState(inMonth ? today : days[0]!.date);
  const lead = new Date(days[0]!.date + "T12:00:00Z").getUTCDay();
  const day = days.find((d) => d.date === sel) ?? days[0]!;
  const done = days.reduce((n, d) => n + d.items.filter((x) => x.status === "done").length, 0);
  const past = days.filter((d) => d.date <= today).reduce((n, d) => n + d.items.length, 0);
  return (
    <>
      <div className="month" role="grid" aria-label="Dias do mês">
        <div role="row" className="month-row">
          {WEEKDAYS.map((w) => <span key={w} role="columnheader" className="month-wd">{w.slice(0, 1)}</span>)}
        </div>
        <div role="row" className="month-row month-cells">
          {Array.from({ length: lead }, (_, i) => <span key={`l${i}`} aria-hidden="true" />)}
          {days.map((d) => {
            const n = d.items.length, k = d.items.filter((x) => x.status === "done").length;
            return (
              <button
                key={d.date}
                type="button"
                role="gridcell"
                aria-selected={d.date === sel}
                data-today={d.date === today}
                data-past={d.date < today}
                data-projected={d.projected}
                data-review={d.review}
                onClick={() => setSel(d.date)}
                aria-label={`${Number(d.date.slice(8, 10))}: ${n ? (d.date < today || d.date === today ? `${k} de ${n} feitas` : `${n} planejadas`) : "dia livre"}${d.review ? `, revisão ${d.review}` : ""}`}
              >
                <b>{Number(d.date.slice(8, 10))}</b>
                <span className="dots">{d.items.slice(0, 6).map((x) => <i key={x.id} data-st={d.date < today && x.status === "scheduled" ? "missed" : x.status} />)}</span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="legend-row" aria-hidden="true">
        <span><i data-k="feita" />revisão feita</span><span><i data-k="prevista" />revisão prevista</span><span><i data-k="done" />feita</span><span><i data-k="missed" />sem registro</span>
      </p>
      {past > 0 && <p className="small">No mês até hoje: {done} de {past} sessões feitas.</p>}
      {day.review && <p className="small" style={{ color: "var(--amber)" }}>{day.review === "feita" ? "Revisão da semana feita." : day.review === "perdida" ? "Dia de revisão sem revisão registrada." : "Dia de revisão: olhar a semana e planejar a próxima."}</p>}
      <h2 className="period">{WEEKDAYS[new Date(sel + "T12:00:00Z").getUTCDay()]} {sel.slice(8, 10)}/{sel.slice(5, 7)}{sel === today ? " · hoje" : ""}</h2>
      {day.projected && day.items.length > 0 && <p className="small">Previsto pela sua semana confirmada. Os horários entram na agenda uma semana antes.</p>}
      {day.items.length ? (
        <div className="rows">
          {day.items.map((x) => (
            <div key={x.id} className="rowline">
              <span><span style={{ color: "#fff" }}>{x.title}</span><br /><span className="tag" style={{ ["--c" as string]: x.color }}>{x.time} · {x.area}</span></span>
              <span className="st" data-st={x.status === "done" ? "done" : ""}>{x.status === "done" ? (x.doneVersion === "minima" ? "2 min" : "feito") : x.status === "skipped" ? "outro dia" : sel < today ? "sem registro" : "planejado"}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="small">Dia livre.</p>
      )}
    </>
  );
}
