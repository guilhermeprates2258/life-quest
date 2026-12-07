import Link from "next/link";
import { requireUser } from "@/auth/session";
import { db } from "@/db/client";
import { onboardingSnapshot } from "@/db/repo";
import { nextStep, ONBOARDING_STEPS } from "@/domain/onboarding";
import { axisAverages, readPatterns, extremes } from "@/domain/wheel";
import { AXES, AXIS_KEYS, MICROS } from "@/domain/taxonomy";
import { Agreement, Profile, HeroStep, WheelStep, ImportanceStep, ReadinessStep, DiscoveryStep } from "./steps";
import { VisionStep } from "@/app/plano/steps";
import { PartTwo } from "./part-two";
import { signOut } from "@/app/actions";
import { redirect } from "next/navigation";
import { planSnapshot } from "@/db/plan-repo";
import { planStep } from "@/domain/plan";
import { aiEnabled } from "@/ai/provider";

export const metadata = { title: "Sua jornada · Life Quest" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requireUser();
  const s = await onboardingSnapshot(db(), u.userId);
  const step = nextStep({ ...s, scores: s.wheelComplete ? s.scores : null });
  const idx = ONBOARDING_STEPS.findIndex((x) => x.key === step);
  if (step === "concluido" && planStep(await planSnapshot(db(), u.userId)) === "pronto") redirect("/hoje");

  return (
    <main className="shell">
      <div className="top">
        <span className="brand">LIFE QUEST</span>
        <Link className="small" href="/conta">Conta</Link>
      </div>
      {step !== "concluido" && (
        <ol className="steps" aria-label={idx === 0 ? "Antes de começar" : `Etapa ${idx} de ${ONBOARDING_STEPS.length - 1}: ${ONBOARDING_STEPS[idx]?.label}`}>
          {ONBOARDING_STEPS.map((x, i) => <li key={x.key} data-st={i < idx ? "done" : i === idx ? "now" : "next"} />)}
        </ol>
      )}
      {step === "acordo" && <Agreement ai={aiEnabled()} />}
      {step === "perfil" && <Profile />}
      {step === "visao" && <VisionStep guide seed={{ portrait: "", values: [], feared: "" }} quotes={[]} doneHref="/jornada" />}
      {step === "heroi" && <HeroStep suggestedName={(s.displayName ?? "").split(" ")[0] ?? ""} />}
      {step === "roda" && (s.scores ? <WheelStep initial={s.scores} /> : <PartTwo><WheelStep initial={null} /></PartTwo>)}
      {step === "importancia" && <ImportanceStep scores={s.scores as number[]} />}
      {step === "prontidao" && <ReadinessStep />}
      {step === "descoberta" && <DiscoveryStep />}
      {step === "concluido" && <Done s={s} />}
    </main>
  );
}

function Done({ s }: { s: Awaited<ReturnType<typeof onboardingSnapshot>> }) {
  const scores = s.scores as number[];
  const avg = axisAverages(scores);
  const patterns = readPatterns(scores, s.importance ?? []);
  const { weakest } = extremes(scores);
  return (
    <>
      <span className="kicker">Retrato e perguntas concluídos</span>
      <h1>Sua jornada <em>começa agora</em>, {s.displayName?.split(" ")[0]}</h1>
      <div className="panel neo axbars">
        {AXIS_KEYS.map((a) => (
          <div className="axbar" key={a} style={{ ["--c" as string]: AXES[a].color }}>
            <span>{AXES[a].label}</span>
            <b>{avg[a].toFixed(1)}</b>
            <div className="bar"><i style={{ ["--p" as string]: `${avg[a] * 10}%` }} /></div>
          </div>
        ))}
      </div>
      <p className="lead">Áreas que pedem atenção: <b>{weakest.map((i) => MICROS[i]!.display).join(", ")}</b>.</p>
      {patterns[0] && (
        <div className="panel">
          <span className="kicker">Uma hipótese, não um rótulo</span>
          <p className="lead">{patterns[0].question}</p>
          <p className="small">Vamos usar isso na escolha do foco e das metas. Você confirma ou corrige.</p>
        </div>
      )}
      <ol className="small">
        <li>Foco e linha de guarda</li>
        <li>Metas de 1 ano, cada uma com o seu preço</li>
        <li>Plano semanal que cabe no tempo que você tem</li>
      </ol>
      <Link className="btn" href="/plano">Montar meu plano</Link>
      <Link className="btn ghost" href="/heroi">Ver meu herói no mundo</Link>
      <form action={signOut}><button className="btn ghost">Sair</button></form>
    </>
  );
}
