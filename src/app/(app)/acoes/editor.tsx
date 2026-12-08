"use client";
/* The daily actions list and its form. One form for creating and editing (no modal: on a phone the keyboard and a
   modal fight for the screen). Water can only change its amount. */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { removeHabit, saveHabit } from "@/app/acoes/actions";
import { WEEKDAYS } from "@/domain/plan";
import { OOPS } from "@/app/jornada/steps";

type Habit = { id: string; title: string; target: string | null; goalId: string | null; days: number; water: boolean };
type Goal = { id: string; title: string };
const EMPTY = { title: "", target: "", goalId: "", days: 127 };

const daysText = (mask: number) => (mask === 127 ? "Todo dia" : mask === 0b0111110 ? "Seg a sex" : WEEKDAYS.filter((_, i) => mask & (1 << i)).join(", "));

export function HabitEditor({ habits, goals, suggestions, uncovered, initialGoal }: { habits: Habit[]; goals: Goal[]; suggestions: { title: string; goalId: string }[]; uncovered: number[]; initialGoal?: string }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [f, setF] = useState(initialGoal ? { ...EMPTY, goalId: initialGoal } : EMPTY);
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  const router = useRouter();
  const goalTitle = (id: string | null) => goals.find((g) => g.id === id)?.title ?? null;
  const cur = habits.find((h) => h.id === editing);
  const water = !!cur?.water;

  const edit = (h: Habit) => {
    setEditing(h.id);
    setF({ title: h.title, target: h.target ?? "", goalId: h.goalId ?? "", days: h.days });
    setErr(undefined);
    requestAnimationFrame(() => document.getElementById("acao-form")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const reset = () => { setEditing(null); setF(EMPTY); setErr(undefined); };
  const run = (fn: () => Promise<{ error?: string } | undefined>, after?: () => void) =>
    start(async () => {
      try {
        const r = await fn();
        if (r?.error) setErr(r.error);
        else { after?.(); router.refresh(); }
      } catch {
        setErr(OOPS);
      }
    });

  return (
    <>
      <section className="stack" style={{ gap: 6 }} aria-labelledby="cobertura">
        <h2 className="period" id="cobertura">Um passo por dia rumo às metas</h2>
        <div className="cover" role="list">
          {WEEKDAYS.map((d, i) => (
            <span key={d} role="listitem" data-ok={!uncovered.includes(i)} aria-label={`${d}: ${uncovered.includes(i) ? "sem passo ligado a meta" : "tem passo ligado a meta"}`}>
              {d}<b>{uncovered.includes(i) ? "–" : "✓"}</b>
            </span>
          ))}
        </div>
        {uncovered.length > 0 && <p className="small">Os dias com “–” não têm nenhuma ação ou sessão ligada a uma meta. Uma ação de 2 minutos resolve.</p>}
      </section>

      <section aria-labelledby="minhas-acoes">
        <h2 className="period" id="minhas-acoes">Minhas ações</h2>
        <div>
          {habits.map((h) => (
            <div key={h.id} className="hrow">
              <span><b>{h.title}</b>{h.target ? <span className="small"> · {h.target}</span> : null}</span>
              <button type="button" className="linkbtn" onClick={() => edit(h)} aria-label={`Editar ${h.title}`}>Editar</button>
              <span className="small">{daysText(h.days)}{goalTitle(h.goalId) ? ` · meta: ${goalTitle(h.goalId)}` : h.water ? " · o corpo precisa todo dia" : " · cuidado pessoal (sem XP)"}</span>
            </div>
          ))}
        </div>
      </section>

      {suggestions.length > 0 && !editing && (
        <section className="stack" style={{ gap: 6 }} aria-labelledby="sugestoes">
          <h2 className="period" id="sugestoes">Sugestões do seu plano</h2>
          <p className="small">As versões de 2 minutos que você escreveu para as atividades das metas. Toque para usar como ação diária.</p>
          <div className="suggest">
            {suggestions.map((x) => (
              <button key={`${x.goalId}:${x.title}`} type="button" onClick={() => setF({ title: x.title, target: "", goalId: x.goalId, days: 127 })}>
                + {x.title}
                <small>{goals.find((g) => g.id === x.goalId)?.title ?? ""}</small>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="panel stack" id="acao-form" aria-labelledby="form-t">
        <span className="label" id="form-t">{editing ? `Editar: ${cur?.title}` : "Nova ação diária"}</span>
        <label className="field">
          <span className="small">O que fazer</span>
          <input type="text" maxLength={60} value={f.title} disabled={water} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Ex.: Ler uma página" enterKeyHint="next" />
        </label>
        <label className="field">
          <span className="small">Quanto (opcional)</span>
          <input type="text" maxLength={30} value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} placeholder={water ? "Ex.: 2 L" : "Ex.: 10 páginas, 5 min"} enterKeyHint="done" />
        </label>
        {!water && (
          <label className="field">
            <span className="small">Ajuda qual meta?</span>
            <select value={f.goalId} onChange={(e) => setF({ ...f, goalId: e.target.value })}>
              <option value="">Nenhuma meta</option>
              {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
            </select>
          </label>
        )}
        {!water && <span className="small">{f.goalId ? "Ligada a uma meta: dá XP uma vez por dia." : "Sem meta: não dá XP, mas enche a vida do herói."}</span>}
        <span className="small">Dias{water ? ": todos (o corpo precisa de água todo dia)" : ""}</span>
        <div className="seven" role="group" aria-label="Dias da semana">
          {WEEKDAYS.map((d, i) => (
            <button key={d} type="button" disabled={water} aria-pressed={Boolean(f.days & (1 << i))} onClick={() => setF({ ...f, days: f.days ^ (1 << i) })}>{d}</button>
          ))}
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn" disabled={pending || f.title.trim().length < 2 || !f.days} onClick={() => run(() => saveHabit(editing, { title: f.title, target: f.target, goalId: f.goalId || null, days: f.days }), reset)}>
          {pending ? "Salvando…" : editing ? "Salvar alterações" : "Adicionar ação"}
        </button>
        {editing && (
          <div className="row" style={{ justifyContent: "space-between" }}>
            <button type="button" className="linkbtn" onClick={reset}>Cancelar</button>
            {!water && <button type="button" className="linkbtn" style={{ color: "var(--danger)" }} disabled={pending} onClick={() => run(() => removeHabit(editing), reset)}>Remover ação</button>}
          </div>
        )}
      </section>
    </>
  );
}
