import Link from "next/link";
import { db } from "@/db/client";
import { totalXp } from "@/db/plan-repo";
import { levelProgress, position, WORLDS } from "@/domain/progression";
import { READINESS } from "@/domain/motivation";
import { HERO_MODELS } from "@/domain/hero";
import { AXES, AXIS_KEYS, MICROS } from "@/domain/taxonomy";
import { IDENTITY_PREFIX, microLabel } from "@/domain/plan";
import { PENALTY, WEEKDAY_NAMES } from "@/domain/review";
import { PenaltySwitch } from "./penalty";
import { ReviewDayPicker } from "./settings";
import { PushToggle } from "@/components/PushToggle";
import { HeroPreview } from "@/components/HeroPreview";
import { WheelChart } from "@/components/WheelChart";
import { InstallHint } from "@/components/InstallHint";
import { signOut } from "@/app/actions";
import { loopUser } from "../guard";

export const metadata = { title: "Eu · Life Quest" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { u, o, s } = await loopUser();
  const xp = await totalXp(db(), u.userId);
  const lp = levelProgress(xp);
  const pos = position(xp, 0);
  const scores = (o.scores ?? []) as number[];
  const h = o.heroRow;
  const age = o.birthYear ? new Date().getUTCFullYear() - o.birthYear : null;
  const avg = (a: (typeof AXIS_KEYS)[number]) => {
    const v = MICROS.filter((m) => m.axis === a).map((m) => scores[m.index] ?? 0);
    return v.reduce((x, y) => x + y, 0) / v.length;
  };
  const v = s.vision;
  const identities = (v?.identities ?? {}) as Record<string, string>;
  return (
    <main className="shell app">
      {v && (
        <section className="vision-hero" aria-labelledby="minha-visao">
          <span className="kicker" id="minha-visao">Minha visão · 5 anos</span>
          <blockquote className="statement">{v.statement || v.portrait}</blockquote>
          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>{v.values.map((x) => <span key={x} className="tag" style={{ ["--c" as string]: "var(--amber)" }}>{x}</span>)}</div>
          <details>
            <summary>Ler a visão inteira</summary>
            {v.statement && <p className="lead">{v.portrait}</p>}
            <ul className="vision-axes">
              {AXIS_KEYS.map((a) => identities[a] && <li key={a}><small style={{ color: AXES[a].color }}>{IDENTITY_PREFIX[a]}</small>{identities[a]}</li>)}
            </ul>
            <Link className="linkbtn" href="/metas/visao">Reescrever minha visão</Link>
          </details>
          {!v.statement && <Link className="linkbtn" href="/metas/visao">Escrever a declaração da visão</Link>}
        </section>
      )}

      <div className="pagehead">
        <div className="stack" style={{ gap: 4 }}>
          <span className="small">{o.readiness ? READINESS[o.readiness].label : "Jornada"}</span>
          <h1>{o.displayName ?? "Eu"}</h1>
        </div>
        {age && <span className="small">{age} anos</span>}
      </div>

      <div className="panel neo" style={{ display: "grid", gridTemplateColumns: "96px 1fr", gap: 14, alignItems: "center" }}>
        {h && <HeroPreview model={h.model as "m" | "f"} hair={h.hair} beard={h.beard} colors={{ skin: h.skin, hairColor: h.hairColor, eyes: h.eyes, sig: h.sig }} label={`Seu herói ${h.name}, ${HERO_MODELS[h.model as "m" | "f"]?.label ?? ""}`} className="hero-mini" />}
        <div className="stack" style={{ gap: 6 }}>
          <b style={{ font: "700 20px var(--display)" }}>{h?.name ?? "Herói"}</b>
          <span className="small">Nível {lp.level} · {xp} XP</span>
          <span className="small">{WORLDS[pos.world]?.name}, ponto {pos.node} de 8</span>
          <div className="bar" role="progressbar" aria-label="Progresso no nível" aria-valuemin={0} aria-valuemax={lp.span} aria-valuenow={lp.into}><i style={{ ["--p" as string]: `${(lp.into / lp.span) * 100}%` }} /></div>
        </div>
      </div>

      {scores.length === 24 && (
        <section className="stack" aria-labelledby="roda">
          <h2 className="period" id="roda">Minha roda da vida</h2>
          <WheelChart scores={scores} focus={s.focus} guard={s.guard} />
          <div className="rows">
            {AXIS_KEYS.map((a) => <div key={a} className="rowline"><span className="tag" style={{ ["--c" as string]: AXES[a].color, fontSize: 14, color: "var(--ink2)" }}>{AXES[a].label}</span><b>{avg(a).toFixed(1)}</b></div>)}
          </div>
          <p className="small">Contorno branco: foco ({s.focus.map(microLabel).join(", ")}). Contorno dourado: guarda ({s.guard.map(microLabel).join(", ")}).</p>
        </section>
      )}

      <section className="stack" style={{ gap: 0 }} aria-labelledby="configuracoes-t" id="configuracoes">
        <h2 className="period" id="configuracoes-t">Configurações</h2>
        <div className="setting">
          <b>Dia da revisão da semana</b>
          <p className="small">O convite para a revisão aparece toda {WEEKDAY_NAMES[s.reviewWeekday]} e fica até dois dias depois.</p>
          <ReviewDayPicker day={s.reviewWeekday} />
        </div>
        <div className="setting">
          <b>Notificações</b>
          <PushToggle />
        </div>
        <div className="setting">
          <b>Compensação de um dia incompleto</b>
          <p className="small">Cada atividade que ficar sem fazer vira, no dia seguinte, {s.penaltyKind === "passos" ? `+${PENALTY.passos.per.toLocaleString("pt-BR")} passos (até +${PENALTY.passos.max.toLocaleString("pt-BR")})` : `+${PENALTY.agua.per} mL de água (até +1 L)`}. Dias marcados como &ldquo;a vida está pesada&rdquo; não contam.</p>
          <PenaltySwitch kind={s.penaltyKind} />
        </div>
        <div className="setting">
          <b>App no celular</b>
          <InstallHint bare />
        </div>
      </section>

      <section className="stack" style={{ gap: 0 }} aria-labelledby="conta">
        <h2 className="period" id="conta">Conta</h2>
        <Link className="linkbtn" href="/conta">Meus dados e privacidade</Link>
        <Link className="linkbtn" href="/ajuda">Onde buscar ajuda</Link>
        <form action={signOut}><button className="linkbtn">Sair</button></form>
      </section>
    </main>
  );
}
