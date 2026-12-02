"use client";
/* Weekly review. When a goal stalled, three short questions lead to a visible hypothesis that the person confirms
   or corrects (methodology: "Hipótese visível e corrigível"). Otherwise, one sentence to carry into next week. */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import * as P from "@/app/plano/actions";
import { CAUSES, OBSTACLES, diagnose, type Obstacle } from "@/domain/review";
import { OOPS } from "@/app/jornada/steps";

type Goal = { id: string; title: string; planned: number; done: number; selfConcordance: number | null } | null;

export function ReviewForm({ goal }: { goal: Goal }) {
  const [want, setWant] = useState<number | null>(null);
  const [ifEasy, setIfEasy] = useState<boolean | null>(null);
  const [obstacle, setObstacle] = useState<Obstacle | null>(null);
  const [agreed, setAgreed] = useState<boolean | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const answered = goal ? want !== null && ifEasy !== null && obstacle !== null : true;
  const hypothesis = goal && answered ? diagnose({ want: want!, ifEasy: ifEasy!, obstacle: obstacle!, selfConcordance: goal.selfConcordance }) : null;
  const cause = agreed === false ? chosen : hypothesis;

  if (saved) {
    return (
      <div className="stack" role="status">
        <div className="panel neo stack">
          <span className="kicker">Revisão guardada</span>
          {cause ? <p className="lead"><b>{CAUSES[cause]?.name}.</b> {CAUSES[cause]?.action}</p> : <p className="lead">Boa semana pela frente.</p>}
        </div>
        <Link className="btn" href="/plano?editar=semana">Ajustar as atividades da semana</Link>
        <Link className="btn ghost" href="/semana">Voltar para a semana</Link>
      </div>
    );
  }

  return (
    <>
      {goal && (
        <div className="panel stack">
          <span className="label">A meta que travou</span>
          <p className="lead"><b>{goal.title}</b>: {goal.done} de {goal.planned} nesta semana. Não é sobre você; é sobre o que está no caminho.</p>
          <span className="small">De 0 a 10, quanto você ainda quer isso?</span>
          <div className="seven" style={{ gridTemplateColumns: "repeat(11, 1fr)" }} role="group" aria-label="Quanto ainda quer, de 0 a 10">
            {Array.from({ length: 11 }, (_, n) => <button key={n} type="button" aria-pressed={want === n} onClick={() => setWant(n)}>{n}</button>)}
          </div>
          <span className="small">Se fosse fácil, você faria?</span>
          <div className="pair">
            <button type="button" className="chip" aria-pressed={ifEasy === true} onClick={() => setIfEasy(true)}>Sim</button>
            <button type="button" className="chip" aria-pressed={ifEasy === false} onClick={() => setIfEasy(false)}>Não</button>
          </div>
          <span className="small">O que mais atrapalhou esta semana?</span>
          <div className="reasons" role="group" aria-label="O que mais atrapalhou">
            {OBSTACLES.map((o) => <button key={o.key} type="button" aria-pressed={obstacle === o.key} onClick={() => setObstacle(o.key)}>{o.label}</button>)}
          </div>
        </div>
      )}
      {hypothesis && (
        <div className="panel neo stack" aria-live="polite">
          <span className="kicker">O que eu entendi</span>
          <p className="lead">{CAUSES[hypothesis]?.hypothesis}</p>
          <p className="small"><b>O que fazer:</b> {CAUSES[hypothesis]?.action}</p>
          <div className="pair">
            <button type="button" className="chip" aria-pressed={agreed === true} onClick={() => setAgreed(true)}>Faz sentido</button>
            <button type="button" className="chip" aria-pressed={agreed === false} onClick={() => setAgreed(false)}>Não é isso</button>
          </div>
          {agreed === false && (
            <div className="stack" style={{ gap: 6 }}>
              <span className="small">O que está mais perto?</span>
              <div className="reasons" role="group" aria-label="Escolha a causa">
                {Object.entries(CAUSES).map(([k, c]) => <button key={k} type="button" aria-pressed={chosen === Number(k)} onClick={() => setChosen(Number(k))}>{c.name}</button>)}
              </div>
              {chosen && <p className="small"><b>O que fazer:</b> {CAUSES[chosen]?.action}</p>}
            </div>
          )}
        </div>
      )}
      <label className="field panel">
        <span className="label">O que você leva desta semana? (opcional)</span>
        <input type="text" maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {err && <p className="err" role="alert">{err}</p>}
      <button
        className="btn"
        disabled={pending || !answered || (goal !== null && (agreed === null || (agreed === false && !chosen)))}
        onClick={() =>
          start(async () => {
            try {
              const r = await P.saveReview({ goalId: goal?.id ?? null, want, ifEasy, obstacle, agreed, cause: agreed === false ? chosen : undefined, note });
              if (r.error) setErr(r.error);
              else { setSaved(true); router.refresh(); }
            } catch {
              setErr(OOPS);
            }
          })
        }
      >
        Guardar a revisão
      </button>
    </>
  );
}
