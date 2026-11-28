import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth/session";
import { db } from "@/db/client";
import { onboardingSnapshot, safetyPaused } from "@/db/repo";
import { planSnapshot, today, totalXp, weekSummary } from "@/db/plan-repo";
import { planStep, microLabel } from "@/domain/plan";
import { levelProgress, position, WORLDS } from "@/domain/progression";
import { microByKey, AXES } from "@/domain/taxonomy";
import { signOut } from "@/app/actions";
import { TodayList, Reflection } from "./today";

export const metadata = { title: "Hoje · Life Quest" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requireUser();
  const o = await onboardingSnapshot(db(), u.userId);
  if (!o.discoveryDone) redirect("/jornada");
  const s = await planSnapshot(db(), u.userId);
  if (planStep(s) !== "pronto") redirect("/plano");
  const [t, xp, week, paused] = await Promise.all([today(db(), u.userId, s.timezone), totalXp(db(), u.userId), weekSummary(db(), u.userId, s.timezone), safetyPaused(db(), u.userId)]);
  const lp = levelProgress(xp);
  const pos = position(xp, 0);
  const goalsByKey = new Map(s.goals.map((g) => [g.id, g]));
  const value = s.vision?.values[0];
  const items = t.items.map((i) => {
    const g = i.goalId ? goalsByKey.get(i.goalId) : undefined;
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
    <main className="shell">
      <div className="top">
        <span className="brand">LIFE QUEST</span>
        <Link className="small" href="/conta">Conta</Link>
      </div>
      <span className="kicker">Hoje · {new Intl.DateTimeFormat("pt-BR", { timeZone: s.timezone, weekday: "long", day: "numeric", month: "long" }).format(new Date())}</span>
      <div className="panel neo stack">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span>Nível <b className="xp">{lp.level}</b></span>
          <span className="small">{xp} XP · {WORLDS[pos.world]?.name}, ponto {pos.node} de 8</span>
        </div>
        <div className="bar" role="progressbar" aria-label="Progresso no nível" aria-valuemin={0} aria-valuemax={lp.span} aria-valuenow={lp.into} aria-valuetext={`${lp.into} de ${lp.span} XP`}><i style={{ ["--p" as string]: `${(lp.into / lp.span) * 100}%` }} /></div>
        <p className="small">Esta semana: {week.done} de {week.planned} atividades. Consistência semanal conta mais que sequência: um dia de pausa por semana não quebra nada.</p>
      </div>
      {paused && (
        <div className="help" role="status">
          <b>O jogo está em pausa.</b>
          <p className="small">Você pode seguir com o dia normalmente. <Link href="/ajuda">Onde buscar ajuda</Link> · <Link href="/jornada">continuar quando quiser</Link></p>
        </div>
      )}
      {items.length ? <TodayList items={items} /> : <p className="lead">Nada planejado para hoje. Descanso também é parte do plano.</p>}
      <Reflection value={value ?? null} initial={t.reflection} />
      {!paused && <a className="btn" href="/jogo">Ver meu herói no mundo</a>}
      <Link className="btn ghost" href="/plano?editar=semana">Ajustar a semana</Link>
      <form action={signOut}><button className="btn ghost">Sair</button></form>
    </main>
  );
}
