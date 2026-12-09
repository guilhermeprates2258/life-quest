import Link from "next/link";
import { db } from "@/db/client";
import { goalsOverview, today as todayOf } from "@/db/plan-repo";
import { habitsOn, listHabits } from "@/db/daily-repo";
import { Ladder, goalLadder } from "@/components/Ladder";
import { microLabel, WEEKDAYS } from "@/domain/plan";
import { stalled } from "@/domain/review";
import { AXES, microByKey } from "@/domain/taxonomy";
import { RouteChip, Trail, fmtNum } from "@/components/Trail";
import { MeasureForm } from "./measure";
import { Horizons, Objectives } from "./horizons";
import { listObjectives } from "@/db/objective-repo";
import { Milestones, ParkButton, StarButton } from "./goal-controls";
import { loopUser } from "../guard";

export const metadata = { title: "Metas · Life Quest" };
export const dynamic = "force-dynamic";

const daysText = (mask: number) => (mask === 127 ? "todo dia" : WEEKDAYS.filter((_, i) => mask & (1 << i)).join(", "));

/* Metas (owner, 2026-12-07): each goal answers three questions at a glance — what I want, where I am, what moves it
   now — and shows the small things that feed it (sessions and daily actions). Details stay one tap away.
   By horizon (owner, 2026-12-08, part 13): 5 years (the Life Vision and long objectives), 3 years and 1 year (the
   goals), one open at a time, each with its own "objetivo" button. */
