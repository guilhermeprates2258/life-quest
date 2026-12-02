/* Content-Security-Policy builders. App pages get a per-request nonce (set by src/proxy.ts); the game document, which
   is one large inline script, is allowed by the hash of its exact script bodies instead. Styles stay 'unsafe-inline'
   because React style attributes and the game's canvas UI use them; scripts never do. */
import { createHash } from "node:crypto";


function join(directives: Record<string, string>): string {
  return Object.entries(directives)
    .map(([k, v]) => `${k} ${v}`)
    .join("; ");
}

const BASE = {
  "default-src": "'self'",
  "style-src": "'self' 'unsafe-inline'",
  "font-src": "'self'",
  "img-src": "'self' data: blob:",
  "connect-src": "'self'",
  "worker-src": "'self'",
  "manifest-src": "'self'",
  "object-src": "'none'",
  "base-uri": "'none'",
  "form-action": "'self'",
  "frame-ancestors": "'none'",
};

export function appCsp(nonce: string, dev = false): string {
  return join({ ...BASE, "script-src": `'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}` });
}

/** sha256 sources for every inline <script> in a document (attributes-free scripts only, which is all the game has). */
export function inlineScriptHashes(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    out.push(`'sha256-${createHash("sha256").update(m[1] ?? "", "utf8").digest("base64")}'`);
  }
  return out;
}

export function gameCsp(html: string): string {
  /* the game is shown inside the app's World tab, so only this same site may frame it */
  return join({ ...BASE, "script-src": inlineScriptHashes(html).join(" ") || "'none'", "frame-ancestors": "'self'" });
}
