"use client";
/* The 7-day strip selects one day; only that day's list is shown below (less to read at once). */
import { useState } from "react";
import { WEEKDAYS } from "@/domain/plan";
import { TaskList, type TaskItem } from "@/components/Tasks";

type Day = { date: string; tasks?: TaskItem[]; items: { id: string; time: string; title: string; area: string; color: string; status: string; doneVersion: string | null; moved?: boolean; carried?: boolean }[] };

export function WeekDays({ days, today }: { days: Day[]; today: string }) {
  const [sel, setSel] = useState(days.findIndex((d) => d.date === today) >= 0 ? today : days[0]!.date);
  const day = days.find((d) => d.date === sel)!;
  const idx = days.indexOf(day);
  return (
    <section className="stack" style={{ gap: 10 }} aria-label="Dias da semana">
      <div className="daystrip" role="group" aria-label="Escolha um dia">
        {days.map((d, i) => (
          <button key={d.date} type="button" aria-pressed={d.date === sel} data-today={d.date === today} onClick={() => setSel(d.date)} aria-label={`${WEEKDAYS[i]} ${d.date.slice(8, 10)}: ${d.items.filter((x) => x.status === "done").length} de ${d.items.filter((x) => !x.moved).length} feitas`}>
            <span>{WEEKDAYS[i]}</span>
            <b>{d.date.slice(8, 10)}</b>
            <span className="dots">{d.items.filter((x) => !x.moved).map((x) => <i key={x.id} data-st={d.date < today && x.status === "scheduled" ? "missed" : x.status} />)}</span>
          </button>
        ))}
      </div>
      <h2 className="period">{WEEKDAYS[idx]} {sel.slice(8, 10)}{sel === today ? " · hoje" : ""}</h2>
      {day.tasks && day.tasks.length > 0 && <TaskList items={day.tasks} markable={sel === today} />}
      {day.items.length ? (
        <div className="rows">
          {day.items.map((x) => (
            <div key={x.id} className="rowline">
              <span><span style={{ color: "#fff" }}>{x.title}</span>{x.carried ? <span className="owed"> · pendência</span> : null}<br /><span className="tag" style={{ ["--c" as string]: x.color }}>{x.time} · {x.area}</span></span>
              <span className="st" data-st={x.status === "done" ? "done" : ""}>{x.moved ? "foi para sábado" : x.status === "done" ? (x.doneVersion === "minima" ? "2 min" : "feito") : x.status === "skipped" ? "não feito" : sel < today ? "sem registro" : "planejado"}</span>
            </div>
          ))}
        </div>
      ) : day.tasks?.length ? null : (
        <p className="small">Dia livre.</p>
      )}
    </section>
  );
}
