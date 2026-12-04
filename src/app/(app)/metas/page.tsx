import Link from "next/link";
import { db } from "@/db/client";
import { goalsOverview } from "@/db/plan-repo";
import { microLabel, WEEKDAYS } from "@/domain/plan";
import { stalled } from "@/domain/review";
import { AXES, microByKey } from "@/domain/taxonomy";
import { RouteChip, Trail, fmtNum } from "@/components/Trail";
import { MeasureForm } from "./measure";
import { Milestones, ParkButton } from "./goal-controls";
import { loopUser } from "../guard";

export const metadata = { title: "Metas · Life Quest" };
export const dynamic = "force-dynamic";

/** Vision → 1-year goals → semester → quarter → month → today, each on its own number (owner's direction, Dec 2026). */
export default async function Page() {
  const { u, s } = await loopUser();
  const o = await goalsOverview(db(), u.userId, s.timezone);
  const accepted = o.goals.filter((g) => g.priceDecision === "aceito");
  const goals = accepted.filter((g) => !g.parked);
  const parked = accepted.filter((g) => g.parked);
  const v = o.vision;
  const identities = (v?.identities ?? {}) as Record<string, string>;
  const off = goals.filter((g) => g.route && (g.route.route === "fora" || g.route.route === "atencao")).length;
  return (
    <main className="shell app">
      <div className="pagehead">
        <div className="stack" style={{ gap: 4 }}>
          <span className="small">Da visão ao passo de hoje</span>
          <h1>Metas</h1>
        </div>
      </div>

      {v && (
        <Link href="/eu" className="vision-mini" aria-label="Minha visão em 5 anos">
          <small>Visão · 5 anos</small>
          <span>{v.statement || v.portrait}</span>
        </Link>
      )}

      {o.monthly.due && (
        <div className="callout">
          <p><b>Análise do mês</b></p>
          <p className="small">Meça cada meta e veja se ainda está na rota. Uns 3 minutos.</p>
          <Link className="btn" href="/metas/mensal">Fazer a análise</Link>
        </div>
      )}
      {!o.monthly.due && off > 0 && <p className="small">{off === 1 ? "Uma meta pede atenção" : `${off} metas pedem atenção`}. A revisão da semana ajuda a achar o que travou.</p>}

      <h2 className="period">Metas de 1 ano</h2>
      {goals.map((g) => {
        const m = microByKey(g.microKey ?? "");
        const color = m ? AXES[m.axis].color : "var(--neo)";
        const ms = g.measurable;
        const pct = g.route ? Math.min(100, Math.round(g.route.progress * 100)) : 0;
        return (
          <article key={g.id} className="goal" style={{ ["--c" as string]: color }}>
            <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
              <span className="tag" style={{ ["--c" as string]: color }}>{microLabel(g.microKey ?? "")}</span>
              {g.route && <RouteChip route={g.route.route} />}
            </div>
            <h3>{g.title}</h3>
            {ms && g.unit ? (
              <>
                <p className="goal-num"><b>{fmtNum(g.current ?? ms.baseline)}</b> <span>de {fmtNum(ms.target)} {g.unit}</span></p>
                <div className="meter" style={{ height: 6, border: 0, background: "var(--hair)" }} role="progressbar" aria-label={`Progresso em ${g.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i style={{ ["--p" as string]: `${pct}%`, ["--c" as string]: color }} /></div>
                <p className="small">{g.route?.route === "sem_medicao" ? `Ainda sem medição. Hoje deveria estar perto de ${fmtNum(g.route.expected)} ${g.unit}.` : g.route ? `Esperado na última medição: ${fmtNum(g.route.expected)} ${g.unit}.` : ""} Semana: {g.weekDone} de {g.weekPlanned} feitas.</p>
                <MeasureForm goalId={g.id} unit={g.unit} indicator={g.indicator ?? "Valor"} last={g.current} />
              </>
            ) : g.milestones ? (
              <>
                <p className="goal-num"><b>{g.milestones.filter((x) => x.done).length}</b> <span>de 4 marcos</span></p>
                <Milestones goalId={g.id} items={g.milestones} today={o.today} />
              </>
            ) : (
              <p className="small">Esta meta ainda não tem como ser acompanhada. <Link href={`/metas/${g.id}`}>Dar um número ou marcos</Link></p>
            )}
            {stalled(g.weekPlanned, g.weekDone) && <p className="small">Travou nesta semana. <Link href="/semana/revisao">Entender o porquê</Link></p>}
            {g.selfConcordance !== null && g.selfConcordance < 0 && <p className="small">Esta meta parece vir mais de fora do que de você. Quer reescrevê-la?</p>}
            <details>
              <summary>O caminho até a visão</summary>
              {ms && g.unit && <Trail g={ms} unit={g.unit} vision={m ? identities[m.axis] : null} today={o.today} current={g.readings.length ? g.current : null} />}
              <dl className="kv" style={{ marginTop: 10 }}>
                {g.definitionOfDone && <><dt>Chego quando</dt><dd>{g.definitionOfDone}</dd></>}
                {(g.quarterNotes ?? []).some(Boolean) && <><dt>Marcos</dt><dd>{(g.quarterNotes ?? []).map((n, i) => (n ? `T${i + 1}: ${n}` : "")).filter(Boolean).join(" · ")}</dd></>}
                {g.activities.length > 0 && <><dt>No dia a dia</dt><dd>{g.activities.map((a) => `${a.title} (${a.durationMin} min, ${WEEKDAYS.filter((_, i) => a.days & (1 << i)).join(", ")})`).join("; ")}</dd></>}
                {g.priceText && <><dt>Preço</dt><dd>{g.priceText}</dd></>}
                {g.ifThen && <><dt>Se-então</dt><dd>{g.ifThen}</dd></>}
                {g.readings.length > 0 && <><dt>Medições</dt><dd>{g.readings.slice(-4).map((r) => `${fmtNum(r.value)} em ${r.date.slice(8, 10)}/${r.date.slice(5, 7)}`).join(" · ")}</dd></>}
              </dl>
              <div className="row" style={{ gap: 16, flexWrap: "wrap" }}>
                <Link className="linkbtn" href={`/metas/${g.id}`}>Editar meta</Link>
                <ParkButton goalId={g.id} parked={false} />
              </div>
            </details>
          </article>
        );
      })}

      {parked.length > 0 && (
        <section className="stack" style={{ gap: 6 }} aria-labelledby="estacionadas">
          <h2 className="period" id="estacionadas">Estacionadas</h2>
          <p className="small">Sem atividades e sem cobrança. Nada foi apagado: retome quando fizer sentido.</p>
          <div className="rows">
            {parked.map((g) => (
              <div key={g.id} className="rowline"><span>{g.title}</span><ParkButton goalId={g.id} parked /></div>
            ))}
          </div>
        </section>
      )}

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
      <div className="row" style={{ gap: 16, flexWrap: "wrap" }}>
        <Link className="linkbtn" href="/plano?editar=semana">Ajustar as atividades</Link>
        {!o.monthly.due && <Link className="linkbtn" href="/metas/mensal">Análise do mês</Link>}
      </div>
    </main>
  );
}
