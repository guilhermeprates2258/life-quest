import Link from "next/link";
import { db } from "@/db/client";
import { safetyPaused } from "@/db/repo";
import { ensureScheduled, goalsOverview, hasReview, nextDay, today, totalXp, weekSummary, yesterdayPenalty } from "@/db/plan-repo";
import { recentRewards, settleWeeks } from "@/db/ladder-repo";
import { weekGoalMet, weekTarget, XP_WEEK_GOAL } from "@/domain/ladder";
import { fmtNum } from "@/components/Trail";
import { habitsOn, life, xpOn } from "@/db/daily-repo";
import { isPenaltyKind, penaltyText, reviewWindow } from "@/domain/review";
import { WEEKDAYS } from "@/domain/plan";
import { PenaltyCard } from "./penalty";
import { microLabel } from "@/domain/plan";
import { levelProgress } from "@/domain/progression";
import { encouragement, lifeLabel } from "@/domain/daily";
import { microByKey, AXES } from "@/domain/taxonomy";
import { HeroFrame } from "@/components/HeroFrame";
import type { HeroModel } from "@/domain/hero";
import { loopUser } from "../guard";
import { NowCard, TodayList, type NowItem, type TodayItem } from "./today";
import { goalLadder } from "@/components/Ladder";
import { HabitList } from "./habits";
import { tasksOn } from "@/db/task-repo";
import { weekStart } from "@/domain/review";
import { TaskSection } from "@/components/Tasks";
import { taskItems } from "../task-items";

export const metadata = { title: "Hoje · Life Quest" };
export const dynamic = "force-dynamic";

/* Hoje (owner, 2026-12-07): a short encouraging line, the hero's frame (level, XP and life), how the day and the week
   are going, the daily actions and the sessions, each checked right here. */
