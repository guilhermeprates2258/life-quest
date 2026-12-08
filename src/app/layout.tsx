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
import { RegisterSW } from "@/components/RegisterSW";
import { InstallBanner } from "@/components/InstallHint";
import { WritingAid } from "@/components/WritingAid";

export const metadata: Metadata = {
  title: "Life Quest",
  description: "Seu herói só avança quando a sua vida real avança.",
  applicationName: "Life Quest",
  appleWebApp: { capable: true, title: "Life Quest", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/favicon-64.png", apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#070a16", viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  /* reading the request makes every page render per request, so each one gets the nonce set in src/proxy.ts */
  await headers();
  return (
    <html lang="pt-BR">
      <body>
        {children}
        <div className="rotate" aria-hidden="true">Gire o celular: o Life Quest é usado em pé.</div>
        <InstallBanner />
        <RegisterSW />
        <WritingAid />
      </body>
    </html>
  );
}
