import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
/* fonts are served from this site (no request to Google: better privacy and a strict CSP); latin covers Portuguese */
import "@fontsource/pixelify-sans/latin-400.css";
import "@fontsource/pixelify-sans/latin-600.css";
import "@fontsource/pixelify-sans/latin-700.css";
import "@fontsource/silkscreen/latin-400.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Life Quest",
  description: "Seu herói só avança quando a sua vida real avança.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#070a16" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  /* reading the request makes every page render per request, so each one gets the nonce set in src/proxy.ts */
  await headers();
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
