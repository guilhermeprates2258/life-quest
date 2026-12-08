"use client";
/* The hero's frame at the top of Hoje (owner's reference, 2026-12-07): a round portrait with the name under it and two
   bars beside it, XP toward the next level and life (what was due in the last 7 days against what was done). */
import Link from "next/link";
import { HeroPreview } from "./HeroPreview";
import type { HeroModel } from "@/domain/hero";
import type { ColorChoice } from "@/domain/hero-colors";

export type FrameHero = { model: HeroModel; hair: string; beard: string | null; colors: ColorChoice; name: string } | null;

export function HeroFrame({ hero, level, into, span, xp, life, lifeLabel }: { hero: FrameHero; level: number; into: number; span: number; xp: number; life: number; lifeLabel: string }) {
  const xpPct = Math.max(0, Math.min(100, (into / Math.max(1, span)) * 100));
  return (
    <Link href="/eu" className="hframe" aria-label={`${hero?.name ?? "Seu herói"}: nível ${level}, ${xp} XP, vida ${life} de 100. Abrir o perfil.`}>
      <span className="hframe-pic">
        <span className="hframe-ring" aria-hidden="true">
          {hero ? <HeroPreview model={hero.model} hair={hero.hair} beard={hero.beard} colors={hero.colors} label="" className="hframe-hero" /> : null}
        </span>
        <span className="hframe-name">{hero?.name ?? "Herói"}</span>
      </span>
      <span className="hframe-bars" aria-hidden="true">
        <span className="hframe-lvl">Nível <b>{level}</b></span>
        <span className="hbar" data-k="xp">
          <span className="hbar-k">XP</span>
          <span className="hbar-track"><i style={{ width: `${xpPct}%` }} /></span>
          <span className="hbar-v">{into}/{span}</span>
        </span>
        <span className="hbar" data-k="vida">
          <span className="hbar-k">VIDA</span>
          <span className="hbar-track"><i style={{ width: `${life}%` }} /></span>
          <span className="hbar-v">{life}</span>
        </span>
        <span className="hframe-state">{lifeLabel}</span>
      </span>
    </Link>
  );
}