export default async function Page({ searchParams }: { searchParams: Promise<{ nova?: string }> }) {
  const { u, s } = await loopUser();
  const created = (await searchParams).nova;
  const [o, habits, t, objs] = await Promise.all([goalsOverview(db(), u.userId, s.timezone), listHabits(db(), u.userId), todayOf(db(), u.userId, s.timezone), listObjectives(db(), u.userId)]);
  const dayHabits = await habitsOn(db(), u.userId, t.date);
  /* what each goal asks today: its sessions and its daily actions */
  const todayOfGoal = (id: string) => {
    const items = [...t.items.filter((i) => i.goalId === id && !i.moved).map((i) => i.status === "done"), ...dayHabits.filter((h) => h.goalId === id).map((h) => h.done)];
    return { due: items.length, done: items.filter(Boolean).length };
  };
  const accepted = o.goals.filter((g) => g.priceDecision === "aceito");
  const goals = accepted.filter((g) => !g.parked).sort((a, b) => Number(b.starred) - Number(a.starred));
  const parked = accepted.filter((g) => g.parked);
  const v = o.vision;
  const identities = (v?.identities ?? {}) as Record<string, string>;
  const off = goals.filter((g) => g.route && (g.route.route === "fora" || g.route.route === "atencao")).length;
  const yearBody = (
    <>
      {o.monthly.due && (
        <div className="callout">
          <p><b>Autoavaliação do mês</b> · meça cada meta, dê nova nota às áreas da roda da vida e veja se ainda está na rota. Uns 4 minutos, e vale XP.</p>
          <Link className="btn" href="/metas/mensal">Fazer a autoavaliação</Link>
        </div>
      )}
      {!o.monthly.due && off > 0 && <p className="small">{off === 1 ? "Uma meta pede atenção" : `${off} metas pedem atenção`}. A revisão da semana ajuda a achar o que travou.</p>}

      {created && (() => {
        const g = goals.find((x) => x.microKey === created);
        return g ? (
          <div className="callout" role="status">
            <p><b>Meta criada: {g.title}.</b> Uma meta só anda com passos. Dê a ela um passo para todo dia e sessões na semana.</p>
            <Link className="btn" href={`/acoes?meta=${g.id}#acao-form`}>Criar o passo diário</Link>
            <Link className="linkbtn" href="/plano?editar=semana">Pôr sessões na semana</Link>
          </div>
        ) : null;
      })()}

      <p className="small">Cada meta desce uma escada: o ano vira o ponto do mês, o mês vira a meta da semana, e a semana vira os passos de hoje. Cada degrau cumprido dá XP ao seu herói.</p>
      {goals.map((g) => {
        const m = microByKey(g.microKey ?? "");
        const color = m ? AXES[m.axis].color : "var(--neo)";
        const ms = g.measurable;
        const pct = g.route ? Math.min(100, Math.round(g.route.progress * 100)) : 0;
        const mine = habits.filter((h) => h.goalId === g.id);
        const nextMilestone = g.milestones?.find((x) => !x.done);
        /* what moves the goal now, in one line */
        const next = ms && g.unit
          ? g.route?.route === "sem_medicao" ? `Registre a primeira medição. Hoje o esperado é perto de ${fmtNum(g.route.expected)} ${g.unit}.` : `Próximo ponto: ${fmtNum(g.route?.expected ?? ms.target)} ${g.unit} na rota do ano. A meta só se conclui quando a medição chegar a ${fmtNum(ms.target)} ${g.unit}.`
          : nextMilestone ? `Próximo marco: ${nextMilestone.text} (até ${nextMilestone.date.slice(8, 10)}/${nextMilestone.date.slice(5, 7)}).` : g.milestones ? "Os quatro marcos estão prontos." : null;
        return (
          <article key={g.id} id={`meta-${g.id}`} className="goal" style={{ ["--c" as string]: color }}>
            <div className="goal-head">
              <div className="stack" style={{ gap: 4 }}>
                <span className="tag" style={{ ["--c" as string]: color }}>{microLabel(g.microKey ?? "")}</span>
                <h3>{g.title}</h3>
              </div>
              <StarButton goalId={g.id} starred={g.starred} title={g.title} />
            </div>
            <div className="row" style={{ justifyContent: "space-between" }}>
              {ms && g.unit ? (
                <p className="goal-num"><b>{fmtNum(g.current ?? ms.baseline)}</b> <span>de {fmtNum(ms.target)} {g.unit}</span></p>
              ) : g.milestones ? (
                <p className="goal-num"><b>{g.milestones.filter((x) => x.done).length}</b> <span>de 4 marcos</span></p>
              ) : <span />}
              {g.route && <RouteChip route={g.route.route} />}
            </div>
            {ms && g.unit && <div className="meter" style={{ height: 6, border: 0, background: "var(--hair)" }} role="progressbar" aria-label={`Progresso em ${g.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i style={{ ["--p" as string]: `${pct}%`, ["--c" as string]: color }} /></div>}
            <Ladder rungs={goalLadder(g, o.today, todayOfGoal(g.id))} label={g.title} />
            {next && <p className="goal-next">{next}</p>}

            {ms && g.unit ? <MeasureForm goalId={g.id} unit={g.unit} indicator={g.indicator ?? "Valor"} last={g.current} />
              : g.milestones ? <Milestones goalId={g.id} items={g.milestones} today={o.today} />
              : <p className="small">Esta meta ainda não tem como ser acompanhada. <Link href={`/metas/${g.id}`}>Dar um número ou marcos</Link></p>}

            <div className="stack" style={{ gap: 6 }}>
              <span className="small"><b style={{ color: "var(--ink2)" }}>O que alimenta esta meta</b></span>
              {(g.activities.length > 0 || mine.length > 0) ? (
                <ul className="goal-acts">
                  {g.activities.map((a) => <li key={a.id}><span>{a.title}</span><span>{a.durationMin} min · {daysText(a.days)}</span></li>)}
                  {mine.map((h) => <li key={h.id}><span>{h.title}{h.target ? ` · ${h.target}` : ""}</span><span>ação diária · {daysText(h.days)}</span></li>)}
                </ul>
              ) : <p className="small">Nada ligado a esta meta ainda.</p>}
              <Link className="linkbtn" href={`/acoes?meta=${g.id}#acao-form`}>+ Ação diária para esta meta</Link>
            </div>

            {stalled(g.weekSoFar.planned, g.weekSoFar.done) && <p className="small">Travou nesta semana. <Link href="/semana/revisao">Entender o porquê</Link></p>}
            {g.selfConcordance !== null && g.selfConcordance < 0 && <p className="small">Esta meta parece vir mais de fora do que de você. Quer reescrevê-la?</p>}
            <details>
              <summary>Caminho até a visão, preço e ajustes</summary>
              {ms && g.unit && <Trail g={ms} unit={g.unit} vision={m ? identities[m.axis] : null} today={o.today} current={g.readings.length ? g.current : null} />}
              <dl className="kv" style={{ marginTop: 10 }}>
                {g.definitionOfDone && <><dt>Chego quando</dt><dd>{g.definitionOfDone}</dd></>}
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
      {!goals.length && <div className="panel">Nenhum objetivo para este ano. Crie o primeiro abaixo.</div>}
      <Link className="btn" href="/metas/nova">+ Novo objetivo do ano</Link>
    </>
  );
  return (
    <main className="shell app">
      <div className="pagehead">
        <div className="stack" style={{ gap: 4 }}>
          <span className="small">Da visão ao passo de hoje</span>
          <h1>Metas</h1>
        </div>
      </div>

      <p className="small">Do longe para o perto: abra um horizonte de cada vez.</p>
      <Horizons
        items={[
          {
            h: 5,
            title: "Em 5 anos",
            sub: "Quem você quer ser: a Life Vision e os objetivos de longo prazo",
            count: objs.filter((x) => x.horizon === 5).length,
            body: (
              <>
                {v ? (
                  <Link href="/eu" className="vision-mini" aria-label="Minha visão em 5 anos">
                    <small>Sua Life Vision</small>
                    <span className="clamp3">{v.statement || v.portrait}</span>
                  </Link>
                ) : (
                  <Link href="/eu" className="callout">Escreva a sua Life Vision</Link>
                )}
                <Objectives horizon={5} items={objs.filter((x) => x.horizon === 5)} />
              </>
            ),
          },
          { h: 3, title: "Em 3 anos", sub: "O que precisa estar pronto no meio do caminho", count: objs.filter((x) => x.horizon === 3).length, body: <Objectives horizon={3} items={objs.filter((x) => x.horizon === 3)} /> },
          { h: 1, title: "Em 1 ano", sub: "As metas deste ano, com micrometas e plano da semana", count: goals.length, body: yearBody },
        ]}
      />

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
        {!o.monthly.due && <Link className="linkbtn" href="/metas/mensal">Autoavaliação do mês</Link>}
      </div>
    </main>
  );
}
