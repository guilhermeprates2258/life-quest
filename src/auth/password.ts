/* Password hashing with scrypt (Node's crypto, no native dependency). Parameters follow OWASP's minimum for scrypt
   (N = 2^17, r = 8, p = 1). The stored format carries the parameters so they can be raised later. */
import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";

const N = 2 ** 17, r = 8, p = 1, KEYLEN = 64;
const MAXMEM = 256 * N * r; // scrypt needs ~128·N·r bytes

function scrypt(password: string, salt: Buffer, keylen: number, opts: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => scryptCb(password.normalize("NFKC"), salt, keylen, opts, (err, key) => (err ? reject(err) : resolve(key))));
}

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 200;

/** Length is the rule that matters (NIST SP 800-63B); no composition rules. */
export function validatePassword(pw: string, email?: string): string | null {
  if (pw.length < PASSWORD_MIN) return `Use pelo menos ${PASSWORD_MIN} caracteres.`;
  if (pw.length > PASSWORD_MAX) return `Use no máximo ${PASSWORD_MAX} caracteres.`;
  if (email && pw.toLowerCase().includes(email.split("@")[0]!.toLowerCase()) && email.split("@")[0]!.length >= 4) return "A senha não pode conter o seu e-mail.";
  if (/^(.)\1+$/.test(pw) || /^(0123456789|1234567890|senha12345|password12)/i.test(pw)) return "Essa senha é fácil demais de adivinhar.";
  return null;
}

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, KEYLEN, { N, r, p, maxmem: MAXMEM });
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, rr, pp, s, k] = parts as [string, string, string, string, string, string];
  const expected = Buffer.from(k, "base64url");
  const key = await scrypt(pw, Buffer.from(s, "base64url"), expected.length, { N: Number(n), r: Number(rr), p: Number(pp), maxmem: 256 * Number(n) * Number(rr) });
  return key.length === expected.length && timingSafeEqual(key, expected);
}

/** A hash to verify against when the email does not exist, so both paths take the same time (no account enumeration). */
let dummy: Promise<string> | null = null;
export function dummyHash(): Promise<string> {
  dummy ??= hashPassword(randomBytes(12).toString("base64url"));
  return dummy;
}
