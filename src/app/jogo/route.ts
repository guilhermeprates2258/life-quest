/* The game prototype, served only to signed-in people (its art is licensed). The hero chosen in onboarding is handed
   to the game before its scripts run, so the game's own opening is skipped. */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { currentUser } from "@/auth/session";
import { db } from "@/db/client";
import { onboardingSnapshot, safetyPaused } from "@/db/repo";
import { nextStep } from "@/domain/onboarding";
import { gameCsp } from "@/security/csp";
import { gameLife, planSnapshot } from "@/db/plan-repo";
import { levelFor } from "@/domain/progression";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = await currentUser();
  if (!u) return Response.redirect(new URL("/entrar", req.url), 303);
  const s = await onboardingSnapshot(db(), u.userId);
  /* the game opens after the onboarding (it needs the hero) and stays paused while the clinical route is open */
  if (await safetyPaused(db(), u.userId)) return Response.redirect(new URL("/ajuda?pausa=1", req.url), 303);
  if (!s.heroRow || nextStep({ ...s, scores: s.wheelComplete ? s.scores : null }) !== "concluido") return Response.redirect(new URL("/jornada", req.url), 303);
  /* the game is always seen inside the app (upright, with navigation); a direct visit goes to the app's own screen */
  if (new URL(req.url).searchParams.get("app") !== "1") return Response.redirect(new URL("/heroi", req.url), 303);
  let html: string;
  try {
    html = await readFile(path.join(process.cwd(), "game-dist", "refugio-life-quest.html"), "utf8");
  } catch {
    return new Response("O jogo ainda não foi montado (npm run build:game).", { status: 503 });
  }
  const h = s.heroRow;
  const profile = {
    done: true,
    name: s.displayName ?? "",
    age: s.birthYear ? new Date().getUTCFullYear() - s.birthYear : 25,
    spec: { name: h.name, model: h.model, skin: h.skin, hair: h.hair, hairColor: h.hairColor, eyes: h.eyes, sig: h.sig, beard: h.beard ?? undefined },
    ratings: [],
    answers: [],
  };
  /* swap the prototype's Google Fonts links for the same fonts served by this site */
  const face = (family: string, file: string, weight: number) => `@font-face{font-family:"${family}";font-style:normal;font-display:swap;font-weight:${weight};src:url(/fontes/${file}) format("woff2")}`;
  const fonts = `<style>${[
    face("Silkscreen", "silkscreen-latin-400-normal.woff2", 400), face("Silkscreen", "silkscreen-latin-700-normal.woff2", 700),
    face("Pixelify Sans", "pixelify-sans-latin-400-normal.woff2", 400), face("Pixelify Sans", "pixelify-sans-latin-600-normal.woff2", 600), face("Pixelify Sans", "pixelify-sans-latin-700-normal.woff2", 700),
    face("Inter", "inter-latin-400-normal.woff2", 400), face("Inter", "inter-latin-500-normal.woff2", 500), face("Inter", "inter-latin-600-normal.woff2", 600),
  ].join("")}</style>`;
  const page = html.replace(/<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>\s*/g, "");
  const life = await gameLife(db(), u.userId, (await planSnapshot(db(), u.userId)).timezone);
  const lifeJson = JSON.stringify({ ...life, level: levelFor(life.xp) }).replace(/</g, "\\u003c");
  const boot = `<script>window.LQ_LIFE=${lifeJson};try{localStorage.setItem('lq.onboarding.v2',${JSON.stringify(JSON.stringify(profile)).replace(/</g, "\\u003c")})}catch(e){}</script>`;
  /* the prototype page is a body fragment (it was authored for the artifact viewer); give it a full document */
  const doc = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>body{margin:0}[hidden]{display:none!important}</style>${fonts}${boot}</head><body${new URL(req.url).searchParams.get("app") === "1" ? ' class="in-app"' : ""}>${page}</body></html>`;
  return new Response(doc, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store", "content-security-policy": gameCsp(doc) } });
}
