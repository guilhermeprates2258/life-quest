import Link from "next/link";
import { db } from "@/db/client";
import { ensureScheduled, goalsOverview, monthView, reviewedWeeks, weekPlanFor, weekView } from "@/db/plan-repo";
import { RouteChip, fmtNum } from "@/components/Trail";
import { settleWeeks } from "@/db/ladder-repo";
import { weekGoalMet, weekTarget, XP_WEEK_GOAL } from "@/domain/ladder";
import { microLabel } from "@/domain/plan";
import { CAUSES, everyWeekday, reviewWindow, stalled, weekMessage } from "@/domain/review";
import { planWeekFor } from "@/domain/daily";
import { microByKey, AXES } from "@/domain/taxonomy";
import { loopUser } from "../guard";
import { WeekDays } from "./days";
import { MonthGrid } from "./month";
import { tasksOfWeek } from "@/db/task-repo";
import { taskOnDay } from "@/domain/tasks";
import { TaskSection } from "@/components/Tasks";
import { taskItems } from "../task-items";

export const metadata = { title: "Semana · Life Quest" };
export const dynamic = "force-dynamic";

/* Semana (owner, 2026-12-07): the starred goals first (what the person values most), then the week or the month,
   then the review that plans the next week. */
export default async function Page({ searchParams }: { searchParams: Promise<{ ver?: string; mes?: string }> }) {
  const { u, s } = await loopUser();
  const sp = await searchParams;
  const asMonth = sp.ver === "mes";
  await ensureScheduled(db(), u.userId);
  await settleWeeks(db(), u.userId, s.timezone);
  const [w, o] = await Promise.all([weekView(db(), u.userId, s.timezone), goalsOverview(db(), u.userId, s.timezone)]);
  const weekTasks = await tasksOfWeek(db(), u.userId, w.weekStart);
  const win = reviewWindow(w.today, s.reviewWeekday);
  const reviewed = win.open ? (win.weekStart === w.weekStart ? w : await weekView(db(), u.userId, s.timezone, new Date(), win.weekStart)) : null;
  const offerReview = !!reviewed && !reviewed.review;
  const lastReview = reviewed ? reviewed.review : w.review;
  const nextPlanWeek = planWeekFor(win.open ? win.weekStart : w.weekStart);
  const nextPlan = await weekPlanFor(db(), u.userId, nextPlanWeek);
  const time = (d: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: s.timezone, hour: "2-digit", minute: "2-digit" }).format(d);
  const active = o.goals.filter((g) => g.priceDecision === "aceito" && !g.parked);
  const starred = active.filter((g) => g.starred);
  /* starred first (the goals the person values most), then the others: every goal has a week target */
  const shown = [...starred, ...active.filter((g) => !g.starred)];
  const owed = w.rows.filter((r) => r.carriedFrom && r.status === "scheduled").length;
  const days = w.days.map((d) => ({
    date: d.date,
    tasks: taskItems(weekTasks.filter((x) => taskOnDay(x, d.date))),
    items: d.items.map((x) => ({ id: x.id, time: time(x.start), title: x.title, area: microLabel(x.microKey), color: AXES[microByKey(x.microKey)?.axis ?? "SAUDE"].color, status: x.status, doneVersion: x.doneVersion, moved: x.moved, carried: !!x.carriedFrom })),
  }));
  const ddmm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  return (
    <main className="shell app">
      <div className="pagehead">
        <div className="stack" style={{ gap: 2 }}>
          <span className="small">{ddmm(w.weekStart)} a {ddmm(w.days[6]!.date)} · {w.done} de {w.planned} feitas</span>
          <h1>Semana</h1>
        </div>
        <Link className="linkbtn" href="/plano?editar=semana">Ajustar</Link>
      </div>

      <section className="stack" style={{ gap: 8 }} aria-labelledby="estreladas">
        <h2 className="period" id="estreladas">Metas da semana</h2>
        <p className="small">Cada meta pede 70% das sessões que você planejou para ela. Cumprir dá +{XP_WEEK_GOAL} XP ao herói; doença ou imprevisto não contam contra, e a versão de 2 minutos vale meia sessão.</p>
        {shown.map((g) => {
          const m = microByKey(g.microKey ?? "");
          const target = weekTarget(g.weekGoal.planned);
          const met = weekGoalMet(g.weekGoal.planned, g.weekGoal.credit);
          const pct = target ? Math.min(100, (g.weekGoal.credit / target) * 100) : 0;
          return (
            <Link key={g.id} href={`/metas#meta-${g.id}`} className="fav" data-starred={g.starred || undefined}>
              <span className="fav-top"><b>{g.starred ? "★ " : ""}{g.title}</b>{g.route ? <RouteChip route={g.route.route} /> : null}</span>
              <span className="small">
                {target ? <>Meta da semana: <b>{fmtNum(g.weekGoal.credit)} de {target}</b> sessões {met ? "· cumprida ✓" : `· +${XP_WEEK_GOAL} XP ao cumprir`}</> : "Nenhuma sessão desta meta nesta semana."}
                {stalled(g.weekSoFar.planned, g.weekSoFar.done) ? " · travou, vale olhar na revisão" : ""}
              </span>
              <span className="meter" role="progressbar" aria-label={`Meta da semana em ${g.title}`} aria-valuemin={0} aria-valuemax={target} aria-valuenow={g.weekGoal.credit}><i style={{ ["--p" as string]: `${pct}%`, ["--c" as string]: m ? AXES[m.axis].color : "var(--neo)" }} /></span>
            </Link>
          );
        })}
        {!starred.length && active.length > 0 && <p className="small">Toque na ★ de uma meta em <Link href="/metas">Metas</Link> para ela aparecer aqui primeiro.</p>}
      </section>

      <div className="mode" role="group" aria-label="Ver por">
        <Link href="/semana" aria-current={!asMonth ? "page" : undefined}>Semana</Link>
        <Link href="/semana?ver=mes" aria-current={asMonth ? "page" : undefined}>Mês</Link>
      </div>

      {asMonth ? <MonthView userId={u.userId} month={sp.mes ?? null} reviewWeekday={s.reviewWeekday} /> : (
        <>
          <p className="small">{weekMessage(w.planned, w.done)}{owed ? ` ${owed === 1 ? "Uma sessão adiada está" : `${owed} sessões adiadas estão`} no sábado.` : ""}</p>
          <WeekDays days={days} today={w.today} />
          <TaskSection
            title="Tarefas da semana"
            hint="Compras, consultas, recados: o que a semana pede além das micrometas."
            items={taskItems(weekTasks)}
            markable={false}
            weekStart={w.weekStart}
            today={w.today}
            days={w.days.map((d) => d.date)}
            empty="Nenhuma tarefa nesta semana."
          />
        </>
      )}

      <section className="stack" style={{ gap: 8 }} aria-labelledby="revisao">
        <h2 className="period" id="revisao">Revisão e planejamento</h2>
        {offerReview ? (
          <div className="callout">
            <p><b>Hora da revisão</b>{reviewed && reviewed.weekStart !== w.weekStart ? ` da semana de ${ddmm(reviewed.weekStart)}` : ""}: o que foi feito, o que travou e o que entra na próxima semana. Uns 3 minutos.</p>
            <Link className="btn" href="/semana/revisao">Revisar e planejar</Link>
          </div>
        ) : (
          <>
            {lastReview ? (
              <p className="small">Revisão feita{lastReview.cause ? `: ${CAUSES[lastReview.cause]?.name.toLowerCase()}. ${CAUSES[lastReview.cause]?.action}` : "."}</p>
            ) : (
              <p className="small">A revisão abre {everyWeekday(s.reviewWeekday)} e fica dois dias. <Link href="/eu#configuracoes">Mudar o dia</Link></p>
            )}
            <p className="small">{nextPlan ? `Semana de ${ddmm(nextPlanWeek)} planejada: ${nextPlan.length} atividades escolhidas.` : `A semana de ${ddmm(nextPlanWeek)} ainda segue o plano completo.`}</p>
            <Link className="btn ghost" href="/semana/revisao?so=planejar">{nextPlan ? "Mudar o planejamento" : "Planejar a próxima semana"}</Link>
            {!lastReview && <Link className="linkbtn" href="/semana/revisao">Fazer a revisão agora</Link>}
          </>
        )}
      </section>
    </main>
  );
}

