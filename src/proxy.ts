/* Adds a fresh CSP nonce to every page request. Next.js reads the nonce from the request's CSP header and puts it on
   its own scripts; the root layout reads headers(), so every page renders per request and gets one. */
import { NextResponse, type NextRequest } from "next/server";
import { appCsp } from "@/security/csp";

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = appCsp(nonce, process.env.NODE_ENV === "development");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      /* the game, the art and the export set their own headers */
      source: "/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons/|fontes/|jogo|arte/|conta/exportar).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
