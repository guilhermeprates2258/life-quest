"use client";
/* The check-in as a short path (Daylio): one activity per screen with three big choices, the reason only after
   "não deu" and always skippable, one optional sentence at the end, then what the day earned. Nothing is saved
   until the last step, and registered activities never change again (the XP ledger is append-only). */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import * as P from "@/app/plano/actions";
import { OBSTACLES } from "@/domain/review";
import { OOPS } from "@/app/jornada/steps";

export type CheckItem = { id: string; day: "hoje" | "ontem"; status: string; time: string; title: string; area: string; color: string; minimumVersion: string | null; doneVersion: string | null; skipReason: string | null; future: boolean };
type Choice = { status?: "completa" | "minima" | "nao"; reason?: string };
type Result = { xp: number; comeback: number; done: number; skipped: number; heavy: boolean };
const REASON = Object.fromEntries(OBSTACLES.map((o) => [o.key, o.label]));

export function CheckinForm({ items, value, initialReflection }: { items: CheckItem[]; value: string | null; initialReflection: string | null }) {
  const open = items.filter((i) => i.status === "scheduled");
  const [step, setStep] = useState(0);
  const [askReason, setAskReason] = useState(false);
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [reflection, setReflection] = useState(initialReflection ?? "");
  const [result, setResult] = useState<Result | null>(null);
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  const router = useRouter();
  const total = open.length + 1;
  const cur = open[step];

  const choose = (c: Choice) => {
    if (!cur) return;
    setChoices((x) => ({ ...x, [cur.id]: c }));
    if (c.status === "nao" && !askReason) { setAskReason(true); return; }
    setAskReason(false);
    setStep((n) => n + 1);
  };
  const back = () => { if (askReason) setAskReason(false); else setStep((n) => Math.max(0, n - 1)); };
  const save = () =>
    start(async () => {
      try {
        const entries = open.filter((i) => choices[i.id]?.status).map((i) => ({ id: i.id, status: choices[i.id]!.status, reason: choices[i.id]!.reason }));
        const r = await P.submitCheckin(entries, reflection);
        if (!r.ok) setErr(r.error);
        else { setResult(r); router.refresh(); }
      } catch {
        setErr(OOPS);
      }
    });

  if (result) {
    return (
      <div className="stack" role="status">
        <div className="done-card">
          <span className="small">Dia registrado</span>
          <span className="xp">{result.xp > 0 ? `+${result.xp} XP` : "Feito"}</span>
          <p className="lead">{result.done ? `${result.done} feito${result.done > 1 ? "s" : ""}` : "Nada marcado como feito"}{result.skipped ? `, ${result.skipped} para outro dia` : ""}. Isso conta.</p>
          {result.comeback > 0 && <p className="okmsg">Você voltou. Isso conta mais que não ter parado. +{result.comeback} XP de retomada.</p>}
        </div>
        {result.heavy && (
          <div className="help">
            <b>Se a vida está pesada, o plano encolhe com você.</b>
            <p className="small">Fique só com a linha de guarda e as versões de 2 minutos. Se estiver difícil demais, o CVV atende 24 h pelo 188. <Link href="/ajuda">Onde buscar ajuda</Link></p>
          </div>
        )}
        <Link className="btn" href="/mundo">Ver o herói no mundo</Link>
        <Link className="btn ghost" href="/hoje">Voltar para hoje</Link>
      </div>
    );
  }

  const top = (
    <div className="flow-top">
      {step > 0 || askReason ? <button className="linkbtn" onClick={back} aria-label="Voltar">← Voltar</button> : <Link className="linkbtn" href="/hoje">Fechar</Link>}
      <div className="flow-bar" aria-hidden="true">{Array.from({ length: total }, (_, k) => <i key={k} data-on={k <= step} />)}</div>
      <span className="small">{Math.min(step + 1, total)} de {total}</span>
    </div>
  );

  if (cur && askReason) {
    return (
      <>
        {top}
        <div className="ask">
          <h2>O que mais atrapalhou?</h2>
          <p className="sub">Opcional. Ajuda o app a ajustar a semana, sem cobrança.</p>
          <div className="choices">
            {OBSTACLES.map((o) => (
              <button key={o.key} type="button" className="choice compact" aria-pressed={choices[cur.id]?.reason === o.key} onClick={() => choose({ status: "nao", reason: o.key })}>{o.label}</button>
            ))}
          </div>
          <button className="linkbtn" onClick={() => choose({ status: "nao" })}>Pular</button>
        </div>
      </>
    );
  }

  if (cur) {
    const c = choices[cur.id];
    return (
      <>
        {top}
        <div className="ask">
          <span className="tag" style={{ ["--c" as string]: cur.color }}>{cur.day === "ontem" ? "Ontem · " : ""}{cur.time} · {cur.area}{cur.future ? " · ainda vai acontecer" : ""}</span>
          <h2>{cur.title}</h2>
          <div className="choices">
            <button type="button" className="choice" aria-pressed={c?.status === "completa"} onClick={() => choose({ status: "completa" })}><span className="ic" aria-hidden="true">✓</span><span>Fiz</span></button>
            {cur.minimumVersion && (
              <button type="button" className="choice" aria-pressed={c?.status === "minima"} onClick={() => choose({ status: "minima" })}>
                <span className="ic" aria-hidden="true">2’</span><span>Fiz a versão de 2 min<small>{cur.minimumVersion}</small></span>
              </button>
            )}
            <button type="button" className="choice" aria-pressed={c?.status === "nao"} onClick={() => choose({ status: "nao" })}><span className="ic" aria-hidden="true">–</span><span>Não deu hoje<small>Tudo bem. Amanhã tem de novo.</small></span></button>
          </div>
        </div>
      </>
    );
  }

  /* last step: one optional sentence and a recap */
  const recap = open.map((i) => ({ i, c: choices[i.id] }));
  const registered = items.filter((i) => i.status !== "scheduled");
  return (
    <>
      {open.length > 0 && top}
      <div className="ask">
        <h2>{value ? <>O que hoje te aproximou de “{value}”?</> : "O que hoje te aproximou de quem você quer ser?"}</h2>
        <label className="field">
          <span className="sr-only">Uma frase, se quiser</span>
          <input type="text" maxLength={280} value={reflection} onChange={(e) => setReflection(e.target.value)} placeholder="Uma frase, se quiser" />
        </label>
        {(recap.length > 0 || registered.length > 0) && (
          <div className="rows">
            {recap.map(({ i, c }) => (
              <div key={i.id} className="rowline"><span>{i.title}</span><span className="st" data-st={c?.status === "nao" ? "" : "done"}>{c?.status === "completa" ? "fiz" : c?.status === "minima" ? "2 min" : c?.status === "nao" ? (c.reason ? REASON[c.reason] : "não deu") : "—"}</span></div>
            ))}
            {registered.map((i) => (
              <div key={i.id} className="rowline"><span>{i.title}</span><span className="st" data-st={i.status === "done" ? "done" : ""}>{i.status === "done" ? (i.doneVersion === "minima" ? "2 min" : "feito") : i.skipReason ? REASON[i.skipReason] : "outro dia"}</span></div>
            ))}
          </div>
        )}
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn" disabled={pending || (!recap.some((r) => r.c?.status) && reflection.trim().length < 2)} onClick={save}>{pending ? "Guardando…" : "Guardar o dia"}</button>
      </div>
    </>
  );
}
