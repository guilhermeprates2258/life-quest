import "server-only";
import { redirect } from "next/navigation";
import { requireUser } from "@/auth/session";
import { db } from "@/db/client";
import { generateFinds } from "@/db/game-repo";
import { onboardingSnapshot } from "@/db/repo";
import { touchSeen, planSnapshot } from "@/db/plan-repo";
import { planStep } from "@/domain/plan";

/** Shared guard for the daily-loop tabs: onboarding first, then the plan. */
export async function loopUser() {
  const u = await requireUser();
  const o = await onboardingSnapshot(db(), u.userId);
  if (!o.discoveryDone) redirect("/jornada");
  const s = await planSnapshot(db(), u.userId);
  if (planStep(s) !== "pronto") redirect("/plano");
  await markVisit(u.userId, s.lastSeenAt);
  return { u, o, s };
}

/** Opening the app: what the hero found while the person was away is written first (it depends on the previous
    visit), then the visit is recorded. Throttled to once every 10 minutes. */
export async function markVisit(userId: string, lastSeen: Date | null) {
  const now = new Date();
  if (lastSeen && now.getTime() - lastSeen.getTime() < 600_000) return;
  await generateFinds(db(), userId, lastSeen, now);
  await touchSeen(db(), userId, now);
}
