import Link from "next/link";
import { db } from "@/db/client";
import { goalsOverview } from "@/db/plan-repo";
import { goalViability, microLabel, WEEKDAYS } from "@/domain/plan";
import { deadline, goalProgress, stalled } from "@/domain/review";
import { AXES, AXIS_KEYS, microByKey } from "@/domain/taxonomy";
import { IDENTITY_PREFIX } from "@/domain/plan";
import { loopUser } from "../guard";

export const metadata = { title: "Metas · Life Quest" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { u, s } = await loopUser();
  const o = await goalsOverview(db(), u.userId, s.timezone);
  const goals = o.goals.filter((g) => g.priceDecision === "aceito");
  const fmt = (d: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: s.timezone, day: "numeric", month: "short", year: "numeric" }).format(d);
  const v = o.vision;
  const identities = (v?.identities ?? {}) as Record<string, string>;
  return (
    <main className="shell app">
      <div className="pagehead">
        <div className="stack" style={{ gap: 4 }}>
          <span className="kicker">Do destino ao passo de hoje</span>
          <h1>Metas</h1>
        </div>
      </div>

      {v && (
        <section className="panel neo stack" aria-labelledby="visao">
          <span className="kicker" id="visao">Minha visão · versão {v.version}</span>
          <p className="lead">{v.portrait}</p>
          <div className="row">{v.values.map((x) => <span key={x} className="tag" style={{ ["--c" as string]: "var(--amber)" }}>{x}</span>)}</div>
          <details>
            <summary className="small">Quem eu sou em cada eixo</summary>
            <ul className="small" style={{ paddingLeft: 18, margin: "8px 0 0" }}>
              {AXIS_KEYS.map((a) => identities[a] && <li key={a}><span style={{ color: AXES[a].color }}>{IDENTITY_PREFIX[a]}</span> {identities[a]}</li>)}
            </ul>
          </details>
          <Link className="btn ghost sm" href="/metas/visao">Reescrever minha visão</Link>
        </section>
      )}

      {goals.map((g) => {
        const m = microByKey(g.microKey ?? "");
        const p = goalProgress(g.doneMinutes, g.estimatedHours);
        const due = deadline(g.createdAt, g.deadlineWeeks);
        const via = s.routine && g.estimatedHours && g.deadlineWeeks ? goalViability(s.routine, goals.length, s.guard.length, { estimatedHours: g.estimatedHours, deadlineWeeks: g.deadlineWeeks }) : null;
        return (
          <article key={g.id} className="goal" style={{ ["--c" as string]: m ? AXES[m.axis].color : "var(--neo)" }}>
            <span className="tag" style={{ ["--c" as string]: m ? AXES[m.axis].color : "var(--neo)" }}>Foco · {microLabel(g.microKey ?? "")}</span>
            <h3>{g.title}</h3>
            {g.definitionOfDone && <p className="small">Chego quando: {g.definitionOfDone}</p>}
            <div className="stack" style={{ gap: 4 }}>
              <div className="row" style={{ justifyContent: "space-between" }}><b>{p.label}</b><span className="small">{p.doneH} h de {g.estimatedHours ?? "?"} h</span></div>
              <div className="meter" role="progressbar" aria-label={`Progresso em ${g.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.pct}><i style={{ ["--p" as string]: `${p.pct}%`, ["--c" as string]: m ? AXES[m.axis].color : "var(--neo)" }} /></div>
            </div>
            <dl className="kv">
              <dt>Semana</dt><dd>{g.weekDone} de {g.weekPlanned}{stalled(g.weekPlanned, g.weekDone) ? " · travou, veja a revisão" : ""}</dd>
              {due && <><dt>Prazo</dt><dd>{fmt(due)}</dd></>}
              {via && <><dt>Realismo</dt><dd>{via.reading === "confortavel" ? "Confortável" : via.reading === "apertado" ? "Apertado" : "Irreal no ritmo atual"}</dd></>}
              {g.priceText && <><dt>Preço</dt><dd>{g.priceText}</dd></>}
              {g.ifThen && <><dt>Se-então</dt><dd>{g.ifThen}</dd></>}
            </dl>
            {g.activities.length > 0 && (
              <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                {g.activities.map((a) => <li key={a.id}>{a.title} · {a.durationMin} min · {WEEKDAYS.filter((_, i) => a.days & (1 << i)).join(", ")}</li>)}
              </ul>
            )}
            {g.selfConcordance !== null && g.selfConcordance < 0 && <p className="small">Esta meta parece vir mais de fora do que de você. Quer reescrevê-la?</p>}
            <Link className="btn ghost sm" href={`/metas/${g.id}`}>Editar meta</Link>
          </article>
        );
      })}

      <section className="panel stack" aria-labelledby="guarda">
        <span className="label" id="guarda">Linha de guarda</span>
        <p className="small">O que você decidiu não sacrificar enquanto persegue as metas.</p>
        {s.guard.map((k) => {
          const acts = o.guardActivities.filter((a) => a.microKey === k);
          return (
            <div key={k} className="check" data-ok={acts.length > 0}>
              <span>{microLabel(k)}{acts.length ? <span className="small"> · {acts.map((a) => a.title).join(", ")}</span> : null}</span>
              <b>{acts.length ? "✓ protegida" : "✕ sem atividade"}</b>
            </div>
          );
        })}
      </section>
      <Link className="btn ghost" href="/plano?editar=semana">Ajustar as atividades</Link>
    </main>
  );
}
