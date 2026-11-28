"use client";
/* Today's steps and the daily check-in. The 2-minute version always counts: showing up matters more than size. */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import * as P from "@/app/plano/actions";
import { OOPS } from "@/app/jornada/steps";

type Item = { id: string; status: string; time: string; title: string; area: string; color: string; guard: boolean; anchor: string | null; minimumVersion: string | null; thread: string | null };

export function TodayList({ items }: { items: Item[] }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<Record<string, string>>({});
  const router = useRouter();
  const act = (id: string, fn: () => Promise<{ ok?: boolean; error?: string; xp?: number; comeback?: number; reason?: string } | undefined>) =>
    start(async () => {
      try {
        const r = await fn();
        if (r && "error" in r && r.error) setMsg((m) => ({ ...m, [id]: r.error! }));
        else if (r && "xp" in r) {
          const parts = [r.xp ? `+${r.xp} XP` : r.reason === "teto_diario" ? "Feito! O XP de hoje já chegou ao teto." : "Feito!"];
          if (r.comeback) parts.push(`+${r.comeback} XP de retomada: que bom te ver de volta.`);
          setMsg((m) => ({ ...m, [id]: parts.join(" ") }));
        }
        router.refresh();
      } catch {
        setMsg((m) => ({ ...m, [id]: OOPS }));
      }
    });
  return (
    <div className="stack">
      {items.map((i) => (
        <article key={i.id} className="task" data-st={i.status}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="when">{i.time}</span>
            <span className="tag" style={{ ["--c" as string]: i.color }}>{i.guard ? "guarda" : "foco"} · {i.area}</span>
          </div>
          <h3>{i.title}</h3>
          {i.anchor && <span className="small">Depois de {i.anchor}</span>}
          {i.thread && <span className="small">↳ {i.thread}</span>}
          {i.status === "scheduled" ? (
            <>
              <button className="btn sm" disabled={pending} onClick={() => act(i.id, () => P.complete(i.id, "completa"))}>Fiz</button>
              {i.minimumVersion && <button className="btn ghost sm" disabled={pending} onClick={() => act(i.id, () => P.complete(i.id, "minima"))}>Fiz a versão de 2 min: {i.minimumVersion}</button>}
              <button className="btn ghost sm" disabled={pending} onClick={() => act(i.id, () => P.skip(i.id))}>Hoje não</button>
            </>
          ) : (
            <b className="small" style={{ color: i.status === "done" ? "var(--ok)" : "var(--muted)" }}>{i.status === "done" ? "✓ Feito" : "Ficou para outro dia"}</b>
          )}
          {msg[i.id] && <p className={msg[i.id]!.startsWith("+") || msg[i.id]!.startsWith("Feito") ? "okmsg" : "err"} role="status">{msg[i.id]}</p>}
        </article>
      ))}
    </div>
  );
}

export function Reflection({ value, initial }: { value: string | null; initial: string | null }) {
  const [text, setText] = useState(initial ?? "");
  const [state, setState] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <div className="panel stack">
      <label className="field">
        <span className="label">Uma frase, se quiser</span>
        <span className="small">{value ? `O que hoje te aproximou de “${value}”?` : "O que hoje te aproximou de quem você quer ser?"}</span>
        <input type="text" maxLength={280} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      {state && <p className={state === "Guardado." ? "okmsg" : "err"} role="status">{state}</p>}
      <button className="btn ghost sm" disabled={pending || text.trim().length < 2} onClick={() => start(async () => { try { const r = await P.saveReflection(text); setState(r?.error ?? "Guardado."); } catch { setState(OOPS); } })}>Guardar</button>
    </div>
  );
}
