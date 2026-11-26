import type { NextConfig } from "next";

/* Security headers apply to every route. The game bundle and its licensed art are served only to signed-in users
   (see src/app/game), never from /public. */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const config: NextConfig = {
  poweredByHeader: false,
  /* files read at runtime by route handlers must ship with the serverless functions */
  outputFileTracingIncludes: { "/jogo": ["./game-dist/**"], "/arte/heroi/[id]": ["./private-assets/heroes/**"] },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default config;
