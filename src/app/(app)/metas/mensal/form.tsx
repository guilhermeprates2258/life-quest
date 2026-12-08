"use client";
/* One question per screen: where each goal is (a number, or the milestones ready), then the route and a decision
   for what is off route, then the vision and how clear the direction feels. */
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { saveMonthly } from "@/app/plano/actions";
import { milestoneRoute, routeStatus, type Measurable, type Route } from "@/domain/cascade";
import { RouteChip, fmtNum } from "@/components/Trail";

type Num = { id: string; title: string; kind: "numero"; indicator: string; unit: string; last: number | null; measurable: Measurable };
type Mil = { id: string; title: string; kind: "marcos"; startDate: string; milestones: { label: string; date: string; opensOn?: string; text: string; done: boolean }[] };
type G = Num | Mil;
type Decision = "manter" | "ajustar" | "estacionar";
const toNum = (s: string) => Number(s.trim().replace(",", "."));
const DECISIONS: { key: Decision; label: string; hint: string }[] = [
  { key: "manter", label: "Manter o rumo", hint: "foi um mês atípico; o plano continua" },
  { key: "ajustar", label: "Ajustar", hint: "mudar o alvo, as atividades ou o prazo" },
  { key: "estacionar", label: "Estacionar", hint: "a prioridade mudou; pausa sem cobrança" },
];

type Area = { key: string; label: string; hint: string; score: number | null; goal: string | null };