export default async function Page() {
  const { u, o, s } = await loopUser();
  await ensureScheduled(db(), u.userId);
  /* the goal ladder: weeks already over pay their week rewards (idempotent) before the screen reads the XP */
  await settleWeeks(db(), u.userId, s.timezone);
  const [t, xp, week, paused, penalty, ahead, lifeNow] = await Promise.all([today(db(), u.userId, s.timezone), totalXp(db(), u.userId), weekSummary(db(), u.userId, s.timezone), safetyPaused(db(), u.userId), yesterdayPenalty(db(), u.userId, s.timezone), nextDay(db(), u.userId, s.timezone), life(db(), u.userId, s.timezone)]);
  const [habits, xpToday, ov, rewards, dayTasks] = await Promise.all([habitsOn(db(), u.userId, t.date), xpOn(db(), u.userId, t.date, s.timezone), goalsOverview(db(), u.userId, s.timezone), recentRewards(db(), u.userId, 3), tasksOn(db(), u.userId, t.date)]);
  const activeGoals = ov.goals.filter((g) => g.priceDecision === "aceito" && !g.parked).sort((a, b) => Number(b.starred) - Number(a.starred));
  const win = reviewWindow(t.date, s.reviewWeekday);
  const reviewDue = win.open && !(await hasReview(db(), u.userId, win.weekStart));
  const clock = (d: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: s.timezone, hour: "2-digit", minute: "2-digit" }).format(d);
  const aheadLabel = ahead ? (ahead.tomorrow ? "Amanhã" : `${WEEKDAYS[new Date(ahead.date + "T12:00:00Z").getUTCDay()]} ${ahead.date.slice(8, 10)}/${ahead.date.slice(5, 7)}`) : null;
  const lp = levelProgress(xp);
  const goalsById = new Map(s.goals.map((g) => [g.id, g]));
  const activeIds = new Set(activeGoals.map((g) => g.id));
  const identities = (s.vision?.identities ?? {}) as Record<string, string>;
  const now = new Date();
  const hourOf = (d: Date) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: s.timezone, hour: "2-digit", hourCycle: "h23" }).format(d));
  const items: (TodayItem & { goalId: string | null; end: Date })[] = t.items.filter((i) => !i.moved).map((i) => {
    const g = i.goalId ? goalsById.get(i.goalId) : undefined;
    const m = microByKey(i.microKey);
    const vision = m ? identities[m.axis] : undefined;
    const h = hourOf(i.start);
    return {
      id: i.id,
      status: i.status,
      doneVersion: i.doneVersion,
      time: clock(i.start),
      period: h < 12 ? "Manhã" : h < 18 ? "Tarde" : "Noite",
      past: i.end < now,
      title: i.title,
      area: microLabel(i.microKey),
      color: m ? AXES[m.axis].color : "#63e6ff",
      guard: i.protectsGuard,
      carried: !!i.carriedFrom,
      anchor: i.anchor,
      minimumVersion: i.minimumVersion,
      /* line of sight: today's step → the 1-year goal → the 5-year vision for that area (shown when the row is opened) */
      thread: g ? `${g.title}${vision ? ` → ${vision}` : ""}` : i.protectsGuard ? "Linha de guarda: o que você decidiu não sacrificar" : null,
      goalId: g && activeIds.has(g.id) ? g.id : null,
      end: i.end,
    };
  });
  const habitItems = habits.map((h) => ({ id: h.id, title: h.title, target: h.target, goal: h.goalId ? goalsById.get(h.goalId)?.title ?? null : null, water: h.builtin === "agua", done: h.done, goalId: h.goalId && activeIds.has(h.goalId) ? h.goalId : null }));
  const careItems = items.filter((i) => !i.goalId);
  const careHabits = habitItems.filter((h) => !h.goalId);
  /* "Agora": the session happening now or next; else a goal's daily action not done; else a late session */
  const upcoming = items.find((i) => i.status === "scheduled" && i.end > now && i.goalId) ?? items.find((i) => i.status === "scheduled" && i.end > now);
  const goalHabit = habitItems.find((x) => !x.done && x.goalId);
  const late = items.find((i) => i.status === "scheduled");
  const nowPick = upcoming ?? (goalHabit ? null : late);
  const nowItem: NowItem | null = nowPick
    ? { kind: "sessao", id: nowPick.id, title: nowPick.title, goal: nowPick.goalId ? goalsById.get(nowPick.goalId)?.title ?? null : nowPick.guard ? "linha de guarda" : null, when: nowPick.time, minimumVersion: nowPick.minimumVersion, day: t.date, late: !upcoming }
    : goalHabit
      ? { kind: "diaria", id: goalHabit.id, title: goalHabit.title, goal: goalHabit.goal, when: "Sem horário", minimumVersion: null, day: t.date, late: false }
      : null;
  const due = items.length + habitItems.length;
  const done = items.filter((i) => i.status === "done").length + habitItems.filter((h) => h.done).length;
  const pending = items.filter((i) => i.status === "scheduled");
  /* the owner's rule: every day has at least one small step toward a goal (water is care, not direction) */
  const cheer = encouragement({ welcomeBack: !!penalty?.welcome, due, done, life: lifeNow }, t.date);
  const h = o.heroRow;
  const weekPct = week.planned ? Math.round((week.done / week.planned) * 100) : null;
  return (
    <main className="shell app">
      <header className="today-head">
        <span className="small">{new Intl.DateTimeFormat("pt-BR", { timeZone: s.timezone, weekday: "long", day: "numeric", month: "long" }).format(now)}</span>
        <h1 className="cheer">{cheer.text}</h1>
      </header>

      <HeroFrame
        hero={h ? { model: h.model as HeroModel, hair: h.hair, beard: h.beard, colors: { skin: h.skin, hairColor: h.hairColor, eyes: h.eyes, sig: h.sig }, name: h.name } : null}
        level={lp.level}
        into={lp.into}
        span={lp.span}
        xp={xp}
        life={lifeNow}
        lifeLabel={`Vida: ${lifeLabel(lifeNow).toLowerCase()}`}
      />

      <dl className="stats" aria-label="Desempenho">
        <div><dt>Hoje</dt><dd>{done}<small>/{due}</small></dd></div>
        <div><dt>Semana</dt><dd>{weekPct === null ? "—" : `${weekPct}%`}<small>{week.planned ? ` ${week.done}/${week.planned}` : ""}</small></dd></div>
        <div><dt>XP hoje</dt><dd className="xp">+{xpToday}</dd></div>
      </dl>

      {penalty && !paused && penalty.welcome && (
        <div className="penalty" data-done role="status">
          <span className="ic" aria-hidden="true">↺</span>
          <div><b>Bom te ver de volta</b><p>Sem compensação pelos dias fora. Comece pelo menor passo de hoje: a versão de 2 minutos conta.</p></div>
        </div>
      )}
      {penalty && !paused && !penalty.welcome && isPenaltyKind(penalty.kind) && <PenaltyCard day={penalty.day} missed={penalty.missed} done={penalty.done} text={penaltyText(penalty.kind, penalty.amount)} />}

      {paused && (
        <div className="help" role="status">
          <b>O jogo está em pausa.</b>
          <p className="small">Seu dia segue normalmente. <Link href="/ajuda">Onde buscar ajuda</Link> · <Link href="/jornada">continuar quando quiser</Link></p>
        </div>
      )}

      {nowItem ? <NowCard item={nowItem} /> : due > 0 && done === due ? (
        <section className="now" data-done aria-label="Dia completo"><span className="small">Hoje</span><p className="now-title">Tudo feito. O herói agradece.</p><p className="small">Se quiser, feche o dia com uma frase.</p></section>
      ) : null}

      {reviewDue && !paused && (
        <div className="callout">
          <p><b>Dia de planejar a semana</b> · veja o que a semana mostrou e escolha, dia a dia, as micrometas da próxima.</p>
          <Link className="btn" href="/semana/revisao">Revisar e planejar</Link>
        </div>
      )}
      {ov.monthly.due && !paused && (
        <div className="callout">
          <p><b>Autoavaliação do mês</b> · você está mais perto das metas do ano? Meça, compare com a rota e decida. Vale +50 XP, e cada meta que chegou mais perto vale mais.</p>
          <Link className="btn" href="/metas/mensal">Fazer a autoavaliação</Link>
        </div>
      )}

      <section aria-labelledby="micro-h" className="stack zone-micro" style={{ gap: 6 }}>
        <div className="sec-head">
          <h2 className="period" id="micro-h">Micrometas de hoje</h2>
          <Link className="linkbtn" href="/acoes">Criar micrometa</Link>
        </div>
        {activeGoals.map((g) => {
          const gs = items.filter((i) => i.goalId === g.id);
          const gh = habitItems.filter((x) => x.goalId === g.id);
          const target = weekTarget(g.weekGoal.planned);
          const met = weekGoalMet(g.weekGoal.planned, g.weekGoal.credit);
          const month = goalLadder(g, ov.today, { due: 0, done: 0 }).find((r) => r.key === "mes")?.text;
          return (
            <section key={g.id} className="goal-group" aria-label={`Meta: ${g.title}`}>
              <header className="gg-head">
                <Link href={`/metas#meta-${g.id}`} className="gg-title">{g.starred ? "★ " : ""}{g.title}</Link>
                {month && <span className="small">Este mês: {month}</span>}
                <span className="chips"><span className="chip" data-on={met || undefined}>{target ? `Semana: ${fmtNum(g.weekGoal.credit)} de ${target}${met ? " ✓" : ` · +${XP_WEEK_GOAL} XP ao cumprir`}` : "Semana sem micrometas planejadas"}</span></span>
              </header>
              {gs.length > 0 && <TodayList items={gs} flat />}
              {gh.length > 0 && <HabitList items={gh} day={t.date} grouped />}
              {!gs.length && !gh.length && (
                <p className="small hint-line">Nada para esta meta hoje. <Link href={`/acoes?meta=${g.id}#acao-form`}>Escolher uma micrometa</Link></p>
              )}
            </section>
          );
        })}
        {(careItems.length > 0 || careHabits.length > 0) && (
          <section className="goal-group care" aria-label="Cuidados e guarda">
            <header className="gg-head">
              <span className="gg-title">Cuidados e guarda</span>
              <span className="small">Não contam para as metas, mas mantêm o herói de pé.</span>
            </header>
            {careHabits.length > 0 && <HabitList items={careHabits} day={t.date} grouped />}
            {careItems.length > 0 && <TodayList items={careItems} flat />}
          </section>
        )}
        {!activeGoals.length && !items.length && !habitItems.length && <p className="small">Nenhuma micrometa planejada para hoje.</p>}
      </section>

      <TaskSection
        title="Tarefas de hoje"
        hint="Fez algo a mais ou o dia mudou? Registre aqui, ligado a uma área da sua roda."
        items={taskItems(dayTasks)}
        markable
        weekStart={weekStart(t.date)}
        today={t.date}
        onToday
        cta
      />

      {rewards.length > 0 && (
        <div className="rewards" role="status">
          <b>Seu avanço real rendeu</b>
          <ul>
            {rewards.slice(0, 4).map((r, i) => (
              <li key={i}>
                <span>{r.reason === "semana" ? "Meta da semana cumprida" : r.reason === "mes" ? (r.goal ? "Mais perto no mês" : "Autoavaliação do mês") : r.reason === "marco" ? "Marco do trimestre" : "Meta do ano alcançada"}{r.goal ? <small> · {r.goal}</small> : null}</span>
                <b>+{r.amount} XP</b>
              </li>
            ))}
          </ul>
        </div>
      )}

      {ahead && (
        <details className="ahead" open={!items.length || pending.length === 0}>
          <summary><span className="period">{aheadLabel}</span> <span className="small">{ahead.items.length} {ahead.items.length === 1 ? "sessão" : "sessões"}</span></summary>
          <ul className="ahead-list">
            {ahead.items.map((i) => {
              const m = microByKey(i.microKey);
              return (
                <li key={i.id}>
                  <span className="t">{clock(i.start)}</span>
                  <span><span style={{ color: "#fff" }}>{i.title}</span><br /><span className="tag" style={{ ["--c" as string]: m ? AXES[m.axis].color : "#63e6ff" }}>{microLabel(i.microKey)}</span></span>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      {(pending.length > 0 || !t.reflection) && items.length > 0 && (
        <Link className="btn ghost" href="/checkin">{pending.length ? "Fechar o dia" : "Escrever a frase do dia"}</Link>
      )}
      {t.reflection && <p className="small">Sua frase de hoje: “{t.reflection}”</p>}
    </main>
  );
}
