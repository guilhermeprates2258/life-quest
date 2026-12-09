"use client";
/* Tasks of the week (owner, 2026-12-08): the errands a week asks for besides the micrometas, each tied to one area of
   the wheel. Used on Hoje (written on the day, "Já fiz") and in the weekly planning (on a day or any day). */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addTask, markTask, removeTask } from "@/app/acoes/actions";
import { OOPS } from "@/app/jornada/steps";
import { AXES, AXIS_KEYS, MICROS } from "@/domain/taxonomy";
import { TASK_RULE, TASK_SUGGEST, TASK_XP } from "@/domain/tasks";
import { WEEKDAYS } from "@/domain/plan";

export type TaskItem = { id: string; title: string; area: string; color: string; when: string; done: boolean; xp: number | null };

const Check = () => (
  <svg viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden="true"><path d="M1 4h1v1h1v1h1V5h1V4h1V3h1V2h1v1H8v1H7v1H6v1H5v1H4v1H3V7H2V6H1z" fill="currentColor" /></svg>
);

const xpText = (t: TaskItem) => (t.done && t.xp === 0 ? "sem XP: limite do dia" : t.xp ? `+${t.xp} XP` : `+${TASK_XP} XP`);

/** The list: on Hoje each row can be marked; in the planning the rows are read-only (marked on the day). */
export function TaskList({ items, markable }: { items: TaskItem[]; markable: boolean }) {
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const router = useRouter();
  const tap = (t: TaskItem) =>
    start(async () => {
      try {
        const r = await markTask(t.id, !t.done);
        setMsg((m) => ({ ...m, [t.id]: !r.ok ? r.error : t.done ? "" : r.capped ? "Feito. Sem XP: o limite de tarefas do dia já foi." : r.xp ? `+${r.xp} XP` : "Feito." }));
        router.refresh();
      } catch {
        setMsg((m) => ({ ...m, [t.id]: OOPS }));
      }
    });
  const remove = (t: TaskItem) => {
    if (!confirm(`Remover a tarefa “${t.title}”?`)) return;
    start(async () => {
      try {
        const r = await removeTask(t.id);
        if (r?.error) setMsg((m) => ({ ...m, [t.id]: r.error! }));
        router.refresh();
      } catch {
        setMsg((m) => ({ ...m, [t.id]: OOPS }));
      }
    });
  };
  if (!items.length) return null;
  return (
    <ul className="habits tasks">
      {items.map((t) => (
        <li key={t.id} data-done={t.done || undefined}>
          {markable ? (
            <button type="button" className="tick" data-st={t.done ? "done" : "scheduled"} disabled={pending} aria-pressed={t.done} aria-label={t.done ? `Desfazer: ${t.title}` : `Marcar como feita: ${t.title}`} onClick={() => tap(t)}>
              {t.done && <Check />}
            </button>
          ) : (
            <span className="tick" data-st={t.done ? "done" : "scheduled"} aria-hidden="true">{t.done && <Check />}</span>
          )}
          <span className="habit-main">
            <span className="act-title">{t.title}</span>
            <span className="act-meta">
              <span className="tag" style={{ ["--c" as string]: t.color }}>{t.area}</span>
              <span>{t.when}</span>
              <span>{xpText(t)}</span>
              {msg[t.id] ? <span className="toast-ok" role="status">{msg[t.id]}</span> : null}
            </span>
          </span>
          <button type="button" className="linkbtn task-rm" disabled={pending} aria-label={`Remover ${t.title}`} onClick={() => remove(t)}>✕</button>
        </li>
      ))}
    </ul>
  );
}

