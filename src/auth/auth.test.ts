import { describe, expect, it } from "vitest";
import { hashPassword, validatePassword, verifyPassword } from "./password";
import { hashToken, newToken, normalizeEmail, rateLimited, EMAIL_RE } from "./tokens";

describe("passwords", () => {
  it("hashes with a random salt and verifies", async () => {
    const h1 = await hashPassword("correct horse battery");
    const h2 = await hashPassword("correct horse battery");
    expect(h1).not.toBe(h2);
    expect(h1.startsWith("scrypt$131072$8$1$")).toBe(true);
    expect(await verifyPassword("correct horse battery", h1)).toBe(true);
    expect(await verifyPassword("correct horse batterY", h1)).toBe(false);
    expect(await verifyPassword("x", "garbage")).toBe(false);
  });
  it("asks for length, not composition", () => {
    expect(validatePassword("short")).toMatch(/10/);
    expect(validatePassword("aaaaaaaaaaaa")).toMatch(/fácil/);
    expect(validatePassword("guilherme-2026", "guilherme@x.com")).toMatch(/e-mail/);
    expect(validatePassword("uma frase longa qualquer")).toBeNull();
  });
});

describe("tokens", () => {
  it("are random and stored only as a hash", () => {
    const t = newToken();
    expect(t).toHaveLength(43);
    expect(newToken()).not.toBe(t);
    expect(hashToken(t)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(t)).not.toContain(t);
  });
  it("normalises and validates email", () => {
    expect(normalizeEmail("  Ana@X.COM ")).toBe("ana@x.com");
    expect(EMAIL_RE.test("ana@x.com")).toBe(true);
    expect(EMAIL_RE.test("ana@x")).toBe(false);
    expect(EMAIL_RE.test("a na@x.com")).toBe(false);
  });
  it("rate-limits repeated attempts per key", () => {
    const now = 1_000_000;
    for (let i = 0; i < 8; i++) expect(rateLimited("k", 8, 1000, now)).toBe(false);
    expect(rateLimited("k", 8, 1000, now)).toBe(true);
    expect(rateLimited("k", 8, 1000, now + 2000)).toBe(false);
  });
});
