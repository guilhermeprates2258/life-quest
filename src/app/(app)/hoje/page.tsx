import Link from "next/link";
import { db } from "@/db/client";
import { safetyPaused } from "@/db/repo";
import { ensureScheduled, today, totalXp, weekSummary } from "@/db/plan-repo";
import { microLabel } from "@/domain/plan";
import { loopUser } from "../guard";
import { levelProgress, position, WORLDS } from "@/domain/progression";
import { microByKey, AXES } from "@/domain/taxonomy";
import { TodayList } from "./today";

export const metadata = { title: "Hoje · Life Quest" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { u, s } = await loopUser();
  await ensureScheduled(db(), u.userId);
  const [t, xp, week, paused] = await Promise.all([today(db(), u.userId, s.timezone), totalXp(db(), u.userId), weekSummary(db(), u.userId, s.timezone), safetyPaused(db(), u.userId)]);
  const lp = levelProgress(xp);
  const pos = position(xp, 0);
  const goalsById = new Map(s.goals.map((g) => [g.id, g]));
  const value = s.vision?.values[0];
  const pending = t.items.filter((i) => i.status === "scheduled").length;
  const items = t.items.map((i) => {
    const g = i.goalId ? goalsById.get(i.goalId) : undefined;
    const m = microByKey(i.microKey);
    return {
      id: i.id,
      status: i.status,
      time: new Intl.DateTimeFormat("pt-BR", { timeZone: s.timezone, hour: "2-digit", minute: "2-digit" }).format(i.start),
      title: i.title,
      area: microLabel(i.microKey),
      color: m ? AXES[m.axis].color : "#63e6ff",
      guard: i.protectsGuard,
      anchor: i.anchor,
      minimumVersion: i.minimumVersion,
      /* line of sight: today's step → the goal → the person's own value */
      thread: g ? `${g.title}${value ? ` → ${value}` : ""}` : i.protectsGuard ? "Linha de guarda: o que você decidiu não sacrificar" : null,
    };
  });
  return (
    <main className="shell app">
      <div className="pagehead">
        <div className="stack" style={{ gap: 4 }}>
          <span className="kicker">{new Intl.DateTimeFormat("pt-BR", { timeZone: s.timezone, weekday: "long", day: "numeric", month: "long" }).format(new Date())}</span>
          <h1>Hoje</h1>
        </div>
        <Link href="/eu" className="small">Nível <b style={{ color: "#fff" }}>{lp.level}</b></Link>
      </div>
      <div className="panel neo stack" style={{ gap: 8 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="small">{xp} XP · {WORLDS[pos.world]?.name}, ponto {pos.node} de 8</span>
          <span className="small">Semana: <b style={{ color: "#fff" }}>{week.done}/{week.planned}</b></span>
        </div>
        <div className="bar" role="progressbar" aria-label="Progresso no nível" aria-valuemin={0} aria-valuemax={lp.span} aria-valuenow={lp.into} aria-valuetext={`${lp.into} de ${lp.span} XP`}><i style={{ ["--p" as string]: `${(lp.into / lp.span) * 100}%` }} /></div>
      </div>
      {paused && (
        <div className="help" role="status">
          <b>O jogo está em pausa.</b>
          <p className="small">Você pode seguir com o dia normalmente. <Link href="/ajuda">Onde buscar ajuda</Link> · <Link href="/jornada">continuar quando quiser</Link></p>
        </div>
      )}
      <Link className="btn" href="/checkin">{pending ? `Fazer o check-in (${pending} pendente${pending > 1 ? "s" : ""})` : "Ver o check-in do dia"}</Link>
      {items.length ? <TodayList items={items} /> : <p className="lead">Nada planejado para hoje. Descanso também é parte do plano.</p>}
      {t.reflection && <p className="small">Sua frase de hoje: “{t.reflection}”</p>}
    </main>
  );
}
