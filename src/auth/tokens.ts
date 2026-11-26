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

