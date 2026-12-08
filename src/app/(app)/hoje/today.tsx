"use client";
/* Today's list. One tap on the square completes the activity (Streaks); tapping the row opens the details:
   the line to the goal, the anchor, the 2-minute version and "hoje não" (progressive disclosure). */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import * as P from "@/app/plano/actions";
import { OOPS } from "@/app/jornada/steps";
import { anchorPhrase, inSentence } from "@/domain/text";
import { markHabit } from "@/app/acoes/actions";

export type TodayItem = { id: string; status: string; doneVersion: string | null; time: string; period: string; past: boolean; title: string; area: string; color: string; guard: boolean; carried?: boolean; anchor: string | null; minimumVersion: string | null; thread: string | null };

const Check = () => (
  <svg viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden="true"><path d="M1 4h1v1h1v1h1V5h1V4h1V3h1V2h1v1H8v1H7v1H6v1H5v1H4v1H3V7H2V6H1z" fill="currentColor" /></svg>
);

export function TodayList({ items, flat = false }: { items: TodayItem[]; /** one list, no morning/afternoon headings (inside a goal group) */ flat?: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const router = useRouter();
  const next = items.find((i) => i.status === "scheduled" && !i.past)?.id ?? items.find((i) => i.status === "scheduled")?.id;
  const act = (id: string, fn: () => Promise<{ error?: string; info?: string; xp?: number; comeback?: number; reason?: string } | undefined>) =>
    start(async () => {
      try {
        const r = await fn();
        if (r?.error) setMsg((m) => ({ ...m, [id]: r.error! }));
        else if (r?.info) setMsg((m) => ({ ...m, [id]: r.info! }));
        else if (r && "xp" in r) setMsg((m) => ({ ...m, [id]: [r.xp ? `+${r.xp} XP` : "Feito!", r.comeback ? `+${r.comeback} XP de retomada. Que bom te ver de volta.` : ""].filter(Boolean).join(" ") }));
        setOpen(null);
        router.refresh();
      } catch {
        setMsg((m) => ({ ...m, [id]: OOPS }));
      }
    });
  const periods = flat ? [""] : [...new Set(items.map((i) => i.period))];
  return (
    <>
      {periods.map((p) => (
        <section key={p || "all"} aria-label={p || undefined}>
          {p && <h2 className="period">{p}</h2>}
          <ul className="acts">
            {items.filter((i) => !p || i.period === p).map((i) => {
              const isOpen = open === i.id;
              const label = i.status === "done" ? (i.doneVersion === "minima" ? "feito em 2 min" : "feito") : i.status === "skipped" ? "fica para outro dia" : null;
              return (
                <li key={i.id} className={`act${i.id === next ? " act-next" : ""}`} data-st={i.status}>
                  <div className="act-row">
                    <button
                      type="button"
                      className="tick"
                      data-st={i.status}
                      disabled={pending || i.status !== "scheduled"}
                      aria-label={i.status === "scheduled" ? `Marcar como feito: ${i.title}` : `${i.title}: ${label}`}
                      onClick={() => act(i.id, () => P.complete(i.id, "completa"))}
                    >
                      {i.status !== "scheduled" && <Check />}
                    </button>
                    <button type="button" className="act-main" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i.id)}>
                      <span className="act-title">{i.title}</span>
                      <span className="act-meta">
                        <span>{i.time}</span>
                        <span className="tag" style={{ ["--c" as string]: i.color }}>{i.guard ? "Guarda · " : ""}{i.area}</span>
                        {i.carried && <span className="owed">pendência da semana</span>}
                        {label && <span>{label}</span>}
                      </span>
                    </button>
                    <span className="chev" aria-hidden="true">{isOpen ? "−" : "+"}</span>
                  </div>
                  {msg[i.id] && <p className="toast-ok" role="status" style={{ padding: "0 0 10px 58px" }}>{msg[i.id]}</p>}
                  {isOpen && (
                    <div className="act-more">
                      {i.carried && <p>Esta sessão ficou para trás durante a semana e veio para o último dia. Se não der hoje, ela vai para a revisão.</p>}
                      {anchorPhrase(i.anchor) && <p>{anchorPhrase(i.anchor)}.</p>}
                      {i.thread && <p className="small">↳ {i.thread}</p>}
                      {i.status === "scheduled" && (
                        <div className="row">
                          {i.minimumVersion && <button className="btn ghost sm" style={{ width: "auto" }} disabled={pending} onClick={() => act(i.id, () => P.complete(i.id, "minima"))}>Fiz a versão de 2 min</button>}
                          <button className="linkbtn" disabled={pending} onClick={() => act(i.id, () => P.skip(i.id))}>Hoje não</button>
                          <button className="linkbtn" disabled={pending} onClick={() => act(i.id, () => P.skip(i.id, "imprevisto"))}>Doença ou imprevisto</button>
                        </div>
                      )}
                      {i.status === "scheduled" && i.minimumVersion && <p className="small">Versão de 2 minutos: {inSentence(i.minimumVersion)}.</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}

/* "Agora": the one next micro-goal, big, with its two ways to count (full or 2-minute). One thing at a time. */
export type NowItem = { kind: "sessao" | "diaria"; id: string; title: string; goal: string | null; when: string; minimumVersion: string | null; day: string; late: boolean };

export function NowCard({ item }: { item: NowItem }) {
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      try {
        const r = (await fn()) as { error?: string; xp?: number; ok?: boolean } | undefined;
        setMsg(r?.error ? r.error : r?.xp ? `Feito! +${r.xp} XP.` : "Feito!");
        router.refresh();
      } catch {
        setMsg(OOPS);
      }
    });
  return (
    <section className="now" aria-labelledby="now-h">
      <span className="small" id="now-h">{item.late ? "Ficou para trás, ainda dá tempo" : "Agora"}</span>
      <p className="now-title">{item.title}</p>
      <p className="small">{[item.when, item.goal ? `Meta: ${item.goal}` : null].filter(Boolean).join(" · ")}</p>
      <div className="now-do">
        <button className="btn" disabled={pending} onClick={() => run(() => (item.kind === "sessao" ? P.complete(item.id, "completa") : markHabit(item.id, item.day, true)))}>Feito</button>
        {item.kind === "sessao" && item.minimumVersion && (
          <button className="btn ghost" disabled={pending} onClick={() => run(() => P.complete(item.id, "minima"))}>Fiz a versão de 2 min</button>
        )}
      </div>
      {item.kind === "sessao" && item.minimumVersion && <p className="small">Versão de 2 minutos: {inSentence(item.minimumVersion)}.</p>}
      {msg && <p className="toast-ok" role="status">{msg}</p>}
    </section>
  );
}