/** The form: title, area of the wheel, either the day of the week or "Já fiz" (on Hoje), then the suggestions. */
export function TaskForm({ weekStart, today, days, onToday = false }: { weekStart: string; today: string; /** the 7 dates of the week, when the day can be chosen */ days?: string[]; onToday?: boolean }) {
  const [f, setF] = useState({ title: "", microKey: "", day: onToday ? today : "", done: false });
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const submit = () =>
    start(async () => {
      setErr(null);
      setOk(null);
      try {
        const r = await addTask({ title: f.title, microKey: f.microKey, weekStart, day: f.day || null, done: f.done });
        if (!r.ok) return setErr(r.error);
        setOk(f.done ? (r.capped ? "Registrada. Sem XP: o limite de tarefas do dia já foi." : `Registrada: +${r.xp} XP`) : "Tarefa adicionada.");
        setF({ title: "", microKey: "", day: onToday ? today : "", done: false });
        router.refresh();
      } catch {
        setErr(OOPS);
      }
    });
  return (
    <div className="panel stack task-add">
      <label className="field">
        <span className="small">O que fazer</span>
        <input type="text" maxLength={60} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Ex.: Levar o carro ao mecânico" enterKeyHint="next" />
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
      {days && (
        <>
          <span className="small">Quando</span>
          <div className="chips" role="group" aria-label="Dia da tarefa">
            <button type="button" className="chip" aria-pressed={!f.day} onClick={() => setF({ ...f, day: "" })}>Qualquer dia</button>
            {days.map((d, i) => (
              <button key={d} type="button" className="chip" aria-pressed={f.day === d} disabled={d < today} onClick={() => setF({ ...f, day: d })}>{WEEKDAYS[i]} {d.slice(8, 10)}</button>
            ))}
          </div>
        </>
      )}
      {onToday && (
        <label className="task-done">
          <input type="checkbox" checked={f.done} onChange={(e) => setF({ ...f, done: e.target.checked })} /> Já fiz
        </label>
      )}
      {err && <p className="err" role="alert">{err}</p>}
      {ok && <p className="small" role="status">{ok}</p>}
      <button type="button" className="btn" disabled={pending || f.title.trim().length < 2 || !f.microKey} onClick={submit}>{pending ? "Salvando…" : "Adicionar tarefa"}</button>
      {/* the field comes first and the suggestions after it (owner, 2026-12-08, part 13) */}
      <span className="small">Sugestões: toque para preencher</span>
      <div className="suggest" role="group" aria-label="Sugestões">
        {TASK_SUGGEST.map(([title, key]) => (
          <button key={title} type="button" onClick={() => { setF({ ...f, title, microKey: key || f.microKey }); setErr(key ? null : "Escolha a área da roda desta tarefa."); }}>{title}</button>
        ))}
      </div>
      <p className="small">{TASK_RULE}</p>
    </div>
  );
}

/** A section with the list and a toggle that opens the form (closed by default: less to read at once). With `cta` (on
    Hoje) the closed section is one highlighted button, set apart from the micrometas above it (owner, 2026-12-08, part 13). */
export function TaskSection(props: { title: string; hint: string; items: TaskItem[]; markable: boolean; weekStart: string; today: string; days?: string[]; onToday?: boolean; empty?: string; cta?: boolean }) {
  const [open, setOpen] = useState(false);
  if (props.cta) {
    return (
      <section className="stack zone-task" data-open={open || undefined} style={{ gap: 8 }} aria-label={props.title}>
        {open ? (
          <>
            <div className="sec-head">
              <h2 className="period">{props.title}</h2>
              <button type="button" className="linkbtn" aria-expanded onClick={() => setOpen(false)}>Fechar</button>
            </div>
            <p className="small">{props.hint}</p>
            <TaskForm weekStart={props.weekStart} today={props.today} days={props.days} onToday={props.onToday} />
          </>
        ) : (
          <button type="button" className="btn task-cta" aria-expanded={false} onClick={() => setOpen(true)}>
            <span aria-hidden="true">+</span> {props.title}{props.items.length ? <> <small>{props.items.length}</small></> : null}
          </button>
        )}
        <TaskList items={props.items} markable={props.markable} />
      </section>
    );
  }
  return (
    <section className="stack" style={{ gap: 6 }} aria-label={props.title}>
      <div className="sec-head">
        <h2 className="period">{props.title}</h2>
        <button type="button" className="linkbtn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Fechar" : "+ Tarefa"}</button>
      </div>
      <p className="small">{props.hint}</p>
      {open && <TaskForm weekStart={props.weekStart} today={props.today} days={props.days} onToday={props.onToday} />}
      <TaskList items={props.items} markable={props.markable} />
      {!props.items.length && !open && props.empty && <p className="small">{props.empty}</p>}
    </section>
  );
}
