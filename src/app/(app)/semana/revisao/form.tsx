"use client";
/* The weekly review as a short path, one question per screen, ending in a usable plan (owner, 2026-12-07):
   1. look back with the real numbers; 2. when a goal stalled: wish (0–10) → "se fosse fácil?" → what got in the way →
   a hypothesis the person confirms or corrects (methodology); 3. one sentence to carry; 4. choose which activities of
   each goal enter the next week. Nothing here judges the person. */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import * as P from "@/app/plano/actions";
import { saveWeekPlan } from "@/app/acoes/actions";
import { CAUSES, OBSTACLES, diagnose, type Obstacle } from "@/domain/review";
import { OOPS } from "@/app/jornada/steps";

type Goal = { id: string; title: string; planned: number; done: number; selfConcordance: number | null } | null;
type Step = "inicio" | "quer" | "facil" | "obstaculo" | "hipotese" | "nota" | "planejar";
export type PlanGoal = { id: string; title: string; starred: boolean; items: { id: string; title: string; detail: string; postponed: number; accumulates: boolean; guard: boolean; on: boolean }[] };
type Summary = { planned: number; done: number; skipped: number; noRecord: number; carried: number; message: string };

export function ReviewForm({ onlyPlan, goal, weekLabel, planLabel, planStarted, summary, goals, plan, areaOf, tasks }: { onlyPlan: boolean; goal: Goal; weekLabel: string; planLabel: string; planStarted: boolean; summary: Summary; goals: { title: string; planned: number; done: number }[]; plan: PlanGoal[]; areaOf: Record<string, string>; /** the tasks of the planned week (errands tied to the wheel), shown in the planning step */ tasks?: React.ReactNode }) {
  /* a week with nothing planned (a new account, say) has nothing to look back on: the review goes straight to planning */
  const emptyWeek = !onlyPlan && summary.planned === 0;
  const next = planStarted ? "esta semana" : "a próxima semana";
  const path: Step[] = onlyPlan || emptyWeek ? ["planejar"] : goal ? ["inicio", "quer", "facil", "obstaculo", "hipotese", "nota", "planejar"] : ["inicio", "nota", "planejar"];
  const [i, setI] = useState(0);
  const [want, setWant] = useState<number | null>(null);
  const [ifEasy, setIfEasy] = useState<boolean | null>(null);
  const [obstacle, setObstacle] = useState<Obstacle | null>(null);
  const [agreed, setAgreed] = useState<boolean | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [sel, setSel] = useState<Set<string>>(() => new Set(plan.flatMap((g) => g.items.filter((x) => x.on).map((x) => x.id))));
  const [err, setErr] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const step = path[i]!;
  const go = () => setI((n) => Math.min(path.length - 1, n + 1));
  const hypothesis = goal && want !== null && ifEasy !== null && obstacle ? diagnose({ want, ifEasy, obstacle, selfConcordance: goal.selfConcordance }) : null;
  const cause = agreed === false ? chosen : hypothesis;
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const pct = summary.planned ? Math.round((summary.done / summary.planned) * 100) : 0;

  if (saved) {
    return (
      <div className="stack" role="status">
        <div className="done-card">
          <span className="small">{onlyPlan ? "Planejamento guardado" : "Revisão e planejamento guardados"}</span>
          {cause ? <p className="lead"><b>{CAUSES[cause]?.name}.</b> {CAUSES[cause]?.action}</p> : <p className="lead">Semana de {planLabel} planejada: {sel.size} atividades. Boa semana.</p>}
        </div>
        <Link className="btn" href="/semana">Ver a semana</Link>
        {cause && <Link className="btn ghost" href="/plano?editar=semana">Ajustar horários e durações</Link>}
      </div>
    );
  }

  const top = (
    <div className="flow-top">
      {i > 0 ? <button className="linkbtn" onClick={() => setI((n) => n - 1)}>← Voltar</button> : <Link className="linkbtn" href="/semana">Fechar</Link>}
      <div className="flow-bar" aria-hidden="true">{path.map((p, k) => <i key={p} data-on={k <= i} />)}</div>
      <span className="small">{i + 1} de {path.length}</span>
    </div>
  );

  const save = () =>
    start(async () => {
      try {
        if (!onlyPlan) {
          const r = await P.saveReview({ goalId: goal?.id ?? null, want, ifEasy, obstacle, agreed, cause: agreed === false ? chosen : undefined, note });
          if (r.error) { setErr(r.error); return; }
        }
        const p = await saveWeekPlan([...sel]);
        if (p?.error) { setErr(p.error); return; }
        setSaved(true);
        router.refresh();
      } catch {
        setErr(OOPS);
      }
    });

  return (
    <>
      {top}
      <div className="ask">
        {step === "inicio" && (
          <>
            <span className="small">Semana de {weekLabel}</span>
            <h2>O que a semana mostrou</h2>
            <dl className="stats">
              <div><dt>Feitas</dt><dd>{summary.done}<small>/{summary.planned}</small></dd></div>
              <div><dt>Constância</dt><dd>{pct}%</dd></div>
              <div><dt>Adiadas</dt><dd>{summary.skipped + summary.noRecord}</dd></div>
            </dl>
            <p className="sub">{summary.message}</p>
            {goals.length > 0 && (
              <div className="rows">
                {goals.map((g) => <div key={g.title} className="rowline"><span>{g.title}</span><b>{g.done}/{g.planned}</b></div>)}
              </div>
            )}
            {summary.carried > 0 && <p className="small">{summary.carried === 1 ? "Uma sessão adiada foi" : `${summary.carried} sessões adiadas foram`} para o sábado.</p>}
            {goal && <p className="sub">Uma meta travou: <b>{goal.title}</b> ({goal.done} de {goal.planned}). Três perguntas rápidas para entender o que está no caminho. Não é sobre você.</p>}
            <button className="btn" onClick={go}>Continuar</button>
          </>
        )}
        {step === "quer" && (
          <>
            <h2>De 0 a 10, quanto você ainda quer isso?</h2>
            <p className="sub">{goal?.title}</p>
            <div className="scale11" role="group" aria-label="Quanto ainda quer, de 0 a 10">
              {Array.from({ length: 11 }, (_, n) => <button key={n} type="button" aria-pressed={want === n} onClick={() => { setWant(n); go(); }}>{n}</button>)}
            </div>
            <div className="ends"><span>nada</span><span>muito</span></div>
          </>
        )}
        {step === "facil" && (
          <>
            <h2>Se fosse fácil, você faria?</h2>
            <div className="choices">
              <button type="button" className="choice compact" aria-pressed={ifEasy === true} onClick={() => { setIfEasy(true); go(); }}>Sim</button>
              <button type="button" className="choice compact" aria-pressed={ifEasy === false} onClick={() => { setIfEasy(false); go(); }}>Não</button>
            </div>
          </>
        )}
        {step === "obstaculo" && (
          <>
            <h2>O que mais atrapalhou esta semana?</h2>
            <div className="choices">
              {OBSTACLES.map((o) => <button key={o.key} type="button" className="choice compact" aria-pressed={obstacle === o.key} onClick={() => { setObstacle(o.key); setAgreed(null); setChosen(null); go(); }}>{o.label}</button>)}
            </div>
          </>
        )}
        {step === "hipotese" && hypothesis && (
          <>
            <span className="small">O que eu entendi</span>
            <h2>{CAUSES[hypothesis]?.hypothesis}</h2>
            <p className="sub"><b>O que fazer:</b> {CAUSES[hypothesis]?.action}</p>
            {agreed !== false ? (
              <div className="choices">
                <button type="button" className="choice compact" onClick={() => { setAgreed(true); go(); }}>Faz sentido</button>
                <button type="button" className="choice compact" onClick={() => setAgreed(false)}>Não é isso</button>
              </div>
            ) : (
              <>
                <p className="sub">O que está mais perto?</p>
                <div className="choices">
                  {Object.entries(CAUSES).map(([k, c]) => <button key={k} type="button" className="choice compact" aria-pressed={chosen === Number(k)} onClick={() => { setChosen(Number(k)); go(); }}>{c.name}</button>)}
                </div>
              </>
            )}
          </>
        )}
        {step === "nota" && (
          <>
            <h2>O que funcionou e o que você leva desta semana?</h2>
            {cause && <p className="sub"><b>{CAUSES[cause]?.name}:</b> {CAUSES[cause]?.action}</p>}
            <label className="field">
              <span className="sr-only">Uma frase, se quiser</span>
              <input type="text" maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Uma frase, se quiser" enterKeyHint="next" />
            </label>
            <button className="btn" onClick={go}>Planejar {next}</button>
          </>
        )}
        {step === "planejar" && (
          <>
            <span className="small">Semana de {planLabel}</span>
            <h2>{planStarted ? "O que entra nesta semana?" : "O que entra na próxima semana?"}</h2>
            {emptyWeek && <p className="small">A semana de {weekLabel} não teve nada planejado, então a revisão vai direto ao planejamento.</p>}
            <p className="sub">Escolha as atividades de cada meta. Cada meta precisa de pelo menos uma; se uma não cabe agora, estacione-a em Metas.</p>
            <p className="rule">Regra da semana: o que você adiar volta no sábado. Exercício, alimentação e descanso não acumulam, e doença ou imprevisto nunca vira cobrança.</p>
            {plan.map((g) => (
              <div key={g.id} className="plan-goal">
                <b>{g.starred ? "★ " : ""}{g.title}</b>
                {g.items.map((x) => {
                  const on = sel.has(x.id) || x.guard;
                  return (
                    <button key={x.id} type="button" className="plan-act" aria-pressed={on} disabled={x.guard} onClick={() => toggle(x.id)}>
                      <span className="box">{on ? "✓" : ""}</span>
                      <span>
                        {x.title}
                        <small>{areaOf[x.id]} · {x.detail}{!x.accumulates ? " · não acumula" : ""}</small>
                        {x.postponed >= 2 && <small className="warn">Adiada {x.postponed} vezes nas últimas 4 semanas: que tal começar por ela?</small>}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
            {!onlyPlan && <p className="small">Horários, durações e dias continuam em Semana → Ajustar.</p>}
            {tasks}
            {err && <p className="err" role="alert">{err}</p>}
            <button className="btn" disabled={pending} onClick={save}>{pending ? "Guardando…" : onlyPlan ? "Guardar o planejamento" : "Guardar revisão e planejamento"}</button>
          </>
        )}
      </div>
    </>
  );
}
