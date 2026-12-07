import "server-only";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth/session";
import { db } from "@/db/client";
import { onboardingSnapshot } from "@/db/repo";
import { planSnapshot } from "@/db/plan-repo";
import { planStep } from "@/domain/plan";

/** Shared guard for the daily-loop tabs: onboarding first, then the plan. */
export async function loopUser() {
  const u = await requireUser();
  const o = await onboardingSnapshot(db(), u.userId);
  if (!o.discoveryDone) redirect("/jornada");
  const s = await planSnapshot(db(), u.userId);
  if (planStep(s) !== "pronto") redirect("/plano");
  return { u, o, s };
}
