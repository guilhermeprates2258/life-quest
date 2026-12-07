"use server";
/* Turning notifications on and off. The person comes from the session; the subscription is checked against the
   browsers' push services before it is stored (src/domain/push.ts). */
import { requireUser } from "@/auth/session";
import { db } from "@/db/client";
import * as game from "@/db/game-repo";
import { validSubscription } from "@/domain/push";
import { sendTo, vapid } from "@/server/push";

export async function pushPublicKey(): Promise<string> {
  await requireUser();
  return (await vapid(db())).publicKey;
}

export async function subscribePush(sub: unknown): Promise<{ error?: string }> {
  const u = await requireUser();
  const s = validSubscription(sub);
  if (!s) return { error: "Este navegador não aceitou as notificações." };
  await game.saveSubscription(db(), u.userId, s);
  await sendTo(db(), u.userId, { title: "Notificações ligadas", body: "Uma por dia, no máximo. Prometo não exagerar. (Talvez um pouco de sarcasmo.)", url: "/hoje", tag: "lq-teste" });
  return {};
}

export async function unsubscribePush(endpoint: unknown): Promise<void> {
  const u = await requireUser();
  if (typeof endpoint === "string" && endpoint.length <= 1000) await game.removeSubscription(db(), u.userId, endpoint);
}
