/* Hero preview colours, mirroring the game's own recolouring (prototype/src/hero2d.js, advPixels / heroPixels).
   The preview PNGs were rendered with the default choice (hair colour 3, skin 1, eyes 2, signature #3f8b85). Every
   colour slot is derived from the choice with the game's formulas, so mapping "default slot → chosen slot" pixel by
   pixel shows what the game will draw. Pure functions; the canvas work lives in the component. */
import { EYE_COLORS, HAIR_COLORS, SKIN, type HeroModel } from "./hero";

const hex2rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const rgb2hex = (a: number[]) => "#" + a.map((v) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, "0")).join("");
export const mixHex = (a: string, b: string, t: number) => {
  const A = hex2rgb(a), B = hex2rgb(b);
  return rgb2hex(A.map((v, i) => v + (B[i]! - v) * t));
};

export interface ColorChoice {
  skin: number;
  hairColor: number;
  eyes: number;
  sig: string;
}
export const PREVIEW_DEFAULT: ColorChoice = { skin: 1, hairColor: 3, eyes: 2, sig: "#3f8b85" };

/* the Warrior's original colours (hero2d.js, WO) */
const WO = { H: "#7d311a", h: "#4d0f0a", S: "#fcdca0", o: "#ec8d2f", C: "#560b28", c: "#320632" };

/** The colour of every slot the game recolours, in a fixed order, for one choice. */
export function slots(model: HeroModel, c: ColorChoice): string[] {
  const hair = HAIR_COLORS[c.hairColor] ?? HAIR_COLORS[3];
  const skin = SKIN[c.skin] ?? SKIN[1];
  const eye = EYE_COLORS[c.eyes] ?? EYE_COLORS[2];
  if (model === "m") {
    const t = c.sig;
    return [
      hair, mixHex(hair, "#120a1e", 0.42), mixHex(hair, "#ffe6b8", 0.3),
      skin, mixHex(skin, "#8a3418", 0.38),
      mixHex(t, "#fff0dc", 0.12), mixHex(t, "#120a1e", 0.28), mixHex(t, "#120a1e", 0.55), mixHex(t, "#120a1e", 0.4),
      eye,
    ];
  }
  const skinDark = mixHex(skin, "#8a3418", 0.42);
  return [
    hair, hair === WO.H ? WO.h : mixHex(hair, "#120022", 0.5), mixHex(hair, "#ffe6b8", 0.3),
    skin, skin === WO.S ? WO.o : skinDark, mixHex(skin, skinDark, 0.4), mixHex(skin, "#fff6e6", 0.45),
    eye,
    c.sig === WO.C ? WO.C : mixHex(c.sig, "#1c1030", 0.22), c.sig === WO.C ? WO.c : mixHex(c.sig, "#120022", 0.6),
  ];
}

/** Packed RGB (0xRRGGBB) of the preview's default colours → the chosen colours. Slots that do not change are left out. */
export function recolorMap(model: HeroModel, c: ColorChoice): Map<number, number> {
  const from = slots(model, PREVIEW_DEFAULT), to = slots(model, c), m = new Map<number, number>();
  from.forEach((f, i) => {
    if (f !== to[i] && !m.has(parseInt(f.slice(1), 16))) m.set(parseInt(f.slice(1), 16), parseInt(to[i]!.slice(1), 16));
  });
  return m;
}

/** The Adventurer's beard, as the game draws it (hero2d.js, advStyle), on a 1× front-facing frame given as a grid of
    packed RGB (0 = transparent). Hair and skin are read in the preview's default colours, before recolouring. */
export function drawBeard(px: number[][], beard: "goatee" | "full" | null) {
  if (!beard) return;
  const [hairL, hairD] = slots("m", PREVIEW_DEFAULT).map((h) => parseInt(h.slice(1), 16)) as [number, number];
  const skins = slots("m", PREVIEW_DEFAULT).slice(3, 5).map((h) => parseInt(h.slice(1), 16));
  const H = px.length, W = px[0]?.length ?? 0;
  const get = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : px[y]![x]!);
  const isH = (v: number) => v === hairL || v === hairD, isS = (v: number) => skins.includes(v);
  let top = -1;
  for (let y = 0; y < H && top < 0; y++) for (let x = 0; x < W; x++) if (isH(get(x, y))) { top = y; break; }
  if (top < 0) return;
  const hair: [number, number][] = [];
  for (let y = top; y <= top + 12; y++) for (let x = 0; x < W; x++) if (isH(get(x, y))) hair.push([x, y]);
  hair.sort((p, q) => p[0] - q[0]);
  const med = hair[hair.length >> 1]![0];
  const near = hair.filter((p) => Math.abs(p[0] - med) <= 10);
  const hx0 = Math.min(...near.map((p) => p[0])), hx1 = Math.max(...near.map((p) => p[0]));
  let fy = -1, fx0 = 99, fx1 = -1;
  for (let y = top + 5; y <= top + 14; y++) for (let x = hx0; x <= hx1; x++) if (isS(get(x, y))) fy = y;
  if (fy < 0) return;
  for (let x = hx0; x <= hx1; x++) if (isS(get(x, fy)) || isS(get(x, fy - 1))) { fx0 = Math.min(fx0, x); fx1 = Math.max(fx1, x); }
  const set = (x: number, y: number, v: number) => { if (x >= 0 && y >= 0 && x < W && y < H) px[y]![x] = v; };
  for (let x = fx0; x <= fx1; x++) {
    const mid = Math.abs(x - (fx0 + fx1) / 2) <= 1.5;
    if (beard === "goatee" && !mid) continue;
    if (isS(get(x, fy))) set(x, fy, hairD);
    if (isS(get(x, fy - 1)) && (!mid || beard === "goatee")) set(x, fy - 1, mid ? hairD : hairL);
    if (beard === "full" && !mid && isS(get(x, fy - 2)) && (x === fx0 || x === fx1)) set(x, fy - 2, hairL);
  }
}
