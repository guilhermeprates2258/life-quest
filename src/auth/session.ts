import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db/client";
import { createSession, deleteSession, userForSession } from "@/db/repo";
import { hashToken, newToken, sessionExpiry, SESSION_COOKIE, SESSION_DAYS } from "./tokens";

export async function startSession(userId: string) {
  const token = newToken();
  await createSession(db(), userId, hashToken(token), sessionExpiry());
  const jar = await cookies();
  const host = (await headers()).get("host") ?? "";
  /* Secure everywhere except plain-http localhost, where browsers would drop a Secure cookie during local testing */
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: !local,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
}

/** The signed-in person, or null. Cached per request. */
export const currentUser = cache(async (): Promise<{ userId: string; email: string } | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  return userForSession(db(), hashToken(token));
});

export async function requireUser(): Promise<{ userId: string; email: string }> {
  const u = await currentUser();
  if (!u) redirect("/entrar");
  return u;
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(db(), hashToken(token));
  jar.delete(SESSION_COOKIE);
}
