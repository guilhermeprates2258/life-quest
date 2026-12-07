import type { MetadataRoute } from "next";

/* Installable app (PWA): free on iPhone ("Adicionar à Tela de Início") and Android ("Instalar app"), upright only. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Life Quest",
    short_name: "Life Quest",
    description: "Seu herói só avança quando a sua vida real avança.",
    lang: "pt-BR",
    start_url: "/hoje",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#070a16",
    theme_color: "#070a16",
    categories: ["lifestyle", "productivity", "health"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