export function MonthlyForm({ goals, today, statement, areas }: { goals: G[]; today: string; statement: string; areas: Area[] }) {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Record<string, string>>(Object.fromEntries(goals.filter((g): g is Num => g.kind === "numero").map((g) => [g.id, g.last != null ? String(g.last).replace(".", ",") : ""])));
  const [ms, setMs] = useState<Record<string, boolean[]>>(Object.fromEntries(goals.filter((g): g is Mil => g.kind === "marcos").map((g) => [g.id, g.milestones.map((m) => m.done)])));
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [recognition, setRecognition] = useState(0);
  const [clarity, setClarity] = useState(0);
  const [note, setNote] = useState("");
  /* the wheel, again, for the areas of the goals: is life itself better there, not only the number? */
  const [wheel, setWheel] = useState<Record<string, number | null>>(Object.fromEntries(areas.map((a) => [a.key, a.score])));
  const [earned, setEarned] = useState(0);
  const [err, setErr] = useState<string>();
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const total = goals.length + 3;
  const results = goals.map((g) => {
    if (g.kind === "marcos") {
      const r = milestoneRoute(g.startDate, ms[g.id]!, today);
      return { g, route: r.route as Route, text: `${r.done} de 4 marcos · ${r.due} vencido${r.due === 1 ? "" : "s"} até agora` };
    }
    const v = toNum(values[g.id] ?? "");
    const r = routeStatus(g.measurable, Number.isFinite(v) && (values[g.id] ?? "").trim() ? { value: v, date: today } : null);
    return { g, route: r.route, text: `${fmtNum(v)} ${g.unit} · esperado ${fmtNum(r.expected)}` };
  });
  const off = results.filter((x) => x.route === "fora" || x.route === "atencao");
  const decided = (id: string) => decisions[id] ?? "manter";

  if (done) {
    const adjust = off.filter((x) => decided(x.g.id) === "ajustar");
    const parked = off.filter((x) => decided(x.g.id) === "estacionar");
    return (
      <div className="stack" role="status">
        <div className="done-card">
          <span className="small">Autoavaliação do mês{earned ? ` · +${earned} XP para o herói` : ""}</span>
          <p className="lead">{off.length ? `${off.length === 1 ? "Uma meta saiu" : `${off.length} metas saíram`} da rota, e você decidiu o que fazer. Isso é informação, não fracasso.` : "Todas as metas na rota. Siga o plano."}</p>
        </div>
        {parked.length > 0 && <p className="small">Estacionada{parked.length > 1 ? "s" : ""}: {parked.map((x) => x.g.title).join(", ")}. As atividades param a partir de agora; nada foi apagado.</p>}
        {adjust.map((x) => <Link key={x.g.id} className="btn" href={`/metas/${x.g.id}`}>Ajustar: {x.g.title}</Link>)}
        {recognition > 0 && recognition < 5 && <p className="callout">Você se reconheceu pouco na visão este mês. Talvez seja hora de reescrevê-la. <Link href="/metas/visao">Reescrever a visão</Link></p>}
        <Link className={adjust.length ? "btn ghost" : "btn"} href="/metas">Voltar para metas</Link>
      </div>
    );
  }

  const g = goals[step];
  return (
    <>
      <div className="flow-top">
        {step > 0 ? <button className="linkbtn" onClick={() => setStep(step - 1)} aria-label="Voltar">← Voltar</button> : <Link className="linkbtn" href="/metas">Fechar</Link>}
        <div className="flow-bar" aria-hidden="true">{Array.from({ length: total }, (_, k) => <i key={k} data-on={k <= step} />)}</div>
        <span className="small">{step + 1} de {total}</span>
      </div>
      {g && g.kind === "numero" && (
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
      {g && g.kind === "marcos" && (
        <div className="ask">
          <span className="small">{g.title}</span>
          <h2>Quais marcos <em>já estão prontos</em>?</h2>
          <div className="stack" style={{ gap: 6 }}>
            {g.milestones.map((m, i) => (
              <button key={m.label} type="button" className="choice" aria-pressed={ms[g.id]![i]} disabled={!m.done && !!m.opensOn && m.opensOn > today} onClick={() => setMs((x) => ({ ...x, [g.id]: x[g.id]!.map((d, k) => (k === i ? !d : d)) }))}>
                <span className="ic" aria-hidden="true">{ms[g.id]![i] ? "✓" : m.label}</span>
                <span>{m.text}<small>{m.label} · {!m.done && m.opensOn && m.opensOn > today ? `abre em ${m.opensOn.slice(8, 10)}/${m.opensOn.slice(5, 7)}` : `até ${m.date.slice(8, 10)}/${m.date.slice(5, 7)}`}</small></span>
              </button>
            ))}
          </div>
          <button className="btn" onClick={() => setStep(step + 1)}>Continuar</button>
        </div>
      )}
      {step === goals.length && (
        <div className="ask">
          <h2>Você está <em>na rota</em>?</h2>
          <div className="rows">
            {results.map(({ g, route, text }) => (
              <div key={g.id} className="stack" style={{ gap: 8, padding: "10px 0", borderBottom: "1px solid var(--hair)" }}>
                <div className="rowline" style={{ border: 0, padding: 0 }}>
                  <span>{g.title}<span className="small"><br />{text}</span></span>
                  <RouteChip route={route} />
                </div>
                {(route === "fora" || route === "atencao") && (
                  <div className="decide" role="group" aria-label={`O que fazer com ${g.title}`}>
                    {DECISIONS.map((d) => <button key={d.key} type="button" aria-pressed={decided(g.id) === d.key} title={d.hint} onClick={() => setDecisions((x) => ({ ...x, [g.id]: d.key }))}>{d.label}</button>)}
                  </div>
                )}
              </div>
            ))}
          </div>
          {off.length > 0 && <p className="small">{DECISIONS.find((d) => d.key === decided(off[0]!.g.id))!.hint.replace(/^./, (c) => c.toUpperCase())}.</p>}
          <button className="btn" onClick={() => setStep(step + 1)}>Continuar</button>
        </div>
      )}
      {step === goals.length + 1 && (
        <div className="ask">
          <span className="small">Roda da vida</span>
          <h2>E a <em>vida</em> nessas áreas, de 0 a 10?</h2>
          <p className="sub">A meta é o caminho; a nota mostra se a área está melhorando de verdade. Vale a nota de hoje.</p>
          {areas.map((a) => (
            <div key={a.key} className="stack" style={{ gap: 4 }}>
              <span className="label">{a.label}{a.goal ? <span className="small"> · {a.goal}</span> : null}</span>
              <span className="small">{a.hint}{a.score !== null ? ` · última nota: ${a.score}` : ""}</span>
              <div className="scale11" role="group" aria-label={`Nota de ${a.label} de 0 a 10`}>
                {Array.from({ length: 11 }, (_, k) => <button key={k} type="button" aria-pressed={wheel[a.key] === k} onClick={() => setWheel((w) => ({ ...w, [a.key]: k }))}>{k}</button>)}
              </div>
            </div>
          ))}
          <button className="btn" onClick={() => setStep(step + 1)}>Continuar</button>
        </div>
      )}
      {step === goals.length + 2 && (
        <div className="ask">
          <blockquote className="statement">{statement}</blockquote>
          <h2>Isso ainda é <em>você</em>?</h2>
          <div className="scale7" role="group" aria-label="Reconhecimento da visão de 1 a 7">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => <button key={n} type="button" aria-pressed={recognition === n} onClick={() => setRecognition(n)}>{n}</button>)}
          </div>
          <div className="row small" style={{ justifyContent: "space-between" }}><span>nada</span><span>totalmente</span></div>
          <span className="label">Quão clara está a direção da sua vida agora? <span className="small">(opcional)</span></span>
          <div className="scale7" role="group" aria-label="Clareza da direção de 1 a 7">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => <button key={n} type="button" aria-pressed={clarity === n} onClick={() => setClarity(clarity === n ? 0 : n)}>{n}</button>)}
          </div>
          <label className="field"><span className="label">O mês em uma frase (opcional)</span><input type="text" maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          {err && <p className="err" role="alert">{err}</p>}
          <button
            className="btn"
            disabled={pending || !recognition}
            onClick={() =>
              start(async () => {
                const r = await saveMonthly({
                  readings: goals.filter((x): x is Num => x.kind === "numero").map((x) => ({ goalId: x.id, value: values[x.id] })),
                  milestones: goals.filter((x): x is Mil => x.kind === "marcos").map((x) => ({ goalId: x.id, done: ms[x.id] })),
                  decisions: off.map((x) => ({ goalId: x.g.id, decision: decided(x.g.id), route: x.route })),
                  recognition,
                  clarity: clarity || null,
                  note,
                  wheel: Object.entries(wheel).filter(([, v]) => v !== null).map(([key, score]) => ({ key, score })),
                });
                if (r?.error) setErr(r.error);
                else { setEarned(r?.xp ?? 0); setDone(true); router.refresh(); }
              })
            }
          >
            {pending ? "Salvando…" : "Guardar a autoavaliação"}
          </button>
        </div>
      )}
    </>
  );
}