async function MonthView({ userId, month, reviewWeekday }: { userId: string; month: string | null; reviewWeekday: number }) {
  const [m, done] = await Promise.all([monthView(db(), userId, month), reviewedWeeks(db(), userId)]);
  const time = (d: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: m.timezone, hour: "2-digit", minute: "2-digit" }).format(d);
  const label = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(m.month + "-15T12:00:00Z"));
  /* the gold mark: review days of the month, filled when the review of that window was saved */
  const reviewOf = (d: string): "feita" | "prevista" | "perdida" | undefined => {
    if (new Date(d + "T12:00:00Z").getUTCDay() !== reviewWeekday) return undefined;
    const ws = reviewWindow(d, reviewWeekday).weekStart;
    if (done.has(ws)) return "feita";
    const closes = new Date(Date.parse(d + "T00:00:00Z") + 2 * 86_400_000).toISOString().slice(0, 10);
    return closes < m.today ? "perdida" : "prevista";
  };
  const days = m.days.map((d) => ({
    date: d.date,
    projected: d.projected,
    review: reviewOf(d.date),
    items: d.items.map((x) => ({ id: x.id, time: time(x.start), title: x.title, area: microLabel(x.microKey ?? ""), color: AXES[microByKey(x.microKey ?? "")?.axis ?? "SAUDE"].color, status: x.status, doneVersion: x.doneVersion })),
  }));
  return (
    <section className="stack" style={{ gap: 10 }} aria-label={`Calendário de ${label}`}>
      <div className="monthhead">
        <Link className="linkbtn" href={`/semana?ver=mes&mes=${m.prev}`} aria-label="Mês anterior">‹</Link>
        <b>{label}</b>
        <Link className="linkbtn" href={`/semana?ver=mes&mes=${m.next}`} aria-label="Próximo mês">›</Link>
      </div>
      <MonthGrid days={days} today={m.today} />
    </section>
  );
}
