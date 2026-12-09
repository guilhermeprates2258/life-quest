"use client";
/* Metas by horizon (owner, 2026-12-08, part 13): 5, 3 and 1 year, one open at a time so the person sees one horizon
   at once, and each with its own "objetivo" button. The 5- and 3-year objectives are kept here; the 1-year horizon is
   the goals themselves. */
import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { addObjective, markObjective, removeObjective } from "@/app/acoes/actions";
import { OOPS } from "@/app/jornada/steps";
import { AXES, AXIS_KEYS, MICROS, microByKey } from "@/domain/taxonomy";
import { microLabel } from "@/domain/plan";
import type { Horizon } from "@/domain/objectives";

export type HorizonItem = { h: 5 | 3 | 1; title: string; sub: string; count: number; body: ReactNode };

export function Horizons({ items, initial = 1 }: { items: HorizonItem[]; initial?: 5 | 3 | 1 }) {
  const [open, setOpen] = useState<number>(initial);
  return (
    <div className="hz-list">
      {items.map((it) => {
        const on = open === it.h;
        return (
          <section key={it.h} className="hz" data-open={on || undefined} aria-labelledby={`hz-${it.h}`}>
            <button type="button" className="hz-head" id={`hz-${it.h}`} aria-expanded={on} aria-controls={`hz-body-${it.h}`} onClick={() => setOpen(on ? 0 : it.h)}>
              <span className="hz-k"><b>{it.h}</b><small>{it.h === 1 ? "ano" : "anos"}</small></span>
              <span className="hz-t"><b>{it.title}</b><small>{it.sub}</small></span>
              <span className="hz-n" aria-label={`${it.count} ${it.h === 1 ? (it.count === 1 ? "meta" : "metas") : it.count === 1 ? "objetivo" : "objetivos"}`}>{it.count}</span>
              <span className="hz-ch" aria-hidden="true">{on ? "−" : "+"}</span>
            </button>
            {on && <div className="hz-body stack" id={`hz-body-${it.h}`}>{it.body}</div>}
          </section>
        );
      })}
    </div>
  );
}

const EXAMPLE: Record<Horizon, string> = { 5: "Ex.: Ter a casa própria quitada", 3: "Ex.: Juntar a entrada do apartamento" };

export type ObjectiveItem = { id: string; microKey: string; title: string; how: string | null; done: boolean };

/** The objectives of one horizon (5 or 3 years) and the button that opens the form for a new one. */
export function Objectives({ horizon, items }: { horizon: Horizon; items: ObjectiveItem[] }) {
  const [form, setForm] = useState(false);
  const [f, setF] = useState({ title: "", microKey: "", how: "" });
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const run = (fn: () => Promise<{ error?: string } | undefined | void>) =>
    start(async () => {
      setErr(null);
      try {
        const r = await fn();
        if (r && r.error) return setErr(r.error);
        router.refresh();
      } catch {
        setErr(OOPS);
      }
    });
  const save = () =>
    start(async () => {
      setErr(null);
      try {
        const r = await addObjective({ horizon, ...f });
        if (!r.ok) return setErr(r.error);
        setF({ title: "", microKey: "", how: "" });
        setForm(false);
        router.refresh();
      } catch {
        setErr(OOPS);
      }
    });
  return (
    <>
      {items.length ? (
        <ul className="obj-list">
          {items.map((o) => {
            const m = microByKey(o.microKey);
            const color = m ? AXES[m.axis].color : "var(--neo)";
            return (
              <li key={o.id} className="obj" style={{ ["--c" as string]: color }} data-done={o.done || undefined}>
                <div className="obj-main">
                  <span className="tag" style={{ ["--c" as string]: color }}>{microLabel(o.microKey)}</span>
                  <b>{o.title}</b>
                  {o.how && <small>Chego quando: {o.how}</small>}
                </div>
                <div className="obj-acts">
                  <button type="button" className="linkbtn" disabled={pending} aria-pressed={o.done} onClick={() => run(() => markObjective(o.id, !o.done))}>{o.done ? "Reabrir" : "Alcancei"}</button>
                  <button type="button" className="linkbtn task-rm" disabled={pending} aria-label={`Remover ${o.title}`} onClick={() => { if (confirm(`Remover o objetivo “${o.title}”?`)) run(() => removeObjective(o.id)); }}>✕</button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="small">Nenhum objetivo em {horizon} anos ainda.</p>
      )}
      {form ? (
        <div className="panel stack task-add">
          <span className="label">Novo objetivo · {horizon} anos</span>
          <label className="field">
            <span className="small">O que você quer ter alcançado</span>
            <input type="text" maxLength={80} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={EXAMPLE[horizon]} autoFocus />
          </label>
          <label className="field">
            <span className="small">Área da vida</span>
            <select value={f.microKey} onChange={(e) => setF({ ...f, microKey: e.target.value })}>
              <option value="">Escolha a área da roda</option>
              {AXIS_KEYS.map((ax) => (
                <optgroup key={ax} label={AXES[ax].full}>
                  {MICROS.filter((m) => m.axis === ax).map((m) => <option key={m.key} value={m.key}>{m.display}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="small">Como vou saber que cheguei (opcional)</span>
            <input type="text" maxLength={80} value={f.how} onChange={(e) => setF({ ...f, how: e.target.value })} placeholder="Ex.: Escritura no meu nome" />
          </label>
          {err && <p className="err" role="alert">{err}</p>}
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn ghost" disabled={pending} onClick={() => { setForm(false); setErr(null); }}>Cancelar</button>
            <button type="button" className="btn" disabled={pending || f.title.trim().length < 3 || !f.microKey} onClick={save}>{pending ? "Salvando…" : "Guardar objetivo"}</button>
          </div>
        </div>
      ) : (
        <>
          {err && <p className="err" role="alert">{err}</p>}
          <button type="button" className="btn" onClick={() => setForm(true)}>+ Novo objetivo em {horizon} anos</button>
        </>
      )}
    </>
  );
}
