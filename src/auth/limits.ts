import "server-only";
/* Attempt limits for sign-in and sign-up, shared by every server instance through the database. Keys are hashed, so
   the table never holds an email or IP address in clear. Limits are layered so one person cannot lock another out:
   the strict limit is per email + network; the per-email limit is loose and only stops large-scale guessing. */
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { db } from "@/db/client";
import { clearRateLimit, hitRateLimit, purgeExpired } from "@/db/repo";

const WINDOW = 15 * 60_000;
const keyHash = (k: string) => createHash("sha256").update("lq-rate:" + k).digest("hex");

export const LIMITS = {
  signinPair: 8, // same email from the same network
  signinEmail: 50, // same email from anywhere
  signinIp: 60, // any email from one network
  signupIp: 30, // new accounts from one network (a class on one Wi-Fi fits)
} as const;

/** Client network as seen by the platform. On Vercel `x-real-ip` / the first `x-forwarded-for` hop is set by the
    edge; elsewhere put the app behind a proxy that overwrites these headers. */
export async function clientKey(): Promise<string> {
  const h = await headers();
  return (h.get("x-real-ip") ?? (h.get("x-forwarded-for") ?? "").split(",")[0]!).trim() || "local";
}

async function over(key: string, limit: number): Promise<boolean> {
  return (await hitRateLimit(db(), keyHash(key), WINDOW)) > limit;
}

export async function signinBlocked(email: string): Promise<boolean> {
  const ip = await clientKey();
  /* housekeeping now and then, never on the hot path's critical result */
  if (Math.random() < 0.02) void purgeExpired(db()).catch(() => undefined);
  const results = await Promise.all([over(`in:${email}|${ip}`, LIMITS.signinPair), over(`in:${email}`, LIMITS.signinEmail), over(`in-ip:${ip}`, LIMITS.signinIp)]);
  return results.some(Boolean);
}

export async function signinSucceeded(email: string) {
  await clearRateLimit(db(), keyHash(`in:${email}|${await clientKey()}`));
}

export async function signupBlocked(): Promise<boolean> {
  return over(`up-ip:${await clientKey()}`, LIMITS.signupIp);
}
