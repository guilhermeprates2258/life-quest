import Link from "next/link";
import { db } from "@/db/client";
import { safetyPaused } from "@/db/repo";
import { ensureScheduled, hasReview, nextDay, today, totalXp, weekSummary, yesterdayPenalty } from "@/db/plan-repo";
import { isPenaltyKind, penaltyText, reviewWindow } from "@/domain/review";
import { WEEKDAYS } from "@/domain/plan";
import { PenaltyCard } from "./penalty";
import { microLabel } from "@/domain/plan";
import { levelProgress } from "@/domain/progression";
import { microByKey, AXES } from "@/domain/taxonomy";
import { loopUser } from "../guard";
import { TodayList, type TodayItem } from "./today";

export const metadata = { title: "Hoje · Life Quest" };
export const dynamic = "force-dynamic";

/* One screen, one job: what to do today. The game's numbers stay in the World tab; here only the level chip. */
export default async function Page() {
  const { u, s } = await loopUser();
  await ensureScheduled(db(), u.userId);
  const [t, xp, week, paused, penalty, ahead] = await Promise.all([today(db(), u.userId, s.timezone), totalXp(db(), u.userId), weekSummary(db(), u.userId, s.timezone), safetyPaused(db(), u.userId), yesterdayPenalty(db(), u.userId, s.timezone), nextDay(db(), u.userId, s.timezone)]);
  const win = reviewWindow(t.date, s.reviewWeekday);
  const reviewDue = win.open && !(await hasReview(db(), u.userId, win.weekStart));
  const clock = (d: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: s.timezone, hour: "2-digit", minute: "2-digit" }).format(d);
  const aheadLabel = ahead ? (ahead.tomorrow ? "Amanhã" : `${WEEKDAYS[new Date(ahead.date + "T12:00:00Z").getUTCDay()]} ${ahead.date.slice(8, 10)}/${ahead.date.slice(5, 7)}`) : null;
  const lp = levelProgress(xp);
  const goalsById = new Map(s.goals.map((g) => [g.id, g]));
  const identities = (s.vision?.identities ?? {}) as Record<string, string>;
  const now = new Date();
  const hourOf = (d: Date) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: s.timezone, hour: "2-digit", hourCycle: "h23" }).format(d));
  const items: TodayItem[] = t.items.map((i) => {
    const g = i.goalId ? goalsById.get(i.goalId) : undefined;
    const m = microByKey(i.microKey);
    const vision = m ? identities[m.axis] : undefined;
    const h = hourOf(i.start);
    return {
      id: i.id,
      status: i.status,
      doneVersion: i.doneVersion,
      time: new Intl.DateTimeFormat("pt-BR", { timeZone: s.timezone, hour: "2-digit", minute: "2-digit" }).format(i.start),
      period: h < 12 ? "Manhã" : h < 18 ? "Tarde" : "Noite",
      past: i.end < now,
      title: i.title,
      area: microLabel(i.microKey),
      color: m ? AXES[m.axis].color : "#63e6ff",
      guard: i.protectsGuard,
      anchor: i.anchor,
      minimumVersion: i.minimumVersion,
      /* line of sight: today's step → the 1-year goal → the 5-year vision for that area (shown when the row is opened) */
      thread: g ? `${g.title}${vision ? ` → ${vision}` : ""}` : i.protectsGuard ? "Linha de guarda: o que você decidiu não sacrificar" : null,
    };
  });
  const done = items.filter((i) => i.status === "done").length;
  const pending = items.filter((i) => i.status === "scheduled");
  const r = 26, c = 2 * Math.PI * r, frac = items.length ? done / items.length : 0;
  return (
    <main className="shell app">
      <div className="pagehead">
        <div className="stack" style={{ gap: 2 }}>
          <span className="small">{new Intl.DateTimeFormat("pt-BR", { timeZone: s.timezone, weekday: "long", day: "numeric", month: "long" }).format(now)}</span>
          <h1>Hoje</h1>
        </div>
        <Link href="/eu" className="lvl" aria-label={`Nível ${lp.level}, ${xp} XP`}>Nível <b>{lp.level}</b></Link>
      </div>

      {items.length > 0 && (
        <div className="today-sum">
          <svg className="ring" viewBox="0 0 64 64" role="img" aria-label={`${done} de ${items.length} feitos hoje`}>
            <circle cx="32" cy="32" r={r} stroke="rgba(143,155,196,.18)" />
            <circle cx="32" cy="32" r={r} stroke="var(--ok)" strokeDasharray={`${c * frac} ${c}`} transform="rotate(-90 32 32)" strokeLinecap="butt" />
          </svg>
          <div>
            <b>{done} de {items.length}</b>
            <p>{done === items.length ? "Tudo feito hoje. Bom trabalho." : `Na semana: ${week.done} de ${week.planned}. Um dia de pausa não quebra nada.`}</p>
          </div>
        </div>
      )}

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

      {reviewDue && !paused && (
        <div className="callout">
          <p><b>Dia de revisão</b> · 2 minutos para olhar a semana e ajustar o que travou.</p>
          <Link className="btn" href="/semana/revisao">Fazer a revisão</Link>
        </div>
      )}

      {items.length ? <TodayList items={items} /> : <p className="lead">Nada planejado para hoje. Descanso também faz parte do plano.</p>}

      {ahead && (
        <details className="ahead" open={!items.length || pending.length === 0}>
          <summary><span className="period">{aheadLabel}</span> <span className="small">{ahead.items.length} {ahead.items.length === 1 ? "atividade" : "atividades"}</span></summary>
          <ul className="ahead-list">
            {ahead.items.map((i) => {
              const m = microByKey(i.microKey);
              return (
                <li key={i.id}>
                  <span className="t">{clock(i.start)}</span>
                  <span><span style={{ color: "#fff" }}>{i.title}</span><br /><span className="tag" style={{ ["--c" as string]: m ? AXES[m.axis].color : "#63e6ff" }}>{microLabel(i.microKey)}{i.minimumVersion ? ` · mínimo: ${i.minimumVersion}` : ""}</span></span>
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
