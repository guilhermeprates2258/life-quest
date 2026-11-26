import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;600;700&family=Silkscreen&family=Inter:wght@400;500;600&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
