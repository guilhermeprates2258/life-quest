"use client";
/* Today's daily actions: one tap marks it (and pays XP when it serves a goal), another tap undoes it the same day.
   Water first, then the small steps toward the goals. */
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markHabit } from "@/app/acoes/actions";
import { OOPS } from "@/app/jornada/steps";

export type HabitItem = { id: string; title: string; target: string | null; goal: string | null; water: boolean; done: boolean };

const Check = () => (
  <svg viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden="true"><path d="M1 4h1v1h1v1h1V5h1V4h1V3h1V2h1v1H8v1H7v1H6v1H5v1H4v1H3V7H2V6H1z" fill="currentColor" /></svg>
);

export function HabitList({ items, day, more = false, grouped = false }: { items: HabitItem[]; day: string; /** link to set up daily actions at the end */ more?: boolean; /** inside a goal group: the goal is the heading */ grouped?: boolean }) {
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const router = useRouter();
  const tap = (h: HabitItem) =>
    start(async () => {
      try {
        const r = await markHabit(h.id, day, !h.done);
        setMsg((m) => ({ ...m, [h.id]: !r.ok ? r.error : h.done ? "" : r.xp ? `+${r.xp} XP` : h.water ? "Boa. O corpo agradece." : "Feito." }));
        router.refresh();
      } catch {
        setMsg((m) => ({ ...m, [h.id]: OOPS }));
      }
    });
  return (
    <ul className="habits">
      {items.map((h) => (
        <li key={h.id} data-done={h.done || undefined}>
          <button type="button" className="tick" data-st={h.done ? "done" : "scheduled"} disabled={pending} aria-pressed={h.done} aria-label={h.done ? `Desfazer: ${h.title}` : `Marcar como feita: ${h.title}`} onClick={() => tap(h)}>
            {h.done && <Check />}
          </button>
          <span className="habit-main">
            <span className="act-title">{h.title}{h.target ? <span className="habit-target"> · {h.target}</span> : null}</span>
            <span className="act-meta">{grouped ? <span>{h.water ? "Todo dia, sem horário" : "Sem horário, quando der"}</span> : h.goal ? <span className="tag" style={{ ["--c" as string]: "var(--amber)" }}>Meta: {h.goal}</span> : <span>{h.water ? "Todo dia" : "Cuidado diário"}</span>}{msg[h.id] ? <span className="toast-ok" role="status">{msg[h.id]}</span> : null}</span>
          </span>
        </li>
      ))}
      {more && <li className="habits-more"><Link className="linkbtn" href="/acoes">Configurar micrometas diárias</Link></li>}
    </ul>
  );
}
