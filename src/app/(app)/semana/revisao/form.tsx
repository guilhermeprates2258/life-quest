"use client";
/* The weekly review as a short path, one question per screen. When a goal stalled: wish (0–10) → "se fosse
   fácil?" → what got in the way → a visible hypothesis the person confirms or corrects (methodology).
   Every week ends with one sentence to carry forward. Nothing here judges the person. */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import * as P from "@/app/plano/actions";
import { CAUSES, OBSTACLES, diagnose, type Obstacle } from "@/domain/review";
import { OOPS } from "@/app/jornada/steps";

type Goal = { id: string; title: string; planned: number; done: number; selfConcordance: number | null } | null;
type Step = "inicio" | "quer" | "facil" | "obstaculo" | "hipotese" | "nota";

export function ReviewForm({ goal, summary }: { goal: Goal; summary: string }) {
  const path: Step[] = goal ? ["inicio", "quer", "facil", "obstaculo", "hipotese", "nota"] : ["inicio", "nota"];
  const [i, setI] = useState(0);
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
  const step = path[i]!;
  const go = () => setI((n) => Math.min(path.length - 1, n + 1));
  const hypothesis = goal && want !== null && ifEasy !== null && obstacle ? diagnose({ want, ifEasy, obstacle, selfConcordance: goal.selfConcordance }) : null;
  const cause = agreed === false ? chosen : hypothesis;

  if (saved) {
    return (
      <div className="stack" role="status">
        <div className="done-card">
          <span className="small">Revisão guardada</span>
          {cause ? <p className="lead"><b>{CAUSES[cause]?.name}.</b> {CAUSES[cause]?.action}</p> : <p className="lead">Boa semana pela frente.</p>}
        </div>
        {cause && <Link className="btn" href="/plano?editar=semana">Ajustar as atividades</Link>}
        <Link className={cause ? "btn ghost" : "btn"} href="/semana">Voltar para a semana</Link>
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

  return (
    <>
      {top}
      <div className="ask">
        {step === "inicio" && (
          <>
            <h2>Revisão da semana</h2>
            <p className="sub">{summary}</p>
            {goal && <p className="sub">Uma meta travou: <b>{goal.title}</b> ({goal.done} de {goal.planned}). Três perguntas rápidas para entender o que está no caminho. Não é sobre você.</p>}
            <button className="btn" onClick={go}>Começar</button>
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
            <h2>O que você leva desta semana?</h2>
            {cause && <p className="sub"><b>{CAUSES[cause]?.name}:</b> {CAUSES[cause]?.action}</p>}
            <label className="field">
              <span className="sr-only">Uma frase, se quiser</span>
              <input type="text" maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Uma frase, se quiser" />
            </label>
            {err && <p className="err" role="alert">{err}</p>}
            <button
              className="btn"
              disabled={pending}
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
        )}
      </div>
    </>
  );
}
