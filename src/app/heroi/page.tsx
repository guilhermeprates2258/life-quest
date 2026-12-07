import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth/session";
import { db } from "@/db/client";
import { onboardingSnapshot, safetyPaused } from "@/db/repo";
import { planSnapshot } from "@/db/plan-repo";
import { nextStep } from "@/domain/onboarding";
import { planStep } from "@/domain/plan";

export const metadata = { title: "Seu herói · Life Quest" };
export const dynamic = "force-dynamic";

/** The world before the plan exists: the same upright game as the Mundo tab, with a way back instead of the tab bar
    (the tabs need the plan). Once the plan is confirmed, the Mundo tab is the place. */
export default async function Page() {
  const u = await requireUser();
  const o = await onboardingSnapshot(db(), u.userId);
  if (!o.heroRow || nextStep({ ...o, scores: o.wheelComplete ? o.scores : null }) !== "concluido") redirect("/jornada");
  if (await safetyPaused(db(), u.userId)) redirect("/ajuda?pausa=1");
  const ready = planStep(await planSnapshot(db(), u.userId)) === "pronto";
  if (ready) redirect("/mundo");
  return (
    <>
      <div className="world-bar">
        <Link href="/jornada" className="linkbtn">← Voltar</Link>
        <span className="small">Seu herói</span>
        <Link href="/plano" className="linkbtn">Montar plano</Link>
      </div>
      <iframe className="world world-top" src="/jogo?app=1" title="O mundo do seu herói" />
    </>
  );
}
