import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { appCsp, gameCsp, inlineScriptHashes } from "./csp";

describe("CSP", () => {
  it("app pages allow scripts only by nonce, never inline or eval in production", () => {
    const c = appCsp("abc");
    expect(c).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(c).not.toContain("unsafe-eval");
    expect(c).toContain("frame-ancestors 'none'");
    expect(c).toContain("object-src 'none'");
  });
  it("the game is allowed by the hash of its exact inline scripts", () => {
    const doc = "<head><script>boot()</script></head><body><script>\nrun()\n</script></body>";
    const h = (s: string) => `'sha256-${createHash("sha256").update(s).digest("base64")}'`;
    expect(inlineScriptHashes(doc)).toEqual([h("boot()"), h("\nrun()\n")]);
    expect(gameCsp(doc)).toContain(`script-src ${h("boot()")} ${h("\nrun()\n")}`);
  });
  it("a document with no scripts allows none", () => {
    expect(gameCsp("<p>oi</p>")).toContain("script-src 'none'");
  });
});
