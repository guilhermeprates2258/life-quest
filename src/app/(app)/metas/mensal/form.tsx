"use client";
/* One question per screen: a number per goal, then the route, then the vision. */
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { saveMonthly } from "@/app/plano/actions";
import { routeStatus, type Measurable } from "@/domain/cascade";
import { RouteChip, fmtNum } from "@/components/Trail";

type G = { id: string; title: string; indicator: string; unit: string; last: number | null; measurable: Measurable };
const toNum = (s: string) => Number(s.trim().replace(",", "."));

export function MonthlyForm({ goals, today, statement }: { goals: G[]; today: string; statement: string }) {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Record<string, string>>(Object.fromEntries(goals.map((g) => [g.id, g.last != null ? String(g.last).replace(".", ",") : ""])));
  const [recognition, setRecognition] = useState(0);
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string>();
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const total = goals.length + 2;
  const results = goals.map((g) => ({ g, value: toNum(values[g.id] ?? ""), r: routeStatus(g.measurable, Number.isFinite(toNum(values[g.id] ?? "")) ? { value: toNum(values[g.id]!), date: today } : null) }));
  const off = results.filter((x) => x.r.route === "fora" || x.r.route === "atencao");

  if (done)
    return (
      <div className="stack" role="status">
        <div className="done-card">
          <span className="small">Análise do mês</span>
          <p className="lead">{off.length ? `${off.length === 1 ? "Uma meta saiu" : `${off.length} metas saíram`} da rota. Isso é informação, não fracasso.` : "Todas as metas na rota. Siga o plano."}</p>
        </div>
        {off.length > 0 && <p className="small">Para voltar: reduza o alvo do trimestre, aumente uma atividade da semana ou entenda o que travou na revisão da semana.</p>}
        {recognition > 0 && recognition < 5 && <p className="callout">Você se reconheceu pouco na visão este mês. Talvez seja hora de reescrevê-la. <Link href="/metas/visao">Reescrever a visão</Link></p>}
        {off.length > 0 && <Link className="btn" href="/semana/revisao">Entender o que travou</Link>}
        <Link className={off.length ? "btn ghost" : "btn"} href="/metas">Voltar para metas</Link>
      </div>
    );

  const g = goals[step];
  return (
    <>
      <div className="flow-top">
        {step > 0 ? <button className="linkbtn" onClick={() => setStep(step - 1)} aria-label="Voltar">← Voltar</button> : <Link className="linkbtn" href="/metas">Fechar</Link>}
        <div className="flow-bar" aria-hidden="true">{Array.from({ length: total }, (_, k) => <i key={k} data-on={k <= step} />)}</div>
        <span className="small">{step + 1} de {total}</span>
      </div>
      {g && (
        <div className="ask">
          <span className="small">{g.title}</span>
          <h2>Quanto está hoje: <em>{g.indicator}</em>?</h2>
          <label className="field">
            <span className="sr-only">{g.indicator} em {g.unit}</span>
            <span className="row" style={{ gap: 8 }}>
              <input type="text" inputMode="decimal" autoFocus value={values[g.id]} onChange={(e) => setValues((x) => ({ ...x, [g.id]: e.target.value }))} style={{ flex: 1 }} />
              <span>{g.unit}</span>
            </span>
          </label>
          <p className="sub">Meta em 1 ano: {fmtNum(g.measurable.target)} {g.unit}. Começou em {fmtNum(g.measurable.baseline)}.</p>
          <button className="btn" disabled={!Number.isFinite(toNum(values[g.id] ?? "")) || !(values[g.id] ?? "").trim()} onClick={() => setStep(step + 1)}>Continuar</button>
        </div>
      )}
      {step === goals.length && (
        <div className="ask">
          <h2>Você está <em>na rota</em>?</h2>
          <div className="rows">
            {results.map(({ g, value, r }) => (
              <div key={g.id} className="rowline">
                <span>{g.title}<span className="small"><br />{fmtNum(value)} {g.unit} · esperado {fmtNum(r.expected)}</span></span>
                <RouteChip route={r.route} />
              </div>
            ))}
          </div>
          <button className="btn" onClick={() => setStep(step + 1)}>Continuar</button>
        </div>
      )}
      {step === goals.length + 1 && (
        <div className="ask">
          <blockquote className="statement">{statement}</blockquote>
          <h2>Isso ainda é <em>você</em>?</h2>
          <div className="scale7" role="group" aria-label="Reconhecimento da visão de 1 a 7">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => <button key={n} type="button" aria-pressed={recognition === n} onClick={() => setRecognition(n)}>{n}</button>)}
          </div>
          <div className="row small" style={{ justifyContent: "space-between" }}><span>nada</span><span>totalmente</span></div>
          <label className="field"><span className="label">O mês em uma frase (opcional)</span><input type="text" maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          {err && <p className="err" role="alert">{err}</p>}
          <button
            className="btn"
            disabled={pending || !recognition}
            onClick={() =>
              start(async () => {
                const r = await saveMonthly({ readings: goals.map((x) => ({ goalId: x.id, value: values[x.id] })), recognition, note });
                if (r?.error) setErr(r.error);
                else { setDone(true); router.refresh(); }
              })
            }
          >
            {pending ? "Salvando…" : "Guardar a análise"}
          </button>
        </div>
      )}
    </>
  );
}
