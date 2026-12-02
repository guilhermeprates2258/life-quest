"use client";
/* The check-in: one row per activity (did it / the 2-minute version / not today + what got in the way), one
   optional sentence, one button. Registered rows are shown, never editable: XP is append-only. */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import * as P from "@/app/plano/actions";
import { OBSTACLES } from "@/domain/review";
import { OOPS } from "@/app/jornada/steps";

export type CheckItem = { id: string; day: "hoje" | "ontem"; status: string; time: string; title: string; area: string; color: string; minimumVersion: string | null; doneVersion: string | null; skipReason: string | null; future: boolean };
type Choice = { status?: "completa" | "minima" | "nao"; reason?: string };

const REASON_LABEL = Object.fromEntries(OBSTACLES.map((o) => [o.key, o.label]));

export function CheckinForm({ items, value, initialReflection }: { items: CheckItem[]; value: string | null; initialReflection: string | null }) {
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [reflection, setReflection] = useState(initialReflection ?? "");
  const [result, setResult] = useState<{ xp: number; comeback: number; done: number; skipped: number; heavy: boolean } | null>(null);
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  const router = useRouter();
  const open = items.filter((i) => i.status === "scheduled");
  const set = (id: string, c: Choice) => setChoices((x) => ({ ...x, [id]: { ...x[id], ...c } }));
  const chosen = Object.values(choices).filter((c) => c.status).length;

  if (result) {
    return (
      <div className="stack" role="status">
        <div className="panel neo stack">
          <span className="kicker">Check-in guardado</span>
          <p className="xp">{result.xp > 0 ? `+${result.xp} XP` : "Registrado"}</p>
          <p className="lead">{result.done} feito{result.done === 1 ? "" : "s"}{result.skipped ? ` · ${result.skipped} para outro dia` : ""}.</p>
          {result.comeback > 0 && <p className="okmsg">Você voltou. Isso conta mais que não ter parado. +{result.comeback} XP de retomada.</p>}
        </div>
        {result.heavy && (
          <div className="help">
            <b>Se a vida está pesada, o plano encolhe com você.</b>
            <p className="small">Reduza ao mínimo e proteja só a sua linha de guarda. Se estiver difícil demais, o CVV atende 24 h pelo 188. <Link href="/ajuda">Onde buscar ajuda</Link></p>
          </div>
        )}
        <Link className="btn" href="/hoje">Voltar para hoje</Link>
        <Link className="btn ghost" href="/mundo">Ver o herói no mundo</Link>
      </div>
    );
  }

  return (
    <>
      {!items.length && <p className="lead">Nada planejado para hoje nem pendente de ontem.</p>}
      {items.map((i) => {
        const c = choices[i.id] ?? {};
        const registered = i.status !== "scheduled";
        return (
          <article key={i.id} className="task" data-st={registered ? i.status : undefined}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <span className="when">{i.day === "ontem" ? "Ontem · " : ""}{i.time}</span>
              <span className="tag" style={{ ["--c" as string]: i.color }}>{i.area}</span>
            </div>
            <h3>{i.title}</h3>
            {registered ? (
              <b className="small" style={{ color: i.status === "done" ? "var(--ok)" : "var(--muted)" }}>
                {i.status === "done" ? (i.doneVersion === "minima" ? "✓ Feito na versão de 2 min" : "✓ Feito") : `Ficou para outro dia${i.skipReason ? ` · ${REASON_LABEL[i.skipReason]}` : ""}`}
              </b>
            ) : (
              <>
                <div className="seg" role="group" aria-label={`O que aconteceu com ${i.title}`}>
                  <button type="button" data-v="completa" aria-pressed={c.status === "completa"} onClick={() => set(i.id, { status: "completa" })}>Fiz</button>
                  <button type="button" data-v="minima" aria-pressed={c.status === "minima"} onClick={() => set(i.id, { status: "minima" })} disabled={!i.minimumVersion}>2 min</button>
                  <button type="button" data-v="nao" aria-pressed={c.status === "nao"} onClick={() => set(i.id, { status: "nao" })}>Não fiz</button>
                </div>
                {c.status === "minima" && i.minimumVersion && <span className="small">Versão de 2 min: {i.minimumVersion}</span>}
                {c.status === "nao" && (
                  <div className="stack" style={{ gap: 6 }}>
                    <span className="small">O que mais atrapalhou? (opcional)</span>
                    <div className="reasons" role="group" aria-label="O que mais atrapalhou">
                      {OBSTACLES.map((o) => <button key={o.key} type="button" aria-pressed={c.reason === o.key} onClick={() => set(i.id, { reason: c.reason === o.key ? undefined : o.key })}>{o.label}</button>)}
                    </div>
                  </div>
                )}
                {i.future && !c.status && <span className="small">Ainda vai acontecer hoje; marque quando fizer.</span>}
              </>
            )}
          </article>
        );
      })}
      <label className="field panel">
        <span className="label">Uma frase, se quiser</span>
        <span className="small">{value ? `O que hoje te aproximou de “${value}”?` : "O que hoje te aproximou de quem você quer ser?"}</span>
        <input type="text" maxLength={280} value={reflection} onChange={(e) => setReflection(e.target.value)} />
      </label>
      {err && <p className="err" role="alert">{err}</p>}
      <button
        className="btn"
        disabled={pending || (!chosen && reflection.trim().length < 2)}
        onClick={() =>
          start(async () => {
            try {
              const entries = open.filter((i) => choices[i.id]?.status).map((i) => ({ id: i.id, status: choices[i.id]!.status, reason: choices[i.id]!.reason }));
              const r = await P.submitCheckin(entries, reflection);
              if (!r.ok) setErr(r.error);
              else { setResult(r); router.refresh(); }
            } catch {
              setErr(OOPS);
            }
          })
        }
      >
        {pending ? "Guardando…" : chosen ? `Guardar check-in (${chosen})` : "Guardar"}
      </button>
    </>
  );
}
