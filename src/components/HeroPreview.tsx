"use client";
/* The hero as the game will draw it: the gated preview PNG (2× pixels), with the beard and the colours applied in a
   canvas using the game's own formulas (src/domain/hero-colors.ts). */
import { useEffect, useRef } from "react";
import { drawBeard, recolorMap, type ColorChoice } from "@/domain/hero-colors";
import type { HeroModel } from "@/domain/hero";

export function HeroPreview({ model, hair, beard, colors, label, className }: { model: HeroModel; hair: string; beard?: string | null; colors: ColorChoice; label: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = `${model}|${hair}|${beard ?? ""}|${colors.skin}|${colors.hairColor}|${colors.eyes}|${colors.sig}`;
  useEffect(() => {
    let live = true;
    const img = new Image();
    img.onload = () => {
      const cv = ref.current;
      if (!live || !cv) return;
      const W = Math.floor(img.width / 2), H = Math.floor(img.height / 2);
      const tmp = document.createElement("canvas");
      tmp.width = img.width; tmp.height = img.height;
      const tc = tmp.getContext("2d", { willReadFrequently: true })!;
      tc.drawImage(img, 0, 0);
      const src = tc.getImageData(0, 0, img.width, img.height).data;
      const alpha: number[][] = [], px: number[][] = [];
      for (let y = 0; y < H; y++) {
        px.push([]); alpha.push([]);
        for (let x = 0; x < W; x++) {
          const i = ((y * 2) * img.width + x * 2) * 4;
          alpha[y]!.push(src[i + 3]!);
          px[y]!.push(src[i + 3]! ? (src[i]! << 16) | (src[i + 1]! << 8) | src[i + 2]! : 0);
        }
      }
      if (model === "m" && (beard === "goatee" || beard === "full")) drawBeard(px, beard);
      const map = recolorMap(model, colors);
      cv.width = W; cv.height = H;
      const ctx = cv.getContext("2d")!;
      const out = ctx.createImageData(W, H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const v0 = px[y]![x]!, o = (y * W + x) * 4;
        const a = alpha[y]![x]! || (v0 ? 255 : 0);
        if (!a) continue;
        const v = map.get(v0) ?? v0;
        out.data[o] = (v >> 16) & 255; out.data[o + 1] = (v >> 8) & 255; out.data[o + 2] = v & 255; out.data[o + 3] = a;
      }
      ctx.putImageData(out, 0, 0);
    };
    img.src = `/arte/heroi/${model}-${hair}`;
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  /* without a label the portrait is decorative (its container already names it) */
  return label ? <canvas ref={ref} className={className} role="img" aria-label={label} style={{ imageRendering: "pixelated" }} /> : <canvas ref={ref} className={className} aria-hidden="true" style={{ imageRendering: "pixelated" }} />;
}
