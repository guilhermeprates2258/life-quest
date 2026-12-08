/* The goal ladder on screen (owner, 2026-12-07, part 2): year → month → week → today for one goal, each rung with
   where it stands and, for the week, the reward waiting. Server component; the data comes from goalLadder below. */
import { currentCheckpoints, type Measurable, type Route } from "@/domain/cascade";
import { ladder, weekTarget, XP_WEEK_GOAL, type Rung } from "@/domain/ladder";
import { fmtNum } from "./Trail";

const ddmm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

export type LadderGoal = {
  id: string;
  measurable: Measurable | null;
  unit: string | null;
  current: number | null;
  milestones: { label: string; date: string; opensOn: string; text: string; done: boolean }[] | null;
  route: { route: Route } | null;
  weekGoal: { planned: number; credit: number };
};

/** The four rungs of one goal. `today` counts the goal's sessions and daily actions due today. */
export function goalLadder(g: LadderGoal, date: string, today: { due: number; done: number }): Rung[] {
  const m = g.measurable;
  const unit = g.unit ?? "";
  let yearText = "sem medição ainda", monthText = "defina um número ou marcos";
  if (m) {
    yearText = `${fmtNum(g.current ?? m.baseline)} de ${fmtNum(m.target)} ${unit}`.trim();
    const c = currentCheckpoints(m, date).month;
    monthText = `chegar a ${fmtNum(c.value)} ${unit} até ${ddmm(c.date)}`.replace(/\s+/g, " ");
  } else if (g.milestones) {
    yearText = `${g.milestones.filter((x) => x.done).length} de 4 marcos`;
    const q = g.milestones.find((x) => !x.done && x.opensOn <= date) ?? g.milestones.find((x) => !x.done);
    monthText = q ? `${q.label}: ${q.text || "marco do trimestre"} (até ${ddmm(q.date)})` : "os quatro marcos estão prontos";
  }
  const rungs = ladder({ yearText, route: g.route?.route ?? null, monthText, week: { planned: g.weekGoal.planned, done: g.weekGoal.credit }, today });
  return rungs.map((r) => (r.key === "semana" && g.weekGoal.planned ? { ...r, text: `${fmtNum(g.weekGoal.credit)} de ${weekTarget(g.weekGoal.planned)} ${weekTarget(g.weekGoal.planned) === 1 ? "sessão" : "sessões"}` } : r));
}

const STATE_LABEL: Record<Rung["state"], string> = { feito: "cumprido", andando: "em andamento", atrasado: "pede atenção", aberto: "" };

export function Ladder({ rungs, compact = false, label }: { rungs: Rung[]; compact?: boolean; label: string }) {
  const shown = compact ? rungs.filter((r) => r.key !== "ano") : rungs;
  return (
    <ol className="ladder" aria-label={`Escada da meta: ${label}`} data-compact={compact || undefined}>
      {shown.map((r) => (
        <li key={r.key} data-state={r.state}>
          <span className="rung-k">{r.label}</span>
          <span className="rung-t">{r.text}</span>
          <span className="rung-s">
            {r.key === "semana" && r.state === "andando" ? `+${XP_WEEK_GOAL} XP ao cumprir` : r.state === "feito" ? "✓" : STATE_LABEL[r.state]}
            <span className="sr-only">{r.state === "feito" ? " cumprido" : ""}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
