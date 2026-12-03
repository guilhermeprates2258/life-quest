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
          <span className="small">Do destino ao passo de hoje</span>
          <h1>Metas</h1>
        </div>
      </div>

      {v && (
        <section className="vision stack" style={{ gap: 8 }} aria-labelledby="visao">
          <h2 className="period" id="visao">Minha visão</h2>
          <p className="lead clamp3">{v.portrait}</p>
          <div className="row" style={{ gap: 6 }}>{v.values.map((x) => <span key={x} className="tag" style={{ ["--c" as string]: "var(--amber)" }}>{x}</span>)}</div>
          <details>
            <summary>Ler tudo</summary>
            <p className="lead" style={{ marginBottom: 10 }}>{v.portrait}</p>
            <ul className="small" style={{ paddingLeft: 18, margin: 0 }}>
              {AXIS_KEYS.map((a) => identities[a] && <li key={a}><span style={{ color: AXES[a].color }}>{IDENTITY_PREFIX[a]}</span> {identities[a]}</li>)}
            </ul>
            <Link className="linkbtn" href="/metas/visao">Reescrever minha visão</Link>
          </details>
        </section>
      )}

      <h2 className="period">Metas de 1 ano</h2>
      {goals.map((g) => {
        const m = microByKey(g.microKey ?? "");
        const p = goalProgress(g.doneMinutes, g.estimatedHours);
        const due = deadline(g.createdAt, g.deadlineWeeks);
        const via = s.routine && g.estimatedHours && g.deadlineWeeks ? goalViability(s.routine, goals.length, s.guard.length, { estimatedHours: g.estimatedHours, deadlineWeeks: g.deadlineWeeks }) : null;
        const color = m ? AXES[m.axis].color : "var(--neo)";
        return (
          <article key={g.id} className="goal" style={{ ["--c" as string]: color }}>
            <span className="tag" style={{ ["--c" as string]: color }}>{microLabel(g.microKey ?? "")}{due ? ` · até ${fmt(due)}` : ""}</span>
            <h3>{g.title}</h3>
            <div className="stack" style={{ gap: 6 }}>
              <div className="row" style={{ justifyContent: "space-between" }}><b>{p.label}</b><span className="small">semana {g.weekDone}/{g.weekPlanned}</span></div>
              <div className="meter" style={{ height: 6, border: 0, background: "var(--hair)" }} role="progressbar" aria-label={`Progresso em ${g.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.pct}><i style={{ ["--p" as string]: `${p.pct}%`, ["--c" as string]: color }} /></div>
            </div>
            {stalled(g.weekPlanned, g.weekDone) && <p className="small">Travou nesta semana. <Link href="/semana/revisao">Entender o porquê</Link></p>}
            {g.selfConcordance !== null && g.selfConcordance < 0 && <p className="small">Esta meta parece vir mais de fora do que de você. Quer reescrevê-la?</p>}
            <details>
              <summary>Detalhes</summary>
              <dl className="kv" style={{ marginTop: 4 }}>
                {g.definitionOfDone && <><dt>Chego quando</dt><dd>{g.definitionOfDone}</dd></>}
                <dt>Horas</dt><dd>{p.doneH} h de {g.estimatedHours ?? "?"} h</dd>
                {via && <><dt>Realismo</dt><dd>{via.reading === "confortavel" ? "Confortável" : via.reading === "apertado" ? "Apertado" : "Irreal no ritmo atual"}</dd></>}
                {g.priceText && <><dt>Preço</dt><dd>{g.priceText}</dd></>}
                {g.ifThen && <><dt>Se-então</dt><dd>{g.ifThen}</dd></>}
                {g.activities.length > 0 && <><dt>Atividades</dt><dd>{g.activities.map((a) => `${a.title} (${a.durationMin} min, ${WEEKDAYS.filter((_, i) => a.days & (1 << i)).join(", ")})`).join("; ")}</dd></>}
              </dl>
              <Link className="linkbtn" href={`/metas/${g.id}`}>Editar meta</Link>
            </details>
          </article>
        );
      })}

      <section className="stack" style={{ gap: 6 }} aria-labelledby="guarda">
        <h2 className="period" id="guarda">Linha de guarda</h2>
        <p className="small">O que você decidiu não sacrificar enquanto persegue as metas.</p>
        <div className="rows">
        {s.guard.map((k) => {
          const acts = o.guardActivities.filter((a) => a.microKey === k);
          return (
            <div key={k} className="rowline">
              <span>{microLabel(k)}{acts.length ? <span className="small"><br />{acts.map((a) => a.title).join(", ")}</span> : null}</span>
              <span className="st" data-st={acts.length ? "done" : ""}>{acts.length ? "protegida" : "sem atividade"}</span>
            </div>
          );
        })}
        </div>
      </section>
      <Link className="linkbtn" href="/plano?editar=semana">Ajustar as atividades</Link>
    </main>
  );
}
