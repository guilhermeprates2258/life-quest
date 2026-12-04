import type { NextConfig } from "next";

/* Security headers apply to every route (the Content-Security-Policy is per request, in src/proxy.ts). The game
   bundle and its licensed art are served only to signed-in users (src/app/jogo, src/app/arte), never from /public. */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  /* browsers ignore HSTS over plain http, so local testing is unaffected */
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

const config: NextConfig = {
  poweredByHeader: false,
  /* files read at runtime by route handlers must ship with the serverless functions */
  outputFileTracingIncludes: { "/jogo": ["./game-dist/**"], "/arte/heroi/[id]": ["./private-assets/heroes/**"] },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      /* no other site may frame the app; only the game is framed, and only by the app's own World tab */
      { source: "/((?!jogo).*)", headers: [{ key: "X-Frame-Options", value: "DENY" }] },
      { source: "/jogo", headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }] },
    ];
  },
};

export default config;
