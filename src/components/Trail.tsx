/* The line of sight from the 5-year vision to today, on one indicator (owner's direction, Dec 2026):
   Visão → 1 ano → Semestre → Trimestre → Mês → Hoje. Each level is a number the person can check. */
import { cascade, currentCheckpoints, expectedOn, ROUTE_LABEL, type Measurable, type Route } from "@/domain/cascade";

export const fmtNum = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const fmtDate = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "");

export function RouteChip({ route }: { route: Route }) {
  return <span className="route" data-route={route}>{ROUTE_LABEL[route]}</span>;
}

export function Trail({ g, unit, vision, today, current, compact }: { g: Measurable; unit: string; vision?: string | null; today: string; current?: number | null; compact?: boolean }) {
  const now = currentCheckpoints(g, today);
  const u = (n: number) => `${fmtNum(n)} ${unit}`;
  const rows: { k: string; label: string; value: string; when?: string; on?: boolean }[] = [
    ...(vision ? [{ k: "visao", label: "Visão · 5 anos", value: vision }] : []),
    { k: "ano", label: "1 ano", value: u(now.year.value), when: fmtDate(now.year.date) },
    { k: "sem", label: now.semester.label === "Semestre" ? "Semestre" : "2º semestre", value: u(now.semester.value), when: fmtDate(now.semester.date) },
    { k: "tri", label: `Trimestre · ${now.quarter.label}`, value: u(now.quarter.value), when: fmtDate(now.quarter.date) },
    { k: "mes", label: `Este mês · ${now.month.label}`, value: u(now.month.value), when: fmtDate(now.month.date) },
    { k: "hoje", label: "Hoje", value: `${u(expectedOn(g, today))} esperado${current != null ? ` · ${fmtNum(current)} medido` : ""}`, on: true },
  ];
  return (
    <ol className="trail" data-compact={compact || undefined} aria-label="Da visão até hoje">
      {rows.map((r) => (
        <li key={r.k} data-k={r.k} data-on={r.on || undefined}>
          <span className="t-label">{r.label}{r.when ? <small> · até {r.when}</small> : null}</span>
          <span className="t-value">{r.value}</span>
        </li>
      ))}
    </ol>
  );
}

/** The four quarters as a small strip (used in the goal step preview). */
export function Quarters({ g, unit }: { g: Measurable; unit: string }) {
  const c = cascade(g);
  return (
    <div className="quarters" role="list" aria-label="Metas por trimestre">
      {c.quarters.map((q) => (
        <div key={q.label} role="listitem"><small>{q.label}</small><b>{fmtNum(q.value)}</b><small>{unit}</small></div>
      ))}
    </div>
  );
}
