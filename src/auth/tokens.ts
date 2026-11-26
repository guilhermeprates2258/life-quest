/* Opaque session tokens: 256 random bits in the cookie, only their SHA-256 in the database. A leaked database therefore
   does not leak usable sessions. */
import { createHash, randomBytes } from "node:crypto";

export const SESSION_COOKIE = "lq_session";
export const SESSION_DAYS = 30;

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function sessionExpiry(now = new Date()): Date {
  return new Date(now.getTime() + SESSION_DAYS * 86_400_000);
}

export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/* A small fixed-window limiter for sign-in and sign-up attempts, per key (email or IP). In-memory, so it protects one
   server instance; a shared store is listed in the known limitations for multi-instance deployments. */
const hits = new Map<string, { count: number; until: number }>();
export function rateLimited(key: string, limit = 8, windowMs = 15 * 60_000, now = Date.now()): boolean {
  const h = hits.get(key);
  if (!h || h.until < now) {
    hits.set(key, { count: 1, until: now + windowMs });
    return false;
  }
  h.count++;
  return h.count > limit;
}

export function resetRateLimit(key: string) {
  hits.delete(key);
}
