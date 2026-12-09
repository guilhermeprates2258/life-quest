'use strict';
/* =====================================================================
   WORLD — the zombie scenario as a small city, rendered once into a
   static buffer (with sun shadows). Tall buildings are kept in their
   own layers so they can turn see-through when the hero walks behind.

   Layout (1 unit = 1 tile; x runs right-down, y left-down on screen):
     street A (east–west)  road y 7–9, from the base (x −6) to the refuge
     street B (north–south) road x 13–15; crossroads at x 13–15, y 7–9
     market   west of B, north (screen right)   · front faces +x
     hospital west of B, south (screen left)    · front faces +x
     base     west end of A (straight ahead)    · the Zona Segura
     refuge   east end of A, a little outside the city
   ===================================================================== */
/* a pitched roof as one convex prism; ridge along the longer side unless told otherwise */
function gableRoof(x0, y0, x1, y1, z, H, m, over = 0.18, alongX) {
  if (alongX === undefined) alongX = (x1 - x0) >= (y1 - y0);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, L = (alongX ? x1 - x0 : y1 - y0) / 2 + over, Wd = (alongX ? y1 - y0 : x1 - x0) / 2 + over;
  const lp = alongX ? [[0, H, Wd, H * Wd], [0, -H, Wd, H * Wd], [1, 0, 0, L], [-1, 0, 0, L], [0, 0, -1, 0]] : [[H, 0, Wd, H * Wd], [-H, 0, Wd, H * Wd], [0, 1, 0, L], [0, -1, 0, L], [0, 0, -1, 0]];
  const p = hullLocal([cx, cy, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], lp, m); p.bc = [cx, cy, z + H / 2]; p.br = Math.hypot(L, Wd, H / 2) * 1.04; return p;
}
const ROCK_MATS = new Set(), CLIFF_MATS = new Set(), GRASSTOP_MATS = new Set();
const HOUSE_ROWS = [-9.8, -5.4, -1.0, 3.4, 7.8, 12.2, 16.2, 24.2, 28.2];
const MAPS = { city: { x0: -34, x1: 36, y0: -19, y1: 36, zt: 10 }, forest: { x0: -62, x1: 60, y0: -40, y1: 47, zt: 9 }, smithy: { x0: -10, x1: 17, y0: -10, y1: 16, zt: 4 } };
const MAP = Object.assign({}, MAPS.city);
let SCENE = 'city';
const YARD = { x0: 24.5, x1: 34.5, y0: 3.0, y1: 12.0 };
const GATE = { x: 24.5, y0: 6.75, y1: 8.95 };
const FIRE = [28.7, 9.3];
let ENV_OBJ = 1;

/* ground palettes [light, base, shade] */
const GP = {
  grass: ['#6f8a52', '#5c7446', '#4a5e3a'], grassOut: ['#5a6e46', '#4f633f', '#445737'], dirt: ['#8f7656', '#7a6448', '#64513a'],
  walk: ['#9a978f', '#8a8780', '#75736d'], joint: ['#6b6964', '#6b6964', '#6b6964'], road: ['#4a4e57', '#3d4149', '#33363d'],
  paint: ['#d9c46a', '#cbb55a', '#b39c47'], white: ['#d9d6cc', '#c9c6bc', '#b3b0a6'], curb: ['#a7a49b', '#a7a49b', '#8e8b84'], lot: ['#6c6b68', '#5f5e5b', '#52514f'],
  ash: ['#4a4441', '#3e3936', '#332f2d'], pad: ['#7d7f78', '#71736c', '#64665f'], padLine: ['#d2c25e', '#c6b552', '#a99a44'], tile: ['#b9b4a6', '#aaa596', '#968f80'], water: ['#4a8db5', '#3f7fa6', '#346d91'], waterD: ['#2f6487', '#2a5a7a', '#244f6c'], foam: ['#d6eef5', '#bfe2ec', '#a8d3df'], sand: ['#e3d3a3', '#d6c592', '#c4b27e'], court: ['#3f7d6a', '#38705f', '#316354'], courtB: ['#b5584a', '#a84f42', '#97463a'], track: ['#b8734e', '#ab6845', '#9a5d3d'], floor: ['#2f4a2c', '#2a4228', '#253a23'], gravel: ['#c9bea4', '#bdb298', '#ab9f86'], rock: ['#8a8378', '#7a7369', '#655f57'],
};
Object.assign(GP, {
  wDeep: ['#25506e', '#224a66', '#1f435d'], wMid: ['#2f6a8a', '#2c6383', '#295c7a'], wShal: ['#3f8ea3', '#3b879c', '#378094'], wRim: ['#62b2b4', '#5aa9ac', '#52a0a3'],
  wGlint: ['#9fd8d8', '#8ccccd', '#7bbfc1'], foamW: ['#eef7f4', '#dcefec', '#c9e4e1'], sandD: ['#e6d6a8', '#dccb9a', '#cfbd8b'], sandW: ['#bfae84', '#b2a178', '#a3936c'],
  shell: ['#f4ece0', '#ead9c9', '#c98f7a'], bank: ['#6b5c40', '#5f523a', '#534733'], reedG: ['#55683a', '#4c5e34', '#43532e'],
});
const GPK = {}; for (const k in GP) GPK[k] = GP[k].map(packHex);
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/* a pond with a natural outline: the ellipse radius wobbles with the angle, so the shore has bays and points */
function pondD(x, y, cx, cy, rx, ry, seed) {
  const dx = (x - cx) / rx, dy = (y - cy) / ry, a = Math.atan2(dy, dx);
  const w = 1 + 0.17 * Math.sin(3 * a + seed) + 0.1 * Math.sin(5 * a + seed * 2.3) + 0.05 * Math.sin(9 * a + seed * 0.7);
  return Math.hypot(dx, dy) / w;
}
/* water colour by distance from the shore: light rim, shallows, mid and deep bands blended with an ordered dither, a few glints */
function waterPix(e, x, y, tone) {
  const b = BAYER4[((Math.floor(y * 8) & 3) << 2) | (Math.floor(x * 8) & 3)] / 16;
  if (h2(Math.floor(x * 5), Math.floor(y * 11), 77) < 0.018 && e > 0.12) return GPK.wGlint[1];
  if (e < 0.05) return GPK.wRim[tone];
  if (e < 0.16 + b * 0.1) return GPK.wShal[tone];
  if (e < 0.42 + b * 0.16) return GPK.wMid[tone];
  return GPK.wDeep[tone];
}
function pondPix(x, y, cx, cy, rx, ry, seed, tone) {
  const d = pondD(x, y, cx, cy, rx, ry, seed);
  if (d < 1) return waterPix(Math.min(1, (1 - d) * 1.6), x, y, tone);
  if (d < 1.045) return GPK.bank[tone];
  if (d < 1.11 && h2(Math.floor(x * 9), Math.floor(y * 9), 78) < 0.55) return GPK.reedG[tone];
  return 0;
}
/* the sea: a wavy shoreline, wet and dry sand, foam lines, then shallows fading into deep water with wave crests */
function seaPix(x, y, shore, tone, cx, cy) {
  const sh = shore + 0.24 * Math.sin(x * 0.55) + 0.13 * Math.sin(x * 1.7 + 1.3) + 0.05 * Math.sin(x * 4.1);
  const w = y - sh;
  if (w < -1.35) return 0;
  if (w < 0) {
    if (w > -0.08) return GPK.foamW[1];
    if (w > -0.42 + 0.06 * Math.sin(x * 3.1)) return (h2(cx, cy, 31) < 0.08 ? GPK.sandW[2] : GPK.sandW[tone]);
    const r = h2(cx, cy, 32);
    if (r < 0.012) return GPK.shell[(h2(cx, cy, 33) * 3) | 0];
    return GPK.sandD[r < 0.15 ? 2 : r > 0.9 ? 0 : 1];
  }
  if (w < 0.07) return GPK.foamW[0];
  const fb = Math.abs(w - 0.32 - 0.05 * Math.sin(x * 2.2)); if (fb < 0.04 && h2(Math.floor(x * 6), 3, 34) < 0.7) return GPK.foamW[2];
  const fc = Math.abs(w - 0.68 - 0.07 * Math.sin(x * 1.3 + 2)); if (fc < 0.03 && h2(Math.floor(x * 4), 5, 35) < 0.45) return GPK.foamW[2];
  /* wave crests: short dashes running along the shore */
  if (w > 0.9 && h2(Math.floor(x * 1.6), Math.floor(w * 5), 36) < 0.13 && ((x * 1.6) % 1 + 1) % 1 < 0.55 && ((w * 5) % 1) < 0.22) return GPK.wGlint[2];
  return waterPix(Math.min(1, w / 3.2), x, y, tone);
}
const SHADOW_TINT = hex2rgb('#1d1a33');
function shadowPack(c, k = 0.42) {
  const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255;
  return packRGB(Math.round(r + (SHADOW_TINT[0] - r) * k), Math.round(g + (SHADOW_TINT[1] - g) * k), Math.round(b + (SHADOW_TINT[2] - b) * k));
}
function h2(x, y, s = 0) { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = h ^ (h >>> 16); return (h >>> 0) / 4294967296; }
function distSeg2(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, wx = px - ax, wy = py - ay; const L = vx * vx + vy * vy; const t = clamp(L ? (wx * vx + wy * vy) / L : 0, 0, 1); const dx = px - ax - vx * t, dy = py - ay - vy * t; return Math.sqrt(dx * dx + dy * dy); }
/* dirt paths inside the yard */
const PATHS = [[[31.5, 7.3], [29.6, 8.0], [28.2, 8.6]], [[29.6, 8.0], [27.0, 7.8], [24.4, 7.85]], [[27.0, 7.8], [27.6, 5.4]], [[27.0, 7.8], [26.2, 4.5]], [[29.6, 8.0], [31.8, 9.8]], [[24.4, 7.85], [22.0, 8.0]]];
function onPath(x, y) {
  let d = 9;
  for (const P of PATHS) for (let i = 0; i < P.length - 1; i++) d = Math.min(d, distSeg2(x, y, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]));
  return d;
}
const inR = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

/* ground color at a world point (no shadow) */
/* side streets: one lane each way with a dashed centre line, sidewalks with curbs */
const STREETS = [
  { x0: 5.4, y0: 19.9, x1: 8.2, y1: 31.1, along: 'y' },     /* Rua da Escola, east of the school */
  { x0: 8.2, y0: 20.1, x1: 12.05, y1: 22.6, along: 'x' },   /* link to street B behind the hospital */
  { x0: -24.1, y0: 31.1, x1: 34.4, y1: 32.6, along: 'x' },  /* beach avenue */
];
function streetPix(x, y, tone, n2) {
  for (const S of STREETS) {
    if (!inR(x, y, S.x0, S.y0, S.x1, S.y1)) continue;
    const ax = S.along === 'x', a = ax ? y - S.y0 : x - S.x0, W = ax ? S.y1 - S.y0 : S.x1 - S.x0, t = ax ? x : y;
    const walk = W > 2.0 ? 0.36 : 0.26;
    if (a < walk || a > W - walk) { if (Math.abs(a - walk) < 0.05 || Math.abs(a - (W - walk)) < 0.05) return GPK.curb[1]; if (((t % 1) + 1) % 1 < 0.045) return GPK.joint[1]; return GPK.walk[tone]; }
    if (Math.abs(a - W / 2) < 0.035 && ((t % 1.2) + 1.2) % 1.2 < 0.6) return GPK.paint[1];
    if (h2(Math.floor(x * 2), Math.floor(y * 2), 9) < 0.04 && n2 > 0.6) return GPK.road[2];
    return GPK.road[n2 < 0.25 && tone === 1 ? 2 : tone];
  }
  return 0;
}
function groundAt(x, y) {
  if (SCENE === 'forest') return forestGround(x, y);
  if (SCENE === 'smithy') return smithyGround(x, y);
  const cx = Math.floor(x * 8), cy = Math.floor(y * 8);
  const n = h2(cx, cy, 7), n2 = h2(Math.floor(x * 3), Math.floor(y * 3), 3);
  const tone = n < 0.12 ? 0 : n > 0.86 ? 2 : 1;
  /* ---- the edges of the world: sea to the south, a lake in the western woods, forest floor all around */
  if (y > 32.5) { const c = seaPix(x, y, 34.0, tone, cx, cy); if (c) return c; }
  /* the beach avenue and the side streets round the school */
  { const c = streetPix(x, y, tone, n2); if (c) return c; }
  { const c = pondPix(x, y, -32.4, 8, 1.9, 5.2, 1.1, tone); if (c) return c; }
  if (x < -30.6 || x > 34.4) return GPK.floor[n2 > 0.66 ? 2 : tone];
  /* ---- Vila Oeste: a residential street west of the base and the school */
  if (x < -14.2 && x > -30.6) {
    if (inR(x, y, -23.4, -11.5, -21.6, 32) || inR(x, y, -30.6, 20.0, -13, 21.8)) { if ((Math.abs(x + 22.5) < 0.04 && !inR(x, y, -30.6, 20, -13, 21.8) && ((y % 1.2) + 1.2) % 1.2 < 0.6) || (Math.abs(y - 20.9) < 0.04 && x < -23.4 && ((x % 1.2) + 1.2) % 1.2 < 0.6)) return GPK.white[1]; return GPK.road[tone]; }
    if (inR(x, y, -24.1, -11.5, -23.4, 32) || inR(x, y, -21.6, -11.5, -20.9, 32) || inR(x, y, -30.6, 19.3, -13, 20.0) || inR(x, y, -30.6, 21.8, -13, 22.5)) return GPK.walk[tone];
    for (const yy of HOUSE_ROWS) { if (inR(x, y, -20.9, yy + 0.9, -19.4, yy + 1.7) || inR(x, y, -25.6, yy + 0.9, -24.1, yy + 1.7)) return GPK.lot[tone]; }
    return GPK.grass[n2 > 0.6 ? 2 : tone === 2 ? 1 : tone];
  }
  /* mountain foothills in the north band (the range itself is 3D) */
  if (y < -12.4) {
    const r = h2(Math.floor(x * 1.3), Math.floor(y * 1.3), 12);
    const r2 = h2(Math.floor(x * 4), Math.floor(y * 4), 13);
    if (r < 0.18 && r2 < 0.7) return GPK.rock[tone];
    return GPK.grassOut[n2 > 0.6 ? 2 : tone];
  }
  /* ---- Escola Sakura: blocks, paved yard, two open courts, a field with a running track */
  if (inR(x, y, -13, 17.8, 5, 31)) {
    if (inR(x, y, -0.6, 18.4, 4.6, 22.8)) { const lx = x - -0.6, ly = y - 18.4; if (lx < 0.06 || lx > 5.14 || ly < 0.06 || ly > 4.34 || Math.abs(lx - 2.6) < 0.04 || Math.hypot(lx - 2.6, ly - 2.2) < 0.62 && Math.hypot(lx - 2.6, ly - 2.2) > 0.56) return GPK.white[1]; return GPK.court[tone === 2 ? 1 : tone]; }
    if (inR(x, y, -0.6, 23.6, 4.6, 28.0)) { const lx = x - -0.6, ly = y - 23.6; if (lx < 0.06 || lx > 5.14 || ly < 0.06 || ly > 4.34 || Math.abs(ly - 2.2) < 0.04 || (Math.abs(lx - 1.0) < 0.04 || Math.abs(lx - 4.2) < 0.04) && ly > 0.5 && ly < 3.9) return GPK.white[1]; return GPK.courtB[tone === 2 ? 1 : tone]; }
    { const ex = (x + 7.2) / 5.6, ey = (y - 28.8) / 1.9, r = Math.hypot(ex, ey); if (r < 1.12) { if (r > 0.86) return Math.abs(((r - 0.86) / 0.065) % 1) < 0.12 ? GPK.white[1] : GPK.track[tone]; return GPK.grass[n2 > 0.5 ? 1 : 0]; } }
    const fx = ((x * 1.5) % 1 + 1) % 1, fy = ((y * 1.5) % 1 + 1) % 1;
    if (fx < 0.05 || fy < 0.05) return GPK.joint[1];
    return GPK.walk[tone];
  }
  /* ---- Parque Municipal: lawn, gravel paths, a pond */
  if (inR(x, y, 16.2, 21.2, 33.8, 31.8)) {
    const pd = Math.hypot((x - 25) / 3.4, (y - 26.6) / 2.3);
    { const c = pondPix(x, y, 25, 26.6, 3.4, 2.3, 2.7, tone); if (c) return c; }
    if (Math.abs(pd - 1.45) < 0.09 || Math.abs(y - 24.2 + (x - 16.2) * 0.08) < 0.32 && x < 21.8 || Math.abs(x - 29.9) < 0.3 && y > 27.7 || Math.abs(x - 25 + (y - 21.2) * 0.1) < 0.28 && y < 24.4) return GPK.gravel[tone];
    if (inR(x, y, 30.6, 22.2, 33.2, 25.0)) return GPK.sand[tone];
    return GPK.grass[n2 > 0.55 ? 2 : tone === 2 ? 1 : tone];
  }
  /* two lanes each way: double yellow in the middle, dashed white between lanes */
  const roadA = inR(x, y, -6, 6.55, 22.5, 9.45), roadB = inR(x, y, 12.55, -12.2, 15.45, 31.1);
  if (roadA || roadB) {
    /* crosswalks */
    if ((inR(x, y, 15.75, 6.55, 16.55, 9.45) || inR(x, y, 11.45, 6.55, 12.25, 9.45)) && Math.floor((y - 6.55) / 0.25) % 2 === 0) return GPK.white[tone === 2 ? 2 : 1];
    if ((inR(x, y, 12.55, 4.75, 15.45, 5.55) || inR(x, y, 12.55, 10.45, 15.45, 11.25)) && Math.floor((x - 12.55) / 0.25) % 2 === 0) return GPK.white[tone === 2 ? 2 : 1];
    const inX = inR(x, y, 12.55, 6.55, 15.45, 9.45);
    if (!inX) {
      const ca = Math.abs(y - 8), cb = Math.abs(x - 14);
      if (roadA && !roadB && ca > 0.035 && ca < 0.095) return GPK.paint[1];
      if (roadB && !roadA && cb > 0.035 && cb < 0.095) return GPK.paint[1];
      if (roadA && !roadB && Math.abs(ca - 0.73) < 0.04 && ((x % 1.4) + 1.4) % 1.4 < 0.7) return GPK.white[1];
      if (roadB && !roadA && Math.abs(cb - 0.73) < 0.04 && ((y % 1.4) + 1.4) % 1.4 < 0.7) return GPK.white[1];
    }
    const cr = Math.abs(Math.sin(x * 2.3 + Math.sin(y * 3.1) * 1.7) * 0.5 + Math.sin(x * 0.7 + y * 5.0) * 0.5);
    if (cr < 0.025 && h2(Math.floor(x * 2), Math.floor(y * 2), 9) < 0.5) return GPK.road[2];
    if (Math.hypot(x - 9.4, y - 8.5) < 0.24 || Math.hypot(x - 14.5, y - 3.2) < 0.24) return GPK.lot[2];
    return GPK.road[n2 < 0.25 && tone === 1 ? 2 : tone];
  }
  /* sidewalks (with curbs) */
  const walkA = inR(x, y, -5.2, 5.85, 22, 10.3), walkB = inR(x, y, 12.05, -12.4, 16.0, 31.1);
  if (walkA || walkB) {
    if ((walkA && (Math.abs(y - 6.55) < 0.06 || Math.abs(y - 9.45) < 0.06)) || (walkB && (Math.abs(x - 12.55) < 0.06 || Math.abs(x - 15.45) < 0.06))) return GPK.curb[1];
    const fx = ((x % 1) + 1) % 1, fy = ((y % 1) + 1) % 1;
    if ((walkA && fx < 0.045) || (walkB && fy < 0.045)) return GPK.joint[1];
    if (h2(Math.floor(x), Math.floor(y), 4) < 0.15 && h2(cx, cy, 2) < 0.3) return GPK.grassOut[1];
    return GPK.walk[tone];
  }
  /* market parking lot */
  if (inR(x, y, 6.6, -1.2, 12.2, 2.6)) {
    if (((x - 6.6) % 0.85) < 0.05 && y > -0.6 && y < 0.6) return GPK.white[1];
    if (((x - 6.6) % 0.85) < 0.05 && y > 1.2) return GPK.white[1];
    return GPK.road[tone === 0 ? 1 : tone];
  }
  /* gas station forecourt */
  if (inR(x, y, 15.8, 9.8, 22.2, 15.8)) { const fx = ((x * 1.25) % 1 + 1) % 1, fy = ((y * 1.25) % 1 + 1) % 1; if (fx < 0.05 || fy < 0.05) return GPK.pad[2]; return GPK.pad[tone]; }
  /* hospital forecourt / ambulance bay */
  if (inR(x, y, 12.0, 11.0, 12.2, 20) || inR(x, y, 11.6, 13.4, 12.2, 16.6)) return GPK.tile[tone];
  /* military base pad and helipad */
  if (inR(x, y, -14, -1, -5.2, 17)) {
    const hd = Math.hypot(x + 9.6, y - 7.0);
    if (hd < 1.55 && hd > 1.42) return GPK.padLine[1];
    if (hd < 1.0) { const lx = x + 9.6, ly = y - 7.0; if ((Math.abs(lx - 0.35) < 0.09 || Math.abs(lx + 0.35) < 0.09) && Math.abs(ly) < 0.55 || (Math.abs(ly) < 0.08 && Math.abs(lx) < 0.35)) return GPK.white[1]; }
    const fx = ((x % 2) + 2) % 2, fy = ((y % 2) + 2) % 2;
    if (fx < 0.05 || fy < 0.05) return GPK.pad[2];
    return GPK.pad[tone];
  }
  /* yard */
  if (inR(x, y, YARD.x0, YARD.y0, YARD.x1, YARD.y1)) {
    const fd = Math.hypot(x - FIRE[0], y - FIRE[1]);
    if (fd < 0.42) return GPK.ash[tone];
    if (fd < 0.62) return GPK.dirt[tone];
    const pd = onPath(x, y) + (n2 - 0.5) * 0.18;
    if (pd < 0.3) return GPK.dirt[tone];
    if (pd < 0.38 && tone !== 1) return GPK.dirt[1];
    const blade = h2(cx, Math.floor(y * 16), 11);
    if (blade > 0.93) return GPK.grass[0];
    if (blade < 0.06) return GPK.grass[2];
    return GPK.grass[n2 > 0.72 ? 2 : 1];
  }
  /* dirt road from the end of street A to the refuge gate */
  if (onPath(x, y) < 0.55 && x > 21.5 && x < 24.6) return GPK.dirt[tone];
  /* city lots: cracked concrete with weeds */
  if (inR(x, y, -5.2, -13, 22, 25)) {
    const fx = ((x % 2) + 2) % 2, fy = ((y % 2) + 2) % 2;
    if (h2(Math.floor(x * 1.5), Math.floor(y * 1.5), 5) < 0.3) return GPK.grassOut[tone];
    if ((fx < 0.04 || fy < 0.04) && n > 0.2) return GPK.lot[2];
    return GPK.lot[tone];
  }
  return GPK.grassOut[n2 > 0.7 ? 2 : tone];
}

/* ---------------------------------------------------------------- scenery */
function buildEnv() {
  if (SCENE === 'forest') return buildForestEnv();
  if (SCENE === 'smithy') return buildSmithyEnv();
  const prims = [];
  const layers = []; /* objects that may turn see-through: {obj, name} */
  const mats = {
    siding: M('siding', '#8796a3'), sidingDk: M('sidingDk', '#6f7d8a'), found: M('found', '#6b6763'), roof: M('roof', '#7a3e35'), roofDk: M('roofDk', '#68342d'),
    trim: M('trim', '#d8d2c4'), door: M('door', '#5a3f2c'), glass: M('glass', '#2a3340'), plank: M('plank', '#a07a50'), plankDk: M('plankDk', '#86643f'),
    brick: M('brick', '#7d4a3a'), deck: M('deck', '#94714a'), fence: M('fence', '#8a6c4a'), post: M('post', '#6e5439'),
    metal: M('metal', '#7f8b91'), metalDk: M('metalDk', '#5d676d'), sand: M('sand', '#b39d72'), tire: M('tire', '#2e2c30'), doorBlue: M('doorBlue', '#46708a'),
    stone: M('stone', '#8a8580'), log: M('log', '#7a5634'), bark: M('bark', '#5a3f27'), soil: M('soil', '#5a4434'), leaf: M('leaf', '#4f7a3e'), leafDk: M('leafDk', '#3b5f32'),
    tomato: M('tomato', '#d0503d'), barrel: M('barrel', '#3f6f9a'), band: M('band', '#2f3640'), bench: M('bench', '#9a7246'),
    car: M('car', '#4d7c80'), carDk: M('carDk', '#3a5f63'), carRed: M('carRed', '#a5463b'), carYel: M('carYel', '#d1a43c'), carWhite: M('carWhite', '#d8d6cf'), rustM: M('rustM', '#8a5a3c'),
    pole: M('pole', '#5e646b'), lampOff: M('lampOff', '#c9c4b0'),
    trunk: M('trunk', '#5f4630'), canopy: M('canopy', '#3f6a3a'), canopyL: M('canopyL', '#517f45'), bag: M('bag', '#2f3238'), can: M('can', '#61707a'),
    hydrant: M('hydrant', '#c4443a'), cloth1: M('cloth1', '#c9b26a'), cloth2: M('cloth2', '#b85d4f'), cloth3: M('cloth3', '#e4dfd2'),
    pallet: M('pallet', '#b08a5c'), vise: M('vise', '#4c545c'),
    /* city */
    wallA: M('wallA', '#a39a8a'), wallB: M('wallB', '#8a6d5c'), wallC: M('wallC', '#7f8a92'), wallD: M('wallD', '#b5a27c'), wallE: M('wallE', '#6f7a6a'), wallF: M('wallF', '#9b8070'),
    roofTop: M('roofTop', '#5d5a57'), sill: M('sill', '#cfc8b8'), awnG: M('awnG', '#4f8a5a'), awnR: M('awnR', '#b44a3e'), awnB: M('awnB', '#4a6aa0'), awnW: M('awnW', '#e1dccd'),
    signR: M('signR', '#c94f3d'), signY: M('signY', '#d9b24a'), hosp: M('hosp', '#dcd8cc'), hospDk: M('hospDk', '#b9b4a6'), cross: M('cross', '#d0443a'), white: M('whiteM', '#ecebe5'),
    olive: M('olive', '#5d6440'), oliveDk: M('oliveDk', '#4a5033'), khaki: M('khaki', '#9a8f62'), camo: M('camo', '#6b6a45'), jersey: M('jersey', '#b8b4aa'), stripeW: M('stripeW', '#ecebe5'),
    chain: M('chain', '#7c838a'), heli: M('heli', '#4f5838'), heliDk: M('heliDk', '#3c432a'), fuel: M('fuel', '#c8463a'),
  };
  const winGlow = M('winGlow', '#2a3340');
  MATS[winGlow].night = packHex('#f2b24a');
  const winGlowB = M('winGlowB', '#2a3340');
  MATS[winGlowB].night = packHex('#e8d38a');
  const ledRoof = M('ledRoof', '#ff5a4a', { emit: true });
  const lampOn = M('lampOn', '#fff2c4', { emit: true });

  let obj = 0, layerOn = false;
  const O = (mode = 'mat', fade = null) => { obj = ENV_OBJ++; OBJ_LINE.set(obj, mode); layerOn = !!fade; if (fade) layers.push({ obj, name: fade }); return obj; };
  const put = p => { p.obj = obj; p.part = newPart(); p.layer = layerOn; if (p.br === undefined) bound(p); prims.push(p); return p; };
  const B = (x0, y0, z0, x1, y1, z1, m, o) => put(P_aabb(x0, y0, z0, x1, y1, z1, m, o));
  const RB_ = (c, h, R, m, o) => put(P_box(c, h, R, m, o));
  const HB = (c, axes, h, extra, m, o) => put(hullBox(c, axes, h, extra, m, o));
  const CAP = (a, b, r, m, o) => put(P_cap(a, b, r, m, o));
  const CYL = (a, b, r, m, o) => put(P_cyl(a, b, r, m, o));
  const CONE = (a, b, ra, rb, m, o) => put(P_cone(a, b, ra, rb, m, o));
  const SPH = (c, r, m, o) => put(P_sph(c, r, m, o));
  const ELL = (c, h, R, m, o) => put(P_ell(c, h, R, m, o));
  const s2 = Math.SQRT1_2;
  const NS = { noShadow: true };
  const AXZ = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

  /* ================================================================ city buildings */
  /* windows on the visible faces (+x and +y) */
  const windows = (x0, y0, x1, y1, z0, h, opt = {}) => {
    const floors = Math.max(1, Math.floor((h - z0 - 0.25) / 0.85));
    const gl = (k) => (h2(Math.round(x0 * 7 + k), Math.round(y0 * 5), 13) > (opt.lit ?? 0.82) ? winGlow : mats.glass);
    for (let f = 0; f < floors; f++) {
      const zb = z0 + 0.3 + f * 0.85;
      if (zb + 0.5 > h - 0.1) break;
      if (opt.faceX !== false) for (let y = y0 + 0.4; y < y1 - 0.5; y += 0.78) {
        if (opt.broken && h2(Math.round(y * 9), f, 3) < 0.2) continue;
        B(x1, y, zb, x1 + 0.025, y + 0.42, zb + 0.5, gl(f * 13 + Math.round(y * 3)), NS);
        B(x1, y - 0.03, zb - 0.05, x1 + 0.05, y + 0.45, zb, mats.sill, NS);
      }
      if (opt.faceY !== false) for (let x = x0 + 0.4; x < x1 - 0.5; x += 0.78) {
        if (opt.broken && h2(Math.round(x * 9), f, 4) < 0.2) continue;
        B(x, y1, zb, x + 0.42, y1 + 0.025, zb + 0.5, gl(f * 17 + Math.round(x * 3) + 50), NS);
        B(x - 0.03, y1, zb - 0.05, x + 0.45, y1 + 0.05, zb, mats.sill, NS);
      }
    }
  };
  const roofStuff = (x0, y0, x1, y1, h, seed) => {
    /* parapet and a couple of rooftop units */
    B(x0, y0, h, x1, y0 + 0.1, h + 0.14, mats.found); B(x0, y1 - 0.1, h, x1, y1, h + 0.14, mats.found);
    B(x0, y0, h, x0 + 0.1, y1, h + 0.14, mats.found); B(x1 - 0.1, y0, h, x1, y1, h + 0.14, mats.found);
    if (h2(seed, 1, 2) > 0.35) B(x0 + 0.5, y0 + 0.5, h, x0 + 1.0, y0 + 0.95, h + 0.32, mats.metal);
    if (h2(seed, 2, 2) > 0.5) { const cx = x1 - 0.8, cy = y0 + 0.8; CYL([cx, cy, h], [cx, cy, h + 0.6], 0.3, mats.metalDk); for (const [dx, dy] of [[-0.2, -0.2], [0.2, 0.2]]) CYL([cx + dx, cy + dy, h], [cx + dx, cy + dy, h + 0.15], 0.03, mats.pole); }
  };
  const building = (x0, y0, x1, y1, h, wall, opt = {}) => {
    O('mat', opt.fade === false ? null : (opt.name || 'prédio'));
    B(x0 - 0.04, y0 - 0.04, 0, x1 + 0.04, y1 + 0.04, 0.16, mats.found);
    if (opt.ruin) {
      B(x0, y0, 0.16, x1, y1, h * 0.7, wall);
      /* broken top: uneven chunks */
      let x = x0;
      while (x < x1 - 0.05) { const w = Math.min(x1 - x, 0.6 + h2(Math.round(x * 10), 1, 7) * 0.9); const hh = h * (0.72 + h2(Math.round(x * 10), 2, 7) * 0.32); B(x, y0, h * 0.7, x + w, y1, hh, wall); x += w; }
    } else {
      B(x0, y0, 0.16, x1, y1, h, wall);
      roofStuff(x0, y0, x1, y1, h, Math.round(x0 * 31 + y0 * 7));
    }
    /* floor band */
    if (h > 2) B(x0 - 0.015, y0 - 0.015, 1.02, x1 + 0.015, y1 + 0.015, 1.07, mats.sill, NS);
    windows(x0, y0, x1, y1, opt.shop ? 1.05 : 0.16, opt.ruin ? h * 0.7 : h, { broken: opt.ruin, faceX: opt.faceX, faceY: opt.faceY, lit: opt.lit });
    if (opt.shop) {
      const face = opt.shop; /* 'x' or 'y' */
      const awn = opt.awning || mats.awnG;
      if (face === 'x') {
        B(x1, y0 + 0.3, 0.16, x1 + 0.03, y1 - 0.3, 0.95, mats.glass, NS);
        for (let y = y0 + 0.3; y <= y1 - 0.29; y += 0.6) B(x1, y - 0.03, 0.16, x1 + 0.05, y + 0.03, 0.95, mats.metalDk, NS);
        const n = Math.floor((y1 - y0 - 0.2) / 0.4);
        for (let k = 0; k < n; k++) RB_([x1 + 0.28, y0 + 0.3 + k * 0.4, 1.0], [0.3, 0.2, 0.02], [[Math.cos(0.4), 0, -Math.sin(0.4)], [0, 1, 0], [Math.sin(0.4), 0, Math.cos(0.4)]], k % 2 ? mats.awnW : awn);
        if (opt.sign) B(x1, y0 + 0.4, 1.12, x1 + 0.06, y1 - 0.4, 1.42, opt.sign, NS);
      } else {
        B(x0 + 0.3, y1, 0.16, x1 - 0.3, y1 + 0.03, 0.95, mats.glass, NS);
        for (let x = x0 + 0.3; x <= x1 - 0.29; x += 0.6) B(x - 0.03, y1, 0.16, x + 0.03, y1 + 0.05, 0.95, mats.metalDk, NS);
        const n = Math.floor((x1 - x0 - 0.2) / 0.4);
        for (let k = 0; k < n; k++) RB_([x0 + 0.3 + k * 0.4, y1 + 0.28, 1.0], [0.2, 0.3, 0.02], Rzx(0, -0.4), k % 2 ? mats.awnW : awn);
        if (opt.sign) B(x0 + 0.4, y1, 1.12, x1 - 0.4, y1 + 0.06, 1.42, opt.sign, NS);
      }
    } else if (opt.door) {
      const [face, at] = opt.door;
      if (face === 'x') B(x1, at - 0.3, 0.16, x1 + 0.04, at + 0.3, 0.95, mats.door, NS); else B(at - 0.3, y1, 0.16, at + 0.3, y1 + 0.04, 0.95, mats.door, NS);
    }
    return obj;
  };

  /* ---- the market (stage 2), west of street B, front on +x */
  building(7.0, -8.2, 12.0, -1.2, 2.7, mats.wallD, { name: 'mercado', shop: 'x', awning: mats.awnG, sign: mats.signR, faceY: true, lit: 0.9 });
  /* big green logo panel on the roof edge */
  B(11.9, -6.4, 2.8, 12.02, -3.2, 3.4, mats.awnG, NS);
  B(11.92, -5.0, 2.95, 12.04, -4.6, 3.25, mats.awnW, NS);
  /* ---- street A, north side (fronts on +y, behind the street) */
  building(8.6, 3.2, 12.0, 5.8, 2.2, mats.wallB, { name: 'ferragens', shop: 'y', awning: mats.awnR, sign: mats.signY });
  building(4.4, 2.4, 8.2, 5.8, 3.6, mats.wallA, { name: 'apartamentos', door: ['y', 6.3] });
  building(0.4, 3.0, 4.0, 5.8, 2.0, mats.wallF, { name: 'lanchonete', shop: 'y', awning: mats.awnB, sign: mats.signR });
  building(-4.6, 2.0, 0.0, 5.8, 2.9, mats.wallC, { name: 'ruína', ruin: true });
  /* behind: a taller block and a ruin */
  building(0.0, -6.5, 5.6, 1.2, 4.2, mats.wallC, { name: 'torre' });
  building(-4.6, -5.0, -0.6, 1.0, 2.4, mats.wallE, { name: 'casarão', door: ['y', -2.4] });
  /* ---- street B, east side (backs to the street) */
  building(16.2, 2.4, 19.8, 5.8, 2.4, mats.wallE, { name: 'oficina', door: ['y', 18.0] });
  B(16.8, 5.8, 0.16, 18.6, 5.83, 1.25, mats.metalDk, NS);
  for (let z = 0.3; z < 1.2; z += 0.18) B(16.8, 5.83, z, 18.6, 5.84, z + 0.03, mats.metal, NS);
  building(16.2, -3.4, 19.4, 1.6, 3.8, mats.wallB, { name: 'prédio leste' });
  building(16.2, -9.6, 20.4, -4.4, 3.0, mats.wallA, { name: 'escritórios', lit: 0.92 });
  building(20.6, -1.6, 23.0, 1.8, 1.8, mats.wallF, { name: 'casa leste', door: ['y', 21.8] });
  /* ---- street A, south side (in front of the street: these go see-through) */
  building(5.6, 10.4, 12.0, 19.8, 3.8, mats.hosp, { name: 'hospital', lit: 0.75 });
  /* hospital: red cross on the front and the side, entrance canopy, helipad on the roof */
  const crossX = (x, y, z, s) => { B(x, y - 0.12 * s, z - 0.4 * s, x + 0.04, y + 0.12 * s, z + 0.4 * s, mats.cross, NS); B(x, y - 0.4 * s, z - 0.12 * s, x + 0.04, y + 0.4 * s, z + 0.12 * s, mats.cross, NS); };
  crossX(12.0, 12.2, 2.9, 1); crossX(12.0, 18.2, 2.9, 1);
  B(11.0, 19.8, 2.5, 11.8, 19.84, 3.3, mats.cross, NS); B(11.27, 19.8, 2.5, 11.53, 19.85, 3.3, mats.whiteM || mats.white, NS); B(11.0, 19.8, 2.77, 11.8, 19.85, 3.03, mats.white, NS);
  B(12.0, 13.6, 0.16, 12.04, 16.4, 1.05, mats.glass, NS);
  B(12.0, 13.4, 1.15, 13.0, 16.6, 1.25, mats.hospDk);
  for (const y of [13.5, 16.5]) CYL([12.9, y, 0], [12.9, y, 1.15], 0.05, mats.pole);
  B(12.04, 13.8, 1.27, 12.08, 16.2, 1.6, mats.cross, NS);
  B(6.4, 11.2, 3.8, 9.6, 14.4, 3.84, mats.roofTop, NS);
  for (const [x0, y0, x1, y1] of [[7.3, 12.1, 7.6, 13.5], [8.4, 12.1, 8.7, 13.5], [7.6, 12.65, 8.4, 12.95]]) B(x0, y0, 3.84, x1, y1, 3.86, mats.white, NS);
  /* ambulance in the bay */
  O('mat', 'ambulância');
  { const a = 0, cx = 12.6, cy = 18.4; const R = Rz(Math.PI / 2 + a); const at = (u, v, z) => [cx - v, cy + u, z];
    RB_(at(0.2, 0, 0.55), [0.65, 0.42, 0.36], R, mats.white); RB_(at(-0.6, 0, 0.42), [0.25, 0.4, 0.25], R, mats.white); RB_(at(-0.72, 0, 0.62), [0.1, 0.36, 0.1], R, mats.glass);
    RB_(at(0.2, 0, 0.62), [0.66, 0.43, 0.06], R, mats.cross, NS); for (const u of [-0.55, 0.55]) for (const v of [-0.4, 0.4]) CYL(at(u, v - 0.05, 0.17), at(u, v + 0.05, 0.17), 0.17, mats.tire); }
  building(0.0, 10.4, 4.8, 14.2, 2.5, mats.wallA, { name: 'loja sul', door: ['x', 12.2] });
  building(-4.6, 10.4, -0.6, 13.8, 3.2, mats.wallB, { name: 'sobrado' });
  building(-1.2, 16.0, 4.6, 21.0, 2.0, mats.wallD, { name: 'casa sul', door: ['x', 18.4] });
  /* ---- southeast: gas station and apartments */
  O('mat', 'posto');
  B(16.6, 10.8, 1.8, 20.8, 13.4, 2.05, mats.white);
  B(16.6, 13.4, 1.8, 20.8, 13.43, 2.05, mats.signR, NS); B(20.8, 10.8, 1.8, 20.83, 13.4, 2.05, mats.signR, NS);
  for (const [x, y] of [[17.0, 11.2], [20.4, 11.2], [17.0, 13.0], [20.4, 13.0]]) B(x - 0.08, y - 0.08, 0, x + 0.08, y + 0.08, 1.8, mats.white);
  for (const x of [17.9, 19.5]) { B(x - 0.2, 11.9, 0, x + 0.2, 12.3, 0.12, mats.found); B(x - 0.13, 11.98, 0.12, x + 0.13, 12.22, 0.78, mats.fuel); B(x - 0.1, 12.22, 0.45, x + 0.1, 12.23, 0.65, mats.glass, NS); }
  building(18.6, 14.0, 21.4, 16.0, 1.5, mats.wallC, { name: 'loja do posto', shop: 'y', awning: mats.awnR, sign: mats.signY });
  building(16.2, 17.0, 19.8, 22.0, 2.9, mats.wallE, { name: 'prédio sudeste' });

  /* ================================================================ military base (the Zona Segura) */
  O('mat');
  /* chain-link fence with posts along x = -5.2, gate at street A */
  const chain = (ax, ay, bx, by) => {
    const len = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / len, uy = (by - ay) / len, a = Math.atan2(uy, ux);
    RB_([(ax + bx) / 2, (ay + by) / 2, 0.75], [len / 2, 0.012, 0.75], Rz(a), mats.chain, NS);
    for (let d = 0; d <= len + 1e-6; d += 1.2) CYL([ax + ux * d, ay + uy * d, 0], [ax + ux * d, ay + uy * d, 1.7], 0.04, mats.pole);
    CAP([ax, ay, 1.62], [bx, by, 1.62], 0.025, mats.metalDk, NS);
  };
  chain(-5.2, -1.0, -5.2, 6.8); chain(-5.2, 9.2, -5.2, 17.0); chain(-14.0, -1.0, -5.2, -1.0);
  /* gate: barrier arm, guard booth, jersey barriers */
  B(-5.35, 6.65, 0, -5.05, 6.95, 1.1, mats.oliveDk);
  for (let k = 0; k < 6; k++) B(-5.25, 6.95 + k * 0.36, 0.95, -5.15, 7.31 + k * 0.36, 1.05, k % 2 ? mats.stripeW : mats.cross, NS);
  O('mat', 'guarita');
  B(-6.6, 9.4, 0, -5.6, 10.6, 1.5, mats.khaki); B(-6.7, 9.3, 1.5, -5.5, 10.7, 1.62, mats.oliveDk);
  B(-5.6, 9.6, 0.8, -5.57, 10.4, 1.25, mats.glass, NS); B(-6.4, 10.6, 0.8, -5.8, 10.63, 1.25, mats.glass, NS);
  O('mat');
  for (const [x, y, a] of [[-3.6, 7.4, 0.2], [-2.6, 8.7, -0.3], [-1.6, 7.6, 0.1]]) HB([x, y, 0.32], [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], [0.55, 0.22, 0.32], [[0, 1, 0.45, 0.24], [0, -1, 0.45, 0.24]], mats.jersey);
  for (let row = 0; row < 2; row++) for (let y = -0.6 + row * 0.12; y < 6.3; y += 0.32) ELL([-5.55, y, 0.1 + row * 0.17], [0.12, 0.16, 0.09], Rz(0.05 * row), mats.sand);
  /* watchtowers */
  const tower = (x, y) => {
    O('mat', 'torre de vigia');
    for (const [dx, dy] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) CYL([x + dx, y + dy, 0], [x + dx * 0.8, y + dy * 0.8, 2.4], 0.05, mats.oliveDk);
    B(x - 0.55, y - 0.55, 2.3, x + 0.55, y + 0.55, 2.4, mats.plankDk);
    for (const [x0, y0, x1, y1] of [[x - 0.55, y - 0.55, x + 0.55, y - 0.5], [x - 0.55, y + 0.5, x + 0.55, y + 0.55], [x - 0.55, y - 0.55, x - 0.5, y + 0.55], [x + 0.5, y - 0.55, x + 0.55, y + 0.55]]) B(x0, y0, 2.4, x1, y1, 2.85, mats.olive);
    for (const [dx, dy] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) CYL([x + dx, y + dy, 2.4], [x + dx, y + dy, 3.25], 0.03, mats.oliveDk);
    HB([x, y, 3.35], AXZ, [0.7, 0.7, 0.15], [[1, 0, 1.4, 0.75], [-1, 0, 1.4, 0.75], [0, 1, 1.4, 0.75], [0, -1, 1.4, 0.75]], mats.oliveDk);
    CYL([x + 0.35, y + 0.35, 2.9], [x + 0.55, y + 0.55, 2.95], 0.08, mats.metal);
  };
  tower(-6.2, 0.0); tower(-6.2, 15.8);
  /* barracks */
  building(-13.4, 0.6, -8.2, 3.6, 1.7, mats.khaki, { name: 'quartel', door: ['y', -10.6], lit: 0.7 });
  /* tents */
  const tent = (x, y) => {
    O('mat', 'barraca');
    HB([x, y, 0.55], AXZ, [0.85, 0.65, 0.55], [[0, 1, 0.95, 0.62], [0, -1, 0.95, 0.62]], mats.olive);
    HB([x + 0.86, y, 0.3], AXZ, [0.02, 0.28, 0.3], [[0, 1, 0.95, 0.3], [0, -1, 0.95, 0.3]], mats.oliveDk);
  };
  tent(-11.6, 11.0); tent(-11.6, 13.4); tent(-9.0, 13.4);
  /* helicopter on the pad */
  O('mat', 'helicóptero');
  {
    const cx = -9.6, cy = 7.0;
    ELL([cx + 0.15, cy, 0.62], [0.75, 0.42, 0.38], AXZ, mats.heli);
    ELL([cx + 0.55, cy, 0.66], [0.32, 0.36, 0.26], AXZ, mats.glass);
    CONE([cx - 0.4, cy, 0.7], [cx - 1.9, cy, 0.95], 0.2, 0.06, mats.heli);
    B(cx - 2.0, cy - 0.02, 0.8, cx - 1.82, cy + 0.02, 1.25, mats.heliDk);
    CYL([cx + 0.1, cy, 1.0], [cx + 0.1, cy, 1.12], 0.06, mats.heliDk);
    for (const a of [0.3, 0.3 + Math.PI / 2]) RB_([cx + 0.1, cy, 1.13], [1.6, 0.06, 0.01], Rz(a), mats.heliDk, NS);
    for (const dy of [-0.38, 0.38]) { CAP([cx - 0.5, cy + dy, 0.1], [cx + 0.75, cy + dy, 0.1], 0.03, mats.metalDk); for (const dx of [-0.25, 0.45]) CAP([cx + dx, cy + dy, 0.1], [cx + dx, cy + dy * 0.7, 0.32], 0.02, mats.metalDk); }
  }
  /* trucks and crates */
  const truck = (cx, cy, a) => {
    O('mat', 'caminhão');
    const c = Math.cos(a), s = Math.sin(a), R = Rz(a);
    const at = (u, v, z) => [cx + u * c - v * s, cy + u * s + v * c, z];
    RB_(at(0.9, 0, 0.55), [0.35, 0.45, 0.35], R, mats.olive); RB_(at(1.06, 0, 0.68), [0.2, 0.4, 0.14], R, mats.glass);
    RB_(at(-0.35, 0, 0.75), [0.85, 0.48, 0.45], R, mats.camo); RB_(at(-0.35, 0, 0.35), [0.9, 0.46, 0.1], R, mats.oliveDk);
    for (const u of [-0.9, -0.2, 0.9]) for (const v of [-0.42, 0.42]) CYL(at(u, v - 0.06, 0.2), at(u, v + 0.06, 0.2), 0.2, mats.tire);
  };
  truck(-7.6, 12.0, Math.PI / 2); truck(-12.0, 5.5, 0);
  O('mat');
  for (let k = 0; k < 6; k++) { const x = -8.6 + (k % 3) * 0.5, y = 3.0 + Math.floor(k / 3) * 0.5; B(x, y, 0, x + 0.45, y + 0.45, 0.42, k % 2 ? mats.olive : mats.oliveDk); }
  CYL([-7.0, 5.0, 0], [-7.0, 5.0, 3.4], 0.04, mats.pole); B(-7.0, 5.0, 2.7, -7.02, 5.9, 3.3, mats.awnG, NS); SPH([-7.0, 5.0, 3.45], 0.05, ledRoof);

  /* ================================================================ the refuge (east end) */
  O();
  const hx0 = 29.6, hx1 = 33.8, hy0 = 3.6, hy1 = 6.6, hz = 1.55, ry = (hy0 + hy1) / 2, rise = 1.5;
  B(hx0 - 0.05, hy0 - 0.05, 0, hx1 + 0.05, hy1 + 0.05, 0.16, mats.found);
  B(hx0, hy0, 0.16, hx1, hy1, hz, mats.siding);
  for (const z of [0.55, 0.95, 1.35]) B(hx0 - 0.012, hy0 - 0.012, z, hx1 + 0.012, hy1 + 0.012, z + 0.035, mats.sidingDk, NS);
  for (const gx of [hx0 + 0.03, hx1 - 0.03]) RB_([gx, ry, hz], [0.03, 1.06, 1.06], [[1, 0, 0], [0, s2, s2], [0, -s2, s2]], mats.siding);
  const L = 1.5 * Math.SQRT2 + 0.32, th = 0.07;
  RB_([(hx0 + hx1) / 2, ry + (L / 2 - 0.02) * s2 + th * s2, hz + rise - (L / 2 - 0.02) * s2 + th * s2], [(hx1 - hx0) / 2 + 0.22, L / 2, th], [[1, 0, 0], [0, s2, -s2], [0, s2, s2]], mats.roof);
  RB_([(hx0 + hx1) / 2, ry - (L / 2 - 0.02) * s2 - th * s2, hz + rise - (L / 2 - 0.02) * s2 + th * s2], [(hx1 - hx0) / 2 + 0.22, L / 2, th], [[1, 0, 0], [0, -s2, -s2], [0, -s2, s2]], mats.roof);
  for (let k = 1; k <= 3; k++) { const d = k * 0.52, o = 2 * th + 0.004; RB_([(hx0 + hx1) / 2, ry + d * s2 + o * s2, hz + rise - d * s2 + o * s2], [(hx1 - hx0) / 2 + 0.22, 0.012, 0.006], [[1, 0, 0], [0, s2, -s2], [0, s2, s2]], mats.roofDk, NS); }
  CAP([hx0 - 0.2, ry, hz + rise + 0.09], [hx1 + 0.2, ry, hz + rise + 0.09], 0.06, mats.roofDk);
  B(32.8, 4.15, 2.1, 33.25, 4.6, 3.35, mats.brick); B(32.76, 4.11, 3.3, 33.29, 4.64, 3.4, mats.found);
  /* door + windows on the +y face, windows on the +x face */
  B(31.2, hy1, 0.16, 31.8, hy1 + 0.05, 1.2, mats.door); B(31.14, hy1, 1.2, 31.86, hy1 + 0.07, 1.27, mats.trim);
  const winY = (x0, x1, glow) => {
    B(x0 - 0.05, hy1, 0.55, x1 + 0.05, hy1 + 0.04, 1.2, mats.trim);
    B(x0, hy1 + 0.02, 0.6, x1, hy1 + 0.05, 1.15, glow ? winGlow : mats.glass);
    for (const a of [0.42, -0.36]) RB_([(x0 + x1) / 2, hy1 + 0.075, 0.875 + a * 0.05], [0.44, 0.018, 0.055], [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], mats.plank);
  };
  winY(30.0, 30.7, true); winY(32.5, 33.3, false);
  const winX = (y0, y1, glow) => {
    B(hx1, y0 - 0.05, 0.55, hx1 + 0.04, y1 + 0.05, 1.2, mats.trim);
    B(hx1 + 0.02, y0, 0.6, hx1 + 0.05, y1, 1.15, glow ? winGlow : mats.glass);
    for (const a of [0.4, -0.4]) RB_([hx1 + 0.075, (y0 + y1) / 2, 0.875], [0.018, 0.44, 0.055], [[1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]], mats.plank);
  };
  winX(4.0, 4.7, false); winX(5.5, 6.2, true);
  O();
  B(30.7, hy1, 0, 32.3, 7.45, 0.16, mats.deck);
  for (const x of [30.8, 32.2]) CYL([x, 7.35, 0.16], [x, 7.35, 1.32], 0.05, mats.trim);
  RB_([31.5, 7.0, 1.38], [0.95, 0.52, 0.035], Rzx(0, -0.2), mats.roofDk);
  O();
  CAP([33.4, ry, hz + 0.5], [33.4, ry, 4.3], 0.025, mats.pole);
  for (const z of [3.5, 3.85, 4.15]) CAP([33.4, ry - 0.3, z], [33.4, ry + 0.3, z], 0.018, mats.pole);
  SPH([33.4, ry, 4.33], 0.04, ledRoof);
  /* pantry pallet, workbench, tires */
  O(); B(27.0, 3.4, 0, 28.4, 5.1, 0.1, mats.pallet);
  O();
  {
    const bx = 25.3, by = 3.35;
    B(bx, by, 0.72, bx + 1.5, by + 0.7, 0.8, mats.bench);
    for (const [x, y] of [[0.07, 0.07], [1.43, 0.07], [0.07, 0.63], [1.43, 0.63]]) B(bx + x - 0.04, by + y - 0.04, 0, bx + x + 0.04, by + y + 0.04, 0.72, mats.post);
    B(bx + 0.05, by + 0.05, 0.22, bx + 1.45, by + 0.65, 0.26, mats.bench);
    B(bx + 1.0, by + 0.2, 0.8, bx + 1.25, by + 0.4, 0.92, mats.vise);
    RB_([bx + 0.45, by + 0.35, 0.81], [0.32, 0.07, 0.012], Rz(0.3), mats.metal);
    CYL([bx + 0.2, by + 0.5, 0.8], [bx + 0.2, by + 0.5, 0.95], 0.06, mats.glass);
  }
  O(); for (let k = 0; k < 3; k++) CYL([25.15, 5.6, k * 0.15], [25.15, 5.6, k * 0.15 + 0.14], 0.27, mats.tire);
  CYL([25.17, 5.6, 0.44], [25.17, 5.6, 0.445], 0.13, mats.found, NS);
  O(); for (const [x, y] of [[34.05, 7.6], [34.05, 8.25]]) { CYL([x, y, 0], [x, y, 0.85], 0.27, mats.barrel); for (const z of [0.2, 0.62]) CYL([x, y, z], [x, y, z + 0.05], 0.282, mats.band, NS); }
  /* garden beds */
  O();
  for (const [y0, y1] of [[9.0, 9.6], [10.3, 10.9]]) {
    B(30.6, y0, 0, 33.6, y1, 0.22, mats.plank);
    B(30.67, y0 + 0.07, 0.2, 33.53, y1 - 0.07, 0.24, mats.soil, NS);
    for (let x = 30.9; x < 33.5; x += 0.42) {
      const hh = h2(Math.round(x * 10), y0 * 10, 1);
      SPH([x, (y0 + y1) / 2, 0.32 + hh * 0.05], 0.12 + hh * 0.04, hh > 0.5 ? mats.leaf : mats.leafDk);
      if (y0 > 10 && hh > 0.45) SPH([x + 0.06, (y0 + y1) / 2 + 0.07, 0.36], 0.045, mats.tomato);
    }
  }
  /* campfire and seat logs */
  O();
  for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; SPH([FIRE[0] + Math.cos(a) * 0.3, FIRE[1] + Math.sin(a) * 0.3, 0.05], 0.075, mats.stone); }
  CAP([FIRE[0] - 0.2, FIRE[1] - 0.12, 0.06], [FIRE[0] + 0.2, FIRE[1] + 0.12, 0.1], 0.05, mats.bark);
  CAP([FIRE[0] - 0.15, FIRE[1] + 0.2, 0.08], [FIRE[0] + 0.15, FIRE[1] - 0.2, 0.06], 0.05, mats.log);
  O(); CAP([27.75, 8.58, 0.15], [28.5, 8.58, 0.15], 0.15, mats.log);
  O(); CAP([29.6, 9.0, 0.15], [29.6, 9.8, 0.15], 0.15, mats.log);
  /* clothesline */
  O();
  for (const [x, y] of [[25.5, 10.4], [27.3, 11.1]]) CYL([x, y, 0], [x, y, 1.35], 0.035, mats.post);
  CAP([25.5, 10.4, 1.3], [27.3, 11.1, 1.3], 0.008, mats.band, NS);
  { const ang = Math.atan2(0.7, 1.8); [[0.25, mats.cloth1], [0.5, mats.cloth3], [0.75, mats.cloth2]].forEach(([t, m]) => RB_([25.5 + 1.8 * t, 10.4 + 0.7 * t, 1.08], [0.17, 0.012, 0.21], Rz(ang), m)); }
  /* fences: plank fence north and east, gate on the west, barricade at the front */
  O();
  const fence = (ax, ay, bx, by) => {
    const len = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / len, uy = (by - ay) / len, a = Math.atan2(uy, ux);
    RB_([(ax + bx) / 2, (ay + by) / 2, 0.5], [len / 2, 0.035, 0.5], Rz(a), mats.fence);
    for (let d = 0; d <= len + 1e-6; d += 1.0) B(ax + ux * d - 0.06, ay + uy * d - 0.06, 0, ax + ux * d + 0.06, ay + uy * d + 0.06, 1.08, mats.post);
    RB_([(ax + bx) / 2, (ay + by) / 2, 0.82], [len / 2, 0.055, 0.03], Rz(a), mats.post, NS);
  };
  fence(YARD.x0, YARD.y0, YARD.x1, YARD.y0); fence(YARD.x1, YARD.y0, YARD.x1, YARD.y1);
  fence(YARD.x0, YARD.y0, YARD.x0, GATE.y0); fence(YARD.x0, GATE.y1, YARD.x0, YARD.y1);
  O(); for (const gy of [GATE.y0, GATE.y1]) B(GATE.x - 0.08, gy - 0.08, 0, GATE.x + 0.08, gy + 0.08, 1.3, mats.post);
  O(); for (const [y0, y1] of [[5.6, 6.6], [9.1, 10.1]]) for (let row = 0; row < 2; row++) for (let y = y0 + 0.17 + row * 0.12; y < y1 - 0.1; y += 0.3) ELL([24.85, y, 0.1 + row * 0.17], [0.12, 0.16, 0.09], Rz(0.05 * row), mats.sand);
  const barricade = (xa, xb, yy, seed) => {
    let x = xa;
    while (x < xb - 0.05) {
      const w = Math.min(xb - x, 0.55 + h2(Math.round(x * 10), seed, 2) * 0.45);
      const kind = Math.floor(h2(Math.round(x * 10), seed, 3) * 5);
      O();
      const y = yy;
      if (kind === 0) {
        for (let k = 0; k < 4; k++) B(x + 0.02, y - 0.06, 0.06 + k * 0.22, x + w - 0.02, y + 0.06, 0.06 + k * 0.22 + 0.15, mats.pallet);
        B(x + 0.02, y - 0.04, 0, x + 0.12, y + 0.04, 0.92, mats.plankDk); B(x + w - 0.12, y - 0.04, 0, x + w - 0.02, y + 0.04, 0.92, mats.plankDk);
      } else if (kind === 1) {
        B(x, y - 0.03, 0, x + w, y + 0.03, 0.98, mats.metal);
        for (let xx = x + 0.08; xx < x + w - 0.04; xx += 0.16) B(xx, y + 0.03, 0.02, xx + 0.06, y + 0.045, 0.96, mats.metalDk, NS);
      } else if (kind === 2) {
        for (let row = 0; row < 3; row++) for (let xx = x + 0.17 + (row % 2) * 0.12; xx < x + w - 0.1; xx += 0.3) ELL([xx, y, 0.1 + row * 0.17], [0.16, 0.12, 0.09], Rz(0.05 * row), mats.sand);
      } else if (kind === 3) {
        B(x + 0.02, y - 0.05, 0.05, x + w - 0.02, y + 0.05, 0.85, mats.doorBlue);
        B(x + 0.1, y + 0.05, 0.5, x + w - 0.12, y + 0.06, 0.78, mats.glass, NS);
      } else {
        B(x, y - 0.04, 0, x + w, y + 0.04, 0.8, mats.plankDk);
        for (const a of [0.55, -0.55]) RB_([x + w / 2, y + 0.07, 0.42], [w * 0.62, 0.02, 0.05], [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], mats.plank);
      }
      x += w;
    }
  };
  barricade(YARD.x0, YARD.x1, YARD.y1, 5);

  /* ================================================================ street furniture */
  const car = (cx, cy, a, m, wreck) => {
    O('mat');
    const c = Math.cos(a), s = Math.sin(a), R = [[c, s, 0], [-s, c, 0], [0, 0, 1]];
    const at = (u, v, z) => [cx + u * c - v * s, cy + u * s + v * c, z];
    RB_(at(0, 0, 0.38), [0.95, 0.43, 0.19], R, m);
    RB_(at(-0.12, 0, 0.73), [0.5, 0.39, 0.16], R, mats.carDk);
    RB_(at(0.36, 0, 0.73), [0.02, 0.36, 0.12], [[c * 0.8, s * 0.8, 0.6], [-s, c, 0], [-0.6 * c, -0.6 * s, 0.8]], mats.glass);
    for (const u of [-0.58, 0.6]) for (const v of [-0.44, 0.44]) CYL(at(u, v - 0.04, 0.19), at(u, v + 0.04, 0.19), 0.18, mats.tire);
    if (wreck) RB_(at(0.6, 0.15, 0.58), [0.25, 0.2, 0.01], R, mats.rustM, NS);
    RB_(at(0.96, 0.28, 0.42), [0.01, 0.07, 0.05], R, mats.lampOff); RB_(at(0.96, -0.28, 0.42), [0.01, 0.07, 0.05], R, mats.lampOff);
  };
  car(9.2, 7.3, 0.08, mats.carRed, true); car(4.0, 8.7, Math.PI - 0.1, mats.car, false); car(14.65, 3.6, Math.PI / 2 + 0.1, mats.carWhite, true);
  car(13.4, 17.5, -Math.PI / 2 + 0.25, mats.carYel, true); car(18.5, 8.65, Math.PI + 0.05, mats.carDk, true); car(10.2, 0.4, Math.PI / 2, mats.car, true); car(8.6, -0.2, Math.PI / 2 - 0.1, mats.carWhite, false);
  car(22.5, 12.2, 0.6, mats.barrel, true); /* the wreck in the lot by the refuge (loot) */
  /* bus on street B north */
  O('mat', 'ônibus');
  { const cx = 13.45, cy = -8.6, R = Rz(Math.PI / 2 - 0.06); const c = Math.cos(Math.PI / 2 - 0.06), s = Math.sin(Math.PI / 2 - 0.06); const at = (u, v, z) => [cx + u * c - v * s, cy + u * s + v * c, z];
    RB_(at(0, 0, 0.75), [1.9, 0.45, 0.55], R, mats.carYel); for (let u = -1.6; u < 1.7; u += 0.5) RB_(at(u, 0, 0.98), [0.2, 0.455, 0.16], R, mats.glass, NS);
    for (const u of [-1.3, 1.2]) for (const v of [-0.43, 0.43]) CYL(at(u, v - 0.05, 0.22), at(u, v + 0.05, 0.22), 0.21, mats.tire); }
  /* traffic lights at the crossroads */
  O();
  for (const [x, y, a] of [[12.25, 6.25, 0], [15.75, 9.75, Math.PI], [15.75, 6.25, Math.PI / 2], [12.25, 9.75, -Math.PI / 2]]) {
    CYL([x, y, 0], [x, y, 2.3], 0.045, mats.pole);
    const dx = Math.cos(a + Math.PI / 4) * 0.8, dy = Math.sin(a + Math.PI / 4) * 0.8;
    CAP([x, y, 2.25], [x + dx, y + dy, 2.25], 0.03, mats.pole);
    B(x + dx - 0.08, y + dy - 0.08, 1.85, x + dx + 0.08, y + dy + 0.08, 2.25, mats.band);
    SPH([x + dx + 0.09 * Math.sign(dx || 1), y + dy, 2.15], 0.04, ledRoof);
  }
  /* street lamps */
  const lamp = (x, y, ax, ay) => { O(); CYL([x, y, 0], [x, y, 2.6], 0.04, mats.pole); CAP([x, y, 2.55], [x + ax * 0.6, y + ay * 0.6, 2.65], 0.03, mats.pole); B(x + ax * 0.6 - 0.09, y + ay * 0.6 - 0.09, 2.55, x + ax * 0.6 + 0.09, y + ay * 0.6 + 0.09, 2.63, mats.lampOff); };
  for (const x of [-2.5, 3.0, 8.5, 18.0, 21.5]) { lamp(x, 6.12, 0, 1); lamp(x + 1.4, 9.88, 0, -1); }
  for (const y of [-9, -3.5, 2.5, 13.5, 20]) { lamp(12.22, y, 1, 0); lamp(15.78, y + 1.6, -1, 0); }
  /* hydrants, trash, sidewalk trees, sawhorses */
  O(); for (const [x, y] of [[7.4, 9.9], [15.75, 4.2], [12.25, 11.4], [20.2, 6.1]]) { CYL([x, y, 0], [x, y, 0.42], 0.08, mats.hydrant); SPH([x, y, 0.44], 0.08, mats.hydrant); }
  O(); for (const [x, y, r] of [[11.6, 6.1, 0.2], [11.85, 6.25, 0.17], [15.75, 12.4, 0.18], [15.8, 12.7, 0.2], [2.4, 9.95, 0.18]]) ELL([x, y, r * 0.75], [r, r * 0.9, r * 0.8], Rz(x), mats.bag);
  const sprites = [];
  const SP = (name, x, y) => sprites.push({ name, x, y });
  const tree = (x, y, s, dead) => {
    if (!dead) { SP(s < 0.9 ? 'tree2' : 'tree' + (Math.floor(h2(x * 7 | 0, y * 5 | 0, 4) * 3) % 3), x, y); return; }
    O();
    CAP([x, y, 0], [x + 0.05, y, 1.4 * s], 0.11 * s, mats.trunk);
    if (dead) { CAP([x + 0.05, y, 1.1 * s], [x + 0.5 * s, y - 0.2, 1.7 * s], 0.05, mats.trunk); CAP([x, y, 0.9 * s], [x - 0.4 * s, y + 0.3, 1.5 * s], 0.045, mats.trunk); return; }
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, rr = 0.42 * s; SPH([x + Math.cos(a) * rr, y + Math.sin(a) * rr, 1.55 * s + h2(k, x | 0, 3) * 0.3 * s], 0.42 * s, k % 2 ? mats.canopy : mats.canopyL); }
    SPH([x, y, 2.05 * s], 0.5 * s, mats.canopyL);
  };
  for (const [x, y, d] of [[1.6, 6.1, 1], [6.0, 9.95, 0], [10.8, 6.1, 0], [12.25, -1.5, 1], [15.8, -6.5, 0], [12.25, 21.0, 0], [15.8, 15.8, 1]]) tree(x, y, 0.8, !!d);
  /* forest around the refuge */
  for (let k = 0; k < 26; k++) {
    const side = k % 3;
    let x, y;
    if (side === 0) { x = 23.5 + h2(k, 1, 9) * 12; y = 0.2 + h2(k, 2, 9) * 2.3; }
    else if (side === 1) { x = 35.3 + h2(k, 3, 9) * 1.2; y = 1 + h2(k, 4, 9) * 15; }
    else { x = 35.0 + h2(k, 5, 9) * 1.5; y = 11.0 + h2(k, 6, 9) * 5; }
    tree(x, y, 0.95 + h2(k, 7, 9) * 0.35, h2(k, 8, 9) < 0.12);
  }
  O(); for (const [x, y] of [[-3.0, 9.4], [1.5, 6.6], [19.6, 9.4]]) { for (const sx of [-0.35, 0.35]) { CAP([x + sx, y - 0.15, 0], [x + sx, y, 0.5], 0.02, mats.awnW); CAP([x + sx, y + 0.15, 0], [x + sx, y, 0.5], 0.02, mats.awnW); } B(x - 0.5, y - 0.03, 0.42, x + 0.5, y + 0.03, 0.55, mats.cross); }
  /* debris on the roads */
  O(); for (let k = 0; k < 16; k++) { const onA = k % 2; const x = onA ? -4 + h2(k, 9, 1) * 26 : 13.1 + h2(k, 9, 1) * 1.8, y = onA ? 7.1 + h2(k, 8, 1) * 1.8 : -11 + h2(k, 8, 1) * 34; RB_([x, y, 0.03], [0.07 + h2(k, 7, 1) * 0.08, 0.04, 0.03], Rz(h2(k, 6, 1) * 3), k % 3 ? mats.plankDk : mats.metalDk, NS); }
  /* undergrowth around the refuge and in the empty lots (Cainos pack) */
  for (let k = 0; k < 54; k++) {
    const z = k % 3;
    const x = z === 0 ? 23.6 + h2(k, 11, 3) * 12.5 : z === 1 ? 34.9 + h2(k, 12, 3) * 1.5 : 24 + h2(k, 13, 3) * 11.5;
    const y = z === 0 ? 0.1 + h2(k, 15, 3) * 2.6 : z === 1 ? 0.5 + h2(k, 16, 3) * 16 : 12.6 + h2(k, 17, 3) * 3.6;
    const r = h2(k, 19, 3);
    SP(r < 0.55 || (z === 2 && r < 0.8) ? 'grass' + (k % 6) : r < 0.74 ? 'bush' + (k % 3) : r < 0.9 ? 'rock' + (k % 3) : 'bush3', x, y);
  }
  /* yard: tufts and stones along the fences, supplies by the pantry */
  for (const [n, x, y] of [['grass0', 25.6, 5.9], ['grass2', 26.4, 10.9], ['grass4', 29.4, 11.3], ['grass1', 33.6, 9.8], ['grass3', 31.2, 10.4], ['rock0', 27.4, 10.3], ['rock1', 33.9, 11.2], ['bush0', 25.1, 11.3], ['bush1', 34.0, 3.6],
    ['barrel', 28.9, 3.6], ['crate', 29.25, 4.3], ['pot', 26.3, 5.6], ['sign', 23.6, 9.6], ['crate', 12.75, -7.6], ['barrel', 12.6, 9.9], ['crate', -3.9, 6.4], ['barrel', -3.3, 6.5]]) SP(n, x, y);
  /* ---------------------------------------------------------- Vila Oeste: houses with pitched roofs along a quiet street */
  {
    const walls = ['#d9c7a3', '#c9b59a', '#b7c4c9', '#d3b7a0', '#c2cfb3', '#e0d7c6'].map((c, i) => M('houseW' + i, c));
    const roofs = ['#9a4a3a', '#6e4a32', '#56606e', '#7a3a32'].map((c, i) => M('houseR' + i, c));
    const board = M('board', '#8a6a48'), white = M('trimW', '#efe9dc');
    let k = 0;
    for (const yy of HOUSE_ROWS) for (const [x0, x1, face] of [[-29.4, -25.8, 'x'], [-19.2, -15.6, 'y']]) {
      k++;
      const y0 = yy - 0.9, y1 = yy + 1.7, h = 1.25, wall = walls[k % walls.length], roof = roofs[(k * 3) % roofs.length], ruin = h2(k, 7, 61) < 0.18;
      O('mat', null);
      B(x0 - 0.05, y0 - 0.05, 0, x1 + 0.05, y1 + 0.05, 0.14, mats.found);
      B(x0, y0, 0.14, x1, y1, h, wall);
      put(gableRoof(x0, y0, x1, y1, h, 0.85, roof, 0.18, true));
      if (h2(k, 2, 61) > 0.4) B(x1 - 0.7, y0 + 0.3, h + 0.2, x1 - 0.4, y0 + 0.6, h + 1.05, mats.found);
      /* windows and a door on the street side, white trim */
      for (const t of [0.25, 0.7]) {
        if (face === 'x') { const yw = y0 + (y1 - y0) * t; B(x1, yw - 0.22, 0.5, x1 + 0.025, yw + 0.22, 0.95, ruin ? board : mats.glass, NS); B(x1, yw - 0.26, 0.46, x1 + 0.04, yw + 0.26, 0.5, white, NS); }
        else { const xw = x0 + (x1 - x0) * t; B(xw - 0.22, y1, 0.5, xw + 0.22, y1 + 0.025, 0.95, ruin ? board : mats.glass, NS); B(xw - 0.26, y1, 0.46, xw + 0.26, y1 + 0.04, 0.5, white, NS); }
      }
      if (face === 'x') B(x1, yy + 0.2, 0.14, x1 + 0.04, yy + 0.7, 0.95, mats.door, NS); else B(x0 + 1.6, y1, 0.14, x0 + 2.1, y1 + 0.04, 0.95, mats.door, NS);
      /* a low garden fence and, now and then, a car left in the driveway */
      if (h2(k, 4, 61) > 0.45) car(face === 'x' ? -24.85 : -20.15, yy + 1.3, Math.PI / 2, [mats.carRed, mats.car, mats.carWhite, mats.carYel][k % 4], h2(k, 5, 61) < 0.4);
      SP(['ftree1', 'ltree0', 'sakura0', 'fbush1', 'ftree3'][k % 5], face === 'x' ? x0 - 0.6 : x1 + 0.6, yy + 2.0);
    }
    /* the corner shop of the neighbourhood */
    building(-19.2, 22.8, -15.0, 26.0, 2.0, mats.wallF, { name: 'quitanda', shop: 'y', awning: mats.awnG, sign: mats.signY });
  }
  /* ---------------------------------------------------------- Escola Sakura: two 3-storey blocks, a 2nd-floor bridge, open courts */
  {
    const sw = M('schoolW', '#ece6d6'), trim = M('schoolT', '#bdb6a3'), green = M('fenceG', '#4f7a5a'), white = M('clockW', '#f6f3ea'), ink = M('clockK', '#25232a'), red = M('hoopR', '#d0533e');
    building(-12, 18.2, -1.5, 20.6, 3.05, sw, { name: 'escola A', lit: 0.86, door: ['y', -6.75] });
    for (const z of [1.87, 2.72]) B(-12.015, 18.185, z, -1.485, 20.615, z + 0.05, trim, NS);
    building(-12, 23.4, -1.5, 25.8, 3.05, sw, { name: 'escola B', lit: 0.86, door: ['y', -9.5] });
    for (const z of [1.87, 2.72]) B(-12.015, 23.385, z, -1.485, 25.815, z + 0.05, trim, NS);
    /* stair towers, a little taller, and the roof fences */
    O('mat', 'escola A'); B(-12.7, 18.6, 0, -12, 20.2, 3.5, sw); B(-12.72, 19.1, 0.3, -12.69, 19.7, 3.2, mats.glass, NS);
    O('mat', 'escola B'); B(-12.7, 23.8, 0, -12, 25.4, 3.5, sw); B(-12.72, 24.3, 0.3, -12.69, 24.9, 3.2, mats.glass, NS);
    for (const [y0, y1] of [[18.2, 20.6], [23.4, 25.8]]) { O(); for (let x = -11.8; x <= -1.7; x += 0.8) { CYL([x, y0 + 0.05, 3.05], [x, y0 + 0.05, 3.5], 0.025, green); CYL([x, y1 - 0.05, 3.05], [x, y1 - 0.05, 3.5], 0.025, green); } B(-12, y0, 3.44, -1.5, y0 + 0.06, 3.5, green, NS); B(-12, y1 - 0.06, 3.44, -1.5, y1, 3.5, green, NS); }
    /* the bridge corridor on the 2nd floor */
    O('mat', 'passarela'); B(-4.4, 20.6, 0.95, -3.2, 23.4, 1.9, sw); B(-3.2, 20.9, 1.15, -3.17, 23.1, 1.7, mats.glass, NS); B(-4.45, 20.6, 1.9, -3.15, 23.4, 1.98, trim);
    /* clock on block B */
    O(); CYL([-6.75, 25.8, 2.62], [-6.75, 25.86, 2.62], 0.34, ink); CYL([-6.75, 25.86, 2.62], [-6.75, 25.88, 2.62], 0.29, white, NS); B(-6.77, 25.88, 2.6, -6.73, 25.9, 2.84, ink, NS); B(-6.77, 25.88, 2.6, -6.58, 25.9, 2.64, ink, NS);
    /* basketball hoops and the tennis net */
    for (const [x, d] of [[-0.35, 1], [4.35, -1]]) { O(); CYL([x - d * 0.25, 20.6, 0], [x - d * 0.25, 20.6, 1.5], 0.04, mats.pole); B(x - 0.03, 20.25, 1.25, x + 0.03, 20.95, 1.7, white); B(x + d * 0.03, 20.5, 1.32, x + d * 0.25, 20.7, 1.35, red, NS); }
    O(); CYL([-0.6, 25.8, 0], [-0.6, 25.8, 0.5], 0.03, mats.pole); CYL([4.6, 25.8, 0], [4.6, 25.8, 0.5], 0.03, mats.pole); B(-0.6, 25.79, 0.1, 4.6, 25.81, 0.45, mats.metalDk, NS); B(-0.6, 25.78, 0.42, 4.6, 25.82, 0.47, white, NS);
    /* fence round the compound, gate on the alley side */
    const fence2 = (ax, ay, bx, by) => { O(); const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / 1.1)); for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n; CYL([x, y, 0], [x, y, 1.05], 0.03, green); } const t = 0.02; B(Math.min(ax, bx) - t, Math.min(ay, by) - t, 0.98, Math.max(ax, bx) + t, Math.max(ay, by) + t, 1.03, green, NS); B(Math.min(ax, bx) - t, Math.min(ay, by) - t, 0.1, Math.max(ax, bx) + t, Math.max(ay, by) + t, 0.32, trim, NS); };
    fence2(-13, 17.8, 3.9, 17.8); fence2(-13, 17.8, -13, 31); fence2(-13, 31, 5, 31); fence2(5, 19.4, 5, 31);
    O(); for (const x of [3.9, 5.0]) B(x - 0.15, 17.65, 0, x + 0.15, 17.95, 1.45, trim); B(3.75, 17.68, 1.45, 5.15, 17.92, 1.6, trim); B(4.0, 17.62, 1.0, 4.5, 17.65, 1.3, mats.found, NS);
    for (const [x, y] of [[-12.3, 21.9], [-9, 22], [-1.8, 22.3], [3.6, 30.4], [-12.4, 30.2], [0.6, 29.8], [4.4, 18.6], [-12.5, 26.6]]) SP('sakura' + ((x * 3 | 0) & 1), x, y);
  }
  /* ---------------------------------------------------------- Parque Municipal: pond, gazebo, playground, benches */
  {
    const wood = M('parkWood', '#8a5c38'), woodD = M('parkWoodD', '#5e3f27'), roofG = M('gazeboRoof', '#3f6f5c'), cream = M('gazeboW', '#efe8d6'), lily = M('lily', '#5f9a4e'), red = M('playR', '#cf4a3c'), yel = M('playY', '#e8b84a'), blu = M('playB', '#4a7fc0'), arch = M('parkArch', '#3d6a4a');
    /* entrance arch from street B */
    O(); for (const y of [23.3, 25.1]) B(16.25, y - 0.15, 0, 16.55, y + 0.15, 1.9, arch); B(16.2, 23.1, 1.9, 16.6, 25.3, 2.15, arch); B(16.62, 23.6, 1.95, 16.65, 24.8, 2.1, mats.awnW, NS);
    /* gazebo: six posts, a deck, a pointed roof */
    { const gx = 30.3, gy = 29.9; O(); CYL([gx, gy, 0], [gx, gy, 0.14], 1.05, wood); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; CYL([gx + Math.cos(a) * 0.9, gy + Math.sin(a) * 0.9, 0.14], [gx + Math.cos(a) * 0.9, gy + Math.sin(a) * 0.9, 1.3], 0.05, cream); } CONE([gx, gy, 1.3], [gx, gy, 2.05], 1.25, 0.05, roofG); }
    /* a small dock on the pond, lily pads */
    O(); B(21.0, 26.3, 0.06, 22.2, 26.9, 0.12, wood); for (const [x, y] of [[21.1, 26.35], [21.1, 26.85], [22.1, 26.35], [22.1, 26.85]]) CYL([x, y, -0.1], [x, y, 0.12], 0.04, woodD);
    for (const [x, y, r] of [[26.4, 25.6, 0.22], [27.0, 27.4, 0.18], [23.8, 27.6, 0.2], [26.0, 28.1, 0.15]]) { O(); CYL([x, y, 0.01], [x, y, 0.03], r, lily, NS); }
    /* benches facing the pond */
    const bench = (x, y, a) => { O(); const c = Math.cos(a), s = Math.sin(a), R = [[c, s, 0], [-s, c, 0], [0, 0, 1]]; RB_([x, y, 0.32], [0.45, 0.14, 0.03], R, wood); RB_([x - c * 0 - s * -0.13, y + c * -0.13, 0.55], [0.45, 0.02, 0.15], R, wood); for (const d of [-0.38, 0.38]) RB_([x + c * d, y + s * d, 0.15], [0.03, 0.12, 0.15], R, mats.metalDk); };
    bench(23.2, 23.6, 0.2); bench(27.4, 23.7, -0.2); bench(29.0, 26.4, 1.5); bench(21.0, 28.8, -1.4); bench(25.0, 30.2, 3.14);
    for (const [x, y] of [[19.0, 24.6], [22.6, 29.6], [28.2, 22.6], [31.4, 27.2]]) lamp(x, y, 0, 1);
    /* playground: slide, swings, seesaw */
    { O(); CYL([31.2, 22.8, 0], [31.2, 22.8, 1.0], 0.04, blu); CYL([31.6, 22.8, 0], [31.6, 22.8, 1.0], 0.04, blu); B(31.15, 22.75, 0.95, 31.65, 23.2, 1.0, yel); RB_([31.4, 23.9, 0.5], [0.22, 0.75, 0.03], [[1, 0, 0], [0, Math.cos(0.75), Math.sin(0.75)], [0, -Math.sin(0.75), Math.cos(0.75)]], red); }
    { O(); for (const x of [31.4, 32.9]) { CAP([x, 24.3, 0], [x, 24.65, 1.3], 0.035, red); CAP([x, 25.0, 0], [x, 24.65, 1.3], 0.035, red); } CAP([31.4, 24.65, 1.3], [32.9, 24.65, 1.3], 0.035, red); for (const x of [31.85, 32.45]) { CYL([x, 24.65, 0.45], [x, 24.65, 1.3], 0.008, mats.metalDk, NS); B(x - 0.13, 24.58, 0.4, x + 0.13, 24.72, 0.45, blu); } }
    { O(); B(32.2, 22.9, 0, 32.4, 23.1, 0.25, woodD); RB_([32.3, 23.0, 0.3], [0.6, 0.08, 0.02], [[Math.cos(0.15), 0, Math.sin(0.15)], [0, 1, 0], [-Math.sin(0.15), 0, Math.cos(0.15)]], yel); }
    for (const [n, x, y] of [['sakura0', 18.2, 22.4], ['sakura1', 21.6, 22.0], ['ftree1', 19.0, 30.4], ['ltree0', 17.2, 28.2], ['sakura0', 28.6, 31.2], ['ftree3', 33.4, 31.2], ['pine0', 33.4, 21.8], ['ltree2', 20.4, 31.0], ['sakura1', 27.8, 22.0], ['fbush0', 23.0, 24.6], ['fbush2', 27.4, 29.2], ['fbush1', 29.2, 24.9], ['fern0', 22.8, 25.3], ['fern1', 27.6, 25.2], ['gtree3', 31.6, 23.4], ['gtree1', 17.4, 24.8], ['gtree3', 25.2, 31.4], ['grockM', 22.0, 28.6], ['gbush', 29.8, 28.6], ['gbush2', 18.8, 27.0]]) SP(n, x, y);
  }
  /* ---------------------------------------------------------- the edges: beach, pier, boats, lighthouse, the western lake, forest bands */
  {
    const wood = M('pierWood', '#8a6a48'), woodD = M('pierWoodD', '#5e4630'), hullW = M('boatW', '#e9e3d4'), hullR = M('boatR', '#b8453a'), sail = M('sail', '#f4efe2'), lhW = M('lightW', '#f2ede2'), lhR = M('lightR', '#c2443a'), lamp_ = M('lightLamp', '#ffe9a8', { emit: true }), reed = M('reed', '#6d7f3e');
    /* the pier, from the beach avenue out over the water */
    O(); B(6.0, 32.6, 0.2, 7.0, 37.2, 0.28, wood); for (let y = 32.6; y < 37.2; y += 0.28) B(6.0, y, 0.28, 7.0, y + 0.03, 0.29, woodD, NS);
    for (let y = 33.2; y < 37.3; y += 1.0) for (const x of [6.05, 6.95]) CYL([x, y, -0.3], [x, y, 0.5], 0.06, woodD);
    O(); B(6.0, 33.0, 0.28, 6.04, 37.2, 0.62, woodD, NS); B(6.96, 33.0, 0.28, 7.0, 37.2, 0.62, woodD, NS);
    /* boats: tapered hulls with a bow, a painted trim, wooden decks; a sailboat, a fishing boat with a cabin, rowboats */
    const hullM = { w: hullW, r: hullR, b: M('boatB', '#3d6a9a'), g: M('boatG', '#4f7a5a') }, deck = M('boatDeck', '#b08a5a'), trimW = M('boatTrim', '#f3eee4');
    const boat = (x, y, L, Wt, H, m, dir = 1) => {
      const Wb = Wt * 0.45, k = (Wt - Wb) / H, s = 1.5;
      O('mat');
      const q = hullLocal([x, y, 0], [[dir, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 0, 1, H], [0, 0, -1, 0.12], [0, 1, -k, Wb], [0, -1, -k, Wb], [1, s, 0, L / 2], [1, -s, 0, L / 2], [-1, 0, 0, L / 2], [1, 0, -1.2, L / 2 - 0.1 + H * 0.4]], m);
      q.bc = [x, y, H / 2]; q.br = L * 0.6; put(q);
      B(x - L * 0.36 * dir - (dir < 0 ? L * 0.56 : 0) * 0, y - Wt * 0.55, H - 0.02, x + L * 0.18, y + Wt * 0.55, H + 0.01, deck, NS);
    };
    boat(11.4, 35.9, 2.4, 0.5, 0.34, hullW); CYL([11.3, 35.9, 0.34], [11.3, 35.9, 2.5], 0.035, woodD);
    { const q = hullLocal([11.32, 35.9, 0.5], AXZ, [[0, 1, 0, 0.02], [0, -1, 0, 0.02], [-1, 0, 0, 0], [0, 0, -1, 0], [0.9, 0, 0.44, 0.95]], sail); q.bc = [11.7, 35.9, 1.3]; q.br = 1.4; put(q); }
    { const q = hullLocal([11.28, 35.9, 0.7], AXZ, [[0, 1, 0, 0.02], [0, -1, 0, 0.02], [1, 0, 0, 0], [0, 0, -1, 0], [-0.9, 0, 0.6, 0.6]], sail); q.bc = [11.0, 35.9, 1.2]; q.br = 1.0; put(q); }
    boat(17.4, 35.4, 2.0, 0.55, 0.38, hullM.b, -1); O('mat'); B(17.3, 35.1, 0.38, 18.0, 35.7, 0.95, hullW); B(17.28, 35.15, 0.68, 17.3, 35.65, 0.88, mats.glass, NS); B(17.25, 35.05, 0.95, 18.05, 35.75, 1.02, hullR);
    CYL([16.7, 35.4, 0.38], [16.7, 35.4, 1.7], 0.03, woodD); CYL([16.7, 35.4, 1.6], [16.2, 35.4, 1.1], 0.015, woodD);
    boat(7.9, 34.9, 1.3, 0.34, 0.24, hullR); boat(5.2, 35.6, 1.2, 0.32, 0.22, hullM.g, -1);
    for (const [x, y] of [[7.6, 34.62], [8.15, 35.18]]) CYL([x, y, 0.24], [x + 0.35, y + (y < 34.9 ? -0.3 : 0.3), 0.08], 0.015, woodD);
    /* beach life: parasols, towels, a lifeguard chair */
    const para = [M('paraR', '#d0533e'), M('paraY', '#e8b84a'), M('paraB', '#3d7ab8')], towel = [M('towelA', '#5aa3c9'), M('towelB', '#e07a5f'), M('towelC', '#f2cc5c')];
    for (const [x, y, k] of [[-4.0, 33.5, 0], [1.6, 33.4, 1], [10.2, 33.5, 2], [21.6, 33.6, 0], [27.8, 33.4, 1], [-17.2, 33.5, 2]]) {
      O(); CYL([x, y, 0], [x, y, 1.25], 0.025, mats.pole);
      { const side = []; for (let a = 0; a < 8; a++) { const t = a / 8 * TAU + 0.2; side.push([Math.cos(t) * 0.32, Math.sin(t) * 0.32, 0.62, 0.62 * 0.32]); } const q = hullLocal([x, y, 0.98], AXZ, side.concat([[0, 0, -1, 0]]), para[k]); q.bc = [x, y, 1.1]; q.br = 0.7; put(q); }
      B(x + 0.25, y - 0.15, 0.0, x + 0.95, y + 0.25, 0.03, towel[k], NS);
    }
    { const x = -1.4, y = 33.6; O(); for (const [dx, dy] of [[-0.25, -0.2], [0.25, -0.2], [-0.25, 0.2], [0.25, 0.2]]) CYL([x + dx, y + dy, 0], [x + dx * 0.6, y + dy * 0.6, 1.3], 0.03, mats.white); B(x - 0.3, y - 0.25, 1.3, x + 0.3, y + 0.25, 1.36, hullW); B(x - 0.3, y + 0.22, 1.36, x + 0.3, y + 0.25, 1.75, hullR, NS); }
    /* lighthouse on the beach */
    { const lx = -9.6, ly = 33.7; O(); CYL([lx, ly, 0], [lx, ly, 0.25], 0.85, mats.found); for (let k = 0; k < 5; k++) CONE([lx, ly, 0.25 + k * 0.62], [lx, ly, 0.87 + k * 0.62], 0.6 - k * 0.04, 0.56 - k * 0.04, k % 2 ? lhR : lhW); CYL([lx, ly, 3.35], [lx, ly, 3.75], 0.32, lamp_); CYL([lx, ly, 3.33], [lx, ly, 3.37], 0.5, mats.metalDk); CONE([lx, ly, 3.75], [lx, ly, 4.15], 0.42, 0.04, lhR); }
    /* reeds round the lake */
    for (let k = 0; k < 22; k++) { const a = k / 22 * TAU, x = -32.4 + Math.cos(a) * 2.0, y = 8 + Math.sin(a) * 1.22 * 4.45; if (h2(k, 3, 41) < 0.4) continue; O(); for (let j = 0; j < 3; j++) CYL([x + j * 0.06, y + j * 0.04, 0], [x + j * 0.06 + 0.03, y + j * 0.04, 0.4 + j * 0.1], 0.015, reed, NS); }
    /* forest bands: west and east of the city, thick enough to read as "the end of the map" */
    for (let k = 0; k < 140; k++) {
      const west = k % 2 === 0, x = west ? -33.6 + h2(k, 1, 42) * 3.2 : 34.6 + h2(k, 2, 42) * 1.6, y = -12 + h2(k, 3, 42) * 44;
      if (west && Math.hypot((x + 32.4) / 2.3, (y - 8) / 5.6) < 1) continue;
      if (y > 31.8) continue;
      SP(['pine0', 'ftree2', 'pine1', 'ftree5', 'ltree1', 'ftree0'][k % 6], x, y);
    }
  }
  /* ---------------------------------------------------------- mountain range along the north edge (scenery only, nobody walks there) */
  {
    const rock = M('rock', '#857d72'), rockB = M('rockB', '#6f6a63'), snow = M('snow', '#eef1f4'), moss = M('mossRock', '#6d7a55');
    /* a faceted peak: an n-sided pyramid; the snow cap is the same pyramid nudged outward above the snow line */
    const peak = (x, y, r, H, n, rot, m, snowK) => {
      O('mat');
      const side = [];
      for (let k = 0; k < n; k++) { const a = rot + k / n * TAU; side.push([Math.cos(a) * H, Math.sin(a) * H, r, r * H]); }
      const p = hullLocal([x, y, 0], AXZ, side.concat([[0, 0, -1, 0]]), m); p.bc = [x, y, H * 0.45]; p.br = Math.max(H, r) * 1.02; put(p);
      if (snowK) {
        const cap = side.map(([a, b, c, d]) => [a, b, c, d + 0.05 * Math.hypot(a, b, c)]).concat([[0, 0, -1, -H * snowK]]);
        const q = hullLocal([x, y, 0], AXZ, cap, snow); q.bc = [x, y, H * (0.5 + snowK / 2)]; q.br = Math.max(H * (1 - snowK), r * (1 - snowK)) * 1.2 + 0.1; put(q);
      }
    };
    const ridge = [];
    for (const [row, oy, k] of [[0, -17.6, 1], [1, -15.2, 0.62]]) {
      for (let x = -33.5 + row * 1.2; x <= 35; x += 2.5) ridge.push([x + h2(x * 10 | 0, 1 + row, 31) * 1.0, oy + h2(x * 10 | 0, 2 + row, 31) * 1.2, k]);
      for (let y = -15 + row * 1.4; y <= 2; y += 2.6) ridge.push([oy - 15.4 + h2(3 + row, y * 10 | 0, 31) * 1.0, y + h2(4, y * 10 | 0, 31) * 1.0, k * (1 - Math.max(0, y + 4) / 14)]);
    }
    ridge.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]));
    ROCK_MATS.add(rock); ROCK_MATS.add(rockB); ROCK_MATS.add(moss);
    for (const [x, y, k] of ridge) {
      if (k < 0.25) continue;
      const corner = Math.max(0, 1 - Math.hypot(x + 33, y + 19) / 40);                 /* taller toward the top corner */
      const H = (2.6 + corner * 3.2 + h2(x * 3 | 0, y * 3 | 0, 33) * 1.6) * k, r = H * (0.7 + h2(x * 3 | 0, y * 3 | 0, 34) * 0.2);
      peak(x, y, r, H, 6 + (h2(x * 3 | 0, y * 3 | 0, 35) * 3 | 0), h2(x * 3 | 0, y * 3 | 0, 36) * TAU, h2(x * 3 | 0, y * 3 | 0, 37) < 0.5 ? rock : rockB, H > 4.6 ? 0.7 : 0);
    }
    /* foothills in front of the range, mossy */
    for (let k = 0; k < 18; k++) {
      const t = k / 17, onTop = k % 3 !== 2;
      const x = onTop ? -30 + t * 64 : -30.4 - h2(k, 5, 38) * 0.6, y = onTop ? -13.6 - h2(k, 6, 38) * 0.6 : -12 + t * 40;
      if (!onTop && y > 2) continue;
      const H = 1.4 + h2(k, 7, 38) * 1.3; peak(x, y, H * 1.15, H, 6, h2(k, 8, 38) * TAU, moss, 0);
    }
    for (let k = 0; k < 34; k++) { const x = -31 + h2(k, 1, 39) * 66, y = -12.9 - h2(k, 2, 39) * 1.2; SP(k % 3 ? 'pine' + (k % 2) : 'ftree' + (k % 6), x, y); }
  }
  /* second pack: mixed tree species, ferns and stumps south of the refuge, a few street extras */
  for (const [n, x, y] of [['fern0', 27.2, 17.8], ['fern1', 29.9, 16.8], ['stump', 25.4, 16.6], ['stump', 33.2, 17.8], ['fbush1', 31.8, 18.5], ['fbush2', 24.6, 18.4], ['rubble', 28.6, 18.2],
    ['ftree1', 24.9, 17.6], ['ftree4', 32.6, 16.6], ['ltree2', 33.9, 18.8], ['ftree2', 23.6, 19.6], ['pine0', 31.3, 19.5], ['pine1', 25.9, 19.4], ['ftree0', 28.4, 20.4], ['ltree0', 30.2, 21.6],
    ['billboard', 21.6, 4.4], ['billboard', 5.2, 11.3], ['dish', -7.2, 3.2], ['chest', 26.75, 5.05]]) SP(n, x, y);
  for (let k = 0; k < 14; k++) SP(['fern0', 'fern1', 'fbush0', 'pine0', 'stump', 'fbush3', 'ltree1'][k % 7], k % 2 ? 23.8 + h2(k, 21, 5) * 11.5 : 35.0 + h2(k, 22, 5) * 1.4, k % 2 ? 0.3 + h2(k, 23, 5) * 2.2 : 1 + h2(k, 24, 5) * 14.5);
  return { prims, layers, winGlow, sprites };
}

/* ====================================================================
   SECOND SCENARIO (first pass) - the forest ruins behind the portal.
   Screen-up is (-1,-1): the hero arrives through the portal at the bottom,
   crosses the fountain plaza and reaches the temple at the top.
   ==================================================================== */
/* the layout is drawn on a small design grid and stretched around the plaza, so monuments keep breathing room */
const FS = (x, y) => [19 + (x - 13) * 1.7, 17 + (y - 11) * 1.7];
const FOREST = { portal: FS(18.2, 16.2), plaza: FS(13, 11), temple: FS(8.2, 6.2), gazebo: FS(8.6, 15.2), obelisk: FS(17.6, 6.6) };
const FPATHS = [[[18.9, 16.9], [15.6, 13.6]], [[10.9, 8.9], [9.6, 7.6]], [[10.3, 12.1], [9.6, 14.2]], [[15.3, 9.2], [17.2, 7.2]]].map(P => P.map(p => FS(p[0], p[1])));
const FPATHS_W = [[[28.9, 26.8], [24.6, 22.2]], [[28.9, 26.8], [31.4, 27.2]]];
let FPATH_IX = null;
function forestPathD(x, y) { return (FPATH_IX ||= segIndex(FPATHS.concat(FPATHS_W), 1.9))(x, y); }
const FGP = { floor: ['#587a48', '#4a6a3f', '#3d5936'].map(packHex), deep: ['#456540', '#3b5838', '#314b31'].map(packHex), moss: ['#7d8f5c', '#6d7f52', '#5c6c47'].map(packHex), flag: ['#b3ab93', '#a39b85', '#8d8673'].map(packHex), flagJ: packHex('#77725f') };
function forestGround(x, y) {
  { const k = kingdomGround(x, y); if (k) return k; }
  const cx = Math.floor(x * 8), cy = Math.floor(y * 8);
  const n = h2(cx, cy, 7), n2 = h2(Math.floor(x * 3), Math.floor(y * 3), 3);
  const tone = n < 0.12 ? 0 : n > 0.86 ? 2 : 1;
  const pr = Math.hypot(x - FOREST.plaza[0], y - FOREST.plaza[1]);
  if (pr < 5.6 + (n2 - 0.5) * 0.25) {
    /* round flagstone plaza: rings and radial joints, moss in the cracks */
    const ring = pr / 0.7, ang = Math.atan2(y - FOREST.plaza[1], x - FOREST.plaza[0]), seg = ang / TAU * Math.max(6, Math.floor(ring) * 6 + 6) + (Math.floor(ring) % 2) * 0.5;
    if (ring - Math.floor(ring) < 0.09 || seg - Math.floor(seg) < 0.06) return h2(Math.floor(x * 2), Math.floor(y * 2), 8) < 0.45 ? FGP.moss[1] : FGP.flagJ;
    if (h2(Math.floor(ring), Math.floor(seg), 6) < 0.14) return FGP.moss[tone];
    return FGP.flag[h2(Math.floor(ring), Math.floor(seg), 2) < 0.3 && tone === 1 ? 2 : tone];
  }
  const pd = forestPathD(x, y) + (n2 - 0.5) * 0.3;
  if (pd < 0.42) return GPK.dirt[tone];
  if (pd < 0.55 && tone !== 1) return GPK.dirt[1];
  const blade = h2(cx, Math.floor(y * 16), 11);
  const deep = h2(Math.floor(x * 0.9 + 3), Math.floor(y * 0.9 + 7), 5) < 0.45 || x < 2.5 || y < 2.5 || x > 35.5 || y > 31.5;
  const P = deep ? FGP.deep : FGP.floor;
  if (blade > 0.94) return P[0];
  if (blade < 0.07) return P[2];
  return P[n2 > 0.7 ? 2 : 1];
}
function buildForestEnv() {
  const sprites = [], SP = (name, x, y) => sprites.push({ name, x, y });
  const F = FOREST, [px, py] = F.plaza;
  SP('fountain', px + 1.9, py + 1.9); SP('temple', F.temple[0] + 2.2, F.temple[1] + 2.2); SP('gazebo', F.gazebo[0] + 1.2, F.gazebo[1] + 1.2); SP('obelisk', F.obelisk[0], F.obelisk[1]);
  for (const [n, x, y] of [['statueL', 9.3, 9.7], ['statueR', 11.7, 7.3], ['pillar', 20.2, 14.2], ['pillar', 16.2, 18.2], ['column', 12.2, 15.3], ['rubble', 16.6, 10.2], ['wallBroken', 6.2, 8.4], ['wallLow', 10.6, 4.9], ['wallLow', 5.6, 10.3], ['shrine', 15.4, 5.9], ['pedestal', 6.4, 13.2],
    ['chest', 10.4, 6.9], ['armor', 7.4, 8.1], ['dais', 17.3, 7.7], ['slabA', 13.9, 14.9], ['slabB', 11.2, 13.9], ['stoneA', 16.9, 8.4], ['stoneB', 9.1, 13.1], ['stoneC', 10.2, 13.3], ['stoneA', 19.9, 14.4], ['stoneC', 16.4, 15.9],
    ['spireA', 20.9, 12.1], ['spireB', 4.6, 15.4], ['spireA', 13.4, 3.4], ['spireB', 21.4, 17.9], ['rubble', 7.2, 11.6], ['column', 19.4, 9.4], ['stump', 15.2, 16.9], ['stump', 6.6, 6.1], ['fern0', 12.3, 6.6], ['fern1', 9.0, 11.4], ['fern0', 16.2, 13.9], ['fern1', 20.4, 16.6]]) SP(n, ...FS(x, y));
  /* the forest itself: thick at the edges, thinner toward the ruins, never on a path or a monument */
  const keep = [[px, py, 7], [F.temple[0] + 0.6, F.temple[1] + 0.6, 5], [F.gazebo[0], F.gazebo[1], 3.4], [F.obelisk[0], F.obelisk[1], 2.4], [30.6, 28.0, 5.8], [34.2, 30.6, 3.6], [...FS(10.5, 8.5), 3.6]];
  let placed = 0;
  const Mp = MAPS.forest;
  for (let k = 0; k < 16000 && placed < 1500; k++) {
    const x = Mp.x0 + 0.6 + h2(k, 31, 2) * (Mp.x1 - Mp.x0 - 1.2), y = Mp.y0 + 0.6 + h2(k, 32, 2) * (Mp.y1 - Mp.y0 - 1.2);
    if (forestPathD(x, y) < 1.7 || keep.some(([a, b, r]) => Math.hypot(x - a, y - b) < r) || kingdomNoTree(x, y)) continue;
    const edge = Math.min(x - Mp.x0, y - Mp.y0, Mp.x1 - x, Mp.y1 - y), dens = edge < 4 ? 0.95 : edge < 8 ? 0.6 : 0.36;
    if (h2(k, 33, 2) > dens) continue;
    const r = h2(k, 34, 2);
    SP(r < 0.4 ? 'ftree' + (k % 6) : r < 0.5 ? 'gtree' + (k % 3 + 1) : r < 0.57 ? 'foak' + (k % 3 + 1) : r < 0.64 ? 'ltree' + (k % 3) : r < 0.7 ? 'pine' + (k % 2) : r < 0.75 ? ['fpine', 'ppine', 'poak'][k % 3] : r < 0.84 ? 'fbush' + (k % 4) : r < 0.9 ? ['gbush', 'gbush2', 'fbush1', 'fbush2'][k % 4] : r < 0.95 ? 'fern' + (k % 2) : ['stump', 'frock1', 'frock2', 'grockM'][k % 4], x, y);
    placed++;
  }
  for (let k = 0; k < 600; k++) { const x = Mp.x0 + 1 + h2(k, 41, 6) * (Mp.x1 - Mp.x0 - 2), y = Mp.y0 + 1 + h2(k, 42, 6) * (Mp.y1 - Mp.y0 - 2); if (Math.hypot(x - px, y - py) > 6 && forestPathD(x, y) > 0.7 && !kingdomNoTree(x, y)) SP('grass' + (k % 6), x, y); }
  sprites.sort((a, b) => (a.x + a.y) - (b.x + b.y));
  PAD_SPR = sprites; PAD_GRID = null;
  /* the survivors' base camp: two tents, a fire ring, log seats, crates, a banner and a short palisade */
  const prims = [];
  const P = (p, mode = 'mat') => { const obj = ENV_OBJ++; OBJ_LINE.set(obj, mode); p.obj = obj; p.part = newPart(); p.layer = false; if (p.br === undefined) bound(p); prims.push(p); return p; };
  buildKingdom(P, SP);
  const canvas = M('tentA', '#9a8a5c'), canvasD = M('tentB', '#6f6242'), log_ = M('logW', '#6e4a2a'), crate = M('crateW', '#a8784a'), stone = M('ringS', '#8a8378'), flag = M('flagSig', '#7a1f3c'), pole = M('poleW', '#5a3d24');
  for (const [x, y, a] of CAMP.tents) {
    const L = 1.25, Wd = 1.15, H = 0.95, ax = [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
    const t = hullLocal([x, y, 0], ax, [[0, H, Wd / 2, H * Wd / 2], [0, -H, Wd / 2, H * Wd / 2], [1, 0, 0, L / 2], [-1, 0, 0, L / 2], [0, 0, -1, 0]], canvas); t.bc = [x, y, H / 2]; t.br = 1.05; P(t);
    P(P_box([x + ax[0][0] * (L / 2 + 0.01), y + ax[0][1] * (L / 2 + 0.01), 0.25], [0.01, 0.16, 0.25], ax, canvasD));
  }
  const [fx, fy] = CAMP.fire;
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; P(P_sph([fx + Math.cos(a) * 0.32, fy + Math.sin(a) * 0.32, 0.04], 0.08, stone)); }
  for (const [dx, dy, a] of [[-0.95, 0.15, 0.2], [0.2, 1.0, 1.6]]) P(P_cyl([fx + dx - Math.cos(a) * 0.4, fy + dy - Math.sin(a) * 0.4, 0.12], [fx + dx + Math.cos(a) * 0.4, fy + dy + Math.sin(a) * 0.4, 0.12], 0.12, log_));
  for (const [x, y, z] of [[31.6, 29.0, 0.2], [32.05, 29.1, 0.2], [31.8, 29.05, 0.6]]) P(P_box([x, y, z], [0.2, 0.2, 0.2], null, crate));
  P(P_cyl([32.7, 27.5, 0], [32.7, 27.5, 1.9], 0.04, pole)); P(P_box([32.7, 27.85, 1.6], [0.02, 0.33, 0.24], null, flag));
  for (let k = 0; k < 9; k++) { const x = 33.2 + k * 0.32, y = 32.4 - Math.abs(k - 4) * 0.12; P(P_cyl([x, y, 0], [x, y, 0.55 + (k % 2) * 0.12], 0.07, log_)); }
  for (let k = 0; k < 7; k++) { const x = 32.6, y = 28.4 + k * 0.32 ; P(P_cyl([x, y, 0], [x, y, 0.5 + (k % 2) * 0.12], 0.07, log_)); }
  return { prims, layers: [], winGlow: [], sprites };
}

/* ---------------------------------------------------------------- shadow grid */
function makeShadowGrid(prims) {
  const gx0 = Math.floor(MAP.x0 - 3), gy0 = Math.floor(MAP.y0 - 3), W = Math.ceil(MAP.x1 - MAP.x0 + 7), H = Math.ceil(MAP.y1 - MAP.y0 + 7);
  const cells = Array.from({ length: W * H }, () => []);
  const lx = LIGHT[0] / LIGHT[2], ly = LIGHT[1] / LIGHT[2];
  for (const p of prims) {
    if (p.noShadow) continue;
    const top = p.bc[2] + p.br;
    const ax = p.bc[0], ay = p.bc[1], bx = ax - lx * top, by = ay - ly * top;
    const x0 = Math.floor(Math.min(ax, bx) - p.br - gx0), x1 = Math.floor(Math.max(ax, bx) + p.br - gx0);
    const y0 = Math.floor(Math.min(ay, by) - p.br - gy0), y1 = Math.floor(Math.max(ay, by) + p.br - gy0);
    for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
      const cx = x + gx0 + 0.5, cy = y + gy0 + 0.5;
      if (distSeg2(cx, cy, ax, ay, bx, by) < p.br + 0.75) cells[y * W + x].push(p);
    }
  }
  return (x, y, z, self) => {
    const cx = Math.floor(x - gx0), cy = Math.floor(y - gy0);
    if (cx < 0 || cy < 0 || cx >= W || cy >= H) return false;
    const c = cells[cy * W + cx];
    return c.length ? occluded(c, x, y, z, self) : false;
  };
}

/* ---------------------------------------------------------------- static render (async, with progress)
   base: ground + small scenery; layers: one buffer per tall building;
   comp: base + layers at their current see-through level. */
const tick0 = () => new Promise(r => setTimeout(r, 0));
async function buildStaticAsync(a, onProgress) {
  const env = buildEnv();
  const warp = SCENE === 'city';
  if (warp) {
    /* one rigid shift per object, taken at the object's centre */
    const groups = new Map();
    for (const p of env.prims) { if (p.br === undefined) bound(p); const g = groups.get(p.obj) || [0, 0, 0]; g[0] += p.bc[0]; g[1] += p.bc[1]; g[2]++; groups.set(p.obj, g); }
    const d = new Map(); for (const [o, g] of groups) { const x = g[0] / g[2], y = g[1] / g[2], w = warpXY(x, y); d.set(o, [w[0] - x, w[1] - y]); }
    env.prims = env.prims.map(p => { const s = d.get(p.obj); return s ? shiftPrim(p, s[0], s[1]) : p; });
  }
  const cam0 = makeCam(a, 0, 0); cam0.warp = warp;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const [x, y] of [[MAP.x0, MAP.y0], [MAP.x1, MAP.y0], [MAP.x0, MAP.y1], [MAP.x1, MAP.y1]]) {
    const [px, py] = proj(cam0, x, y, 0); const [, py2] = proj(cam0, x, y, MAP.zt || 5);
    minX = Math.min(minX, px); maxX = Math.max(maxX, px); minY = Math.min(minY, py, py2); maxY = Math.max(maxY, py);
  }
  const W = Math.ceil(maxX - minX), H = Math.ceil(maxY - minY);
  const cam = makeCam(a, -Math.floor(minX), -Math.floor(minY)); cam.warp = warp;
  const base = new RB(W, H);
  const shadow = makeShadowGrid(env.prims);
  const groundM = M('ground', '#5c7446');
  /* ground */
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const X = (px + 0.5 - cam.ox) / cam.P, Y = (py + 0.5 - cam.oy) / cam.P;
      const ox = X * CR[0] - Y * CU[0] + D0 * CB[0], oy = X * CR[1] - Y * CU[1] + D0 * CB[1], oz = -Y * CU[2] + D0 * CB[2];
      const t = -oz / RDZ;
      const x = ox + t * RDX, y = oy + t * RDY;
      const i = py * W + px;
      let c = warp ? groundAt(...unwarpXY(x, y)) : groundAt(x, y);
      if (shadow(x, y, 0.002, null)) c = shadowPack(c);
      base.col[i] = c; base.dep[i] = D0 - t; base.part[i] = -1; base.obj[i] = -1; base.mat[i] = groundM;
    }
    if (py % 60 === 0) { onProgress && onProgress(0.05 + 0.45 * py / H); await tick0(); }
  }
  /* small scenery into the base */
  const small = env.prims.filter(p => !p.layer), tall = env.prims.filter(p => p.layer);
  for (let k = 0; k < small.length; k++) { rasterPrim(base, cam, small[k], null, shadow); if (k % 150 === 0) { onProgress && onProgress(0.5 + 0.2 * k / small.length); await tick0(); } }
  /* rock texture: strata and grit so the big mountain faces are not flat */
  if (ROCK_MATS.size) for (let i = 0; i < W * H; i++) {
    if (!ROCK_MATS.has(base.mat[i])) continue;
    const px = i % W, py = (i / W) | 0, c = base.col[i];
    const n = h2(px >> 1, py >> 1, 51), st = Math.sin((px * 0.18 + py * 0.9) * 0.55 + h2(px >> 3, py >> 3, 52) * 2.2);
    const k = n < 0.08 ? 0.82 : n > 0.95 ? 1.1 : st > 0.86 ? 0.88 : 1;
    if (k !== 1) base.col[i] = packRGB(Math.min(255, (c & 255) * k) | 0, Math.min(255, ((c >> 8) & 255) * k) | 0, Math.min(255, ((c >> 16) & 255) * k) | 0);
  }
  /* earth walls and grass tops in the style of the grass-block tileset: per screen column the wall texture hangs from the top edge */
  if ((CLIFF_MATS.size || GRASSTOP_MATS.size) && typeof CLIFF_TEX !== 'undefined') {
    const lum = c => (c & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + ((c >> 16) & 255) * 0.11;
    const scale = (c, k) => packRGB(Math.min(255, (c & 255) * k) | 0, Math.min(255, ((c >> 8) & 255) * k) | 0, Math.min(255, ((c >> 16) & 255) * k) | 0);
    const lc = [], lt = [];
    for (let i = 0; i < W * H; i++) { if (CLIFF_MATS.has(base.mat[i])) lc.push(lum(base.col[i])); else if (GRASSTOP_MATS.has(base.mat[i])) lt.push(lum(base.col[i])); }
    lc.sort((a, b) => a - b); lt.sort((a, b) => a - b);
    const q = (a, f) => a.length ? a[Math.min(a.length - 1, (a.length * f) | 0)] : 1;
    const thr = (q(lc, 0.05) + q(lc, 0.95)) / 2, hi = lc.filter(v => v > thr), lo = lc.filter(v => v <= thr), refHi = q(hi, 0.7) || 1, refLo = q(lo, 0.7) || 1, refTop = q(lt, 0.7) || 1;
    const TL = CLIFF_TEX.L, TR = CLIFF_TEX.R, TG = CLIFF_TEX.G;
    for (let px = 0; px < W; px++) {
      let top = -1;
      for (let py = 0; py < H; py++) {
        const i = py * W + px, m = base.mat[i];
        if (GRASSTOP_MATS.has(m)) {
          const fa = (((py / 8 + px / 16) / 2) % 1 + 1) % 1, fb = (((py / 8 - px / 16) / 2) % 1 + 1) % 1;
          const ga = 0.18 + 0.64 * fa, gb = 0.18 + 0.64 * fb;  /* stay inside the block's top so the tile edges do not draw a grid */
          const c = TG[Math.min(15, (8 * (ga + gb)) | 0)][Math.min(31, (16 + 16 * (ga - gb)) | 0)] || TG[8][16];
          base.col[i] = scale(c, Math.min(1.15, lum(base.col[i]) / refTop)); top = -1; continue;
        }
        if (!CLIFF_MATS.has(m)) { top = -1; continue; }
        if (top < 0) top = py;
        const L = lum(base.col[i]), bright = L > thr, T = bright ? TL : TR;
        const blk = (h2((px >> 4), (top * 2 - px) >> 5, 61) * 3) | 0;
        let v = py - top; if (v >= 17) v = 6 + (v - 17) % 11;
        base.col[i] = scale(T[blk * 16 + (px & 15)][v], Math.min(1.2, L / (bright ? refHi : refLo)));
      }
    }
  }
  outlinePass(base, 0, 0, W - 1, H - 1);
  if (ATLAS.props) { for (const sp of env.sprites) if (PROP_FLAT.test(sp.name)) blitProp(base, cam, sp.name, sp.x, sp.y); for (const sp of env.sprites) if (!PROP_FLAT.test(sp.name)) blitProp(base, cam, sp.name, sp.x, sp.y); }
  await tick0();
  /* layers */
  const layers = [];
  for (let n = 0; n < env.layers.length; n++) {
    const Ld = env.layers[n];
    const ps = tall.filter(p => p.obj === Ld.obj);
    if (!ps.length) continue;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of ps) { const [sx, sy] = projRaw(cam, p.bc[0], p.bc[1], p.bc[2]); const r = p.br * cam.P + 2; x0 = Math.min(x0, sx - r); y0 = Math.min(y0, sy - r); x1 = Math.max(x1, sx + r); y1 = Math.max(y1, sy + r); }
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(W - 1, Math.ceil(x1)); y1 = Math.min(H - 1, Math.ceil(y1));
    const lw = x1 - x0 + 1, lh = y1 - y0 + 1;
    const lrb = new RB(lw, lh);
    const lcam = makeCam(a, cam.ox - x0, cam.oy - y0);
    for (const p of ps) rasterPrim(lrb, lcam, p, null, shadow);
    const before = lrb.col.slice();
    outlinePass(lrb, 0, 0, lw - 1, lh - 1);
    /* silhouette pixels drawn on empty space get the depth of the building next to them */
    const line = new Uint8Array(lw * lh);
    for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
      const i = y * lw + x;
      if (lrb.col[i] !== before[i]) line[i] = 1;
      if (lrb.part[i] === -2 && lrb.col[i] !== 0) {
        let bd = -1e9, bj = -1;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= lw || Y >= lh) continue; const j = Y * lw + X; if (lrb.part[j] >= 0 && lrb.dep[j] > bd) { bd = lrb.dep[j]; bj = j; } }
        if (bj >= 0) { lrb.dep[i] = bd - 0.001; lrb.part[i] = -3; lrb.obj[i] = Ld.obj; lrb.mat[i] = lrb.mat[bj]; } else lrb.col[i] = 0;
      }
    }
    layers.push({ obj: Ld.obj, name: Ld.name, x0, y0, x1, y1, rb: lrb, line, fade: 0, target: 0 });
    if (n % 3 === 0) { onProgress && onProgress(0.72 + 0.23 * n / env.layers.length); await tick0(); }
  }
  const comp = new RB(W, H);
  comp.copyFrom(base);
  for (const L of layers) mergeLayer(comp, L, 0, 0, W - 1, H - 1);
  onProgress && onProgress(1);
  return { rb: comp, base, layers, cam, W, H, env, shadow };
}
/* merge one layer into comp inside a rect, with its see-through level (0 solid, 1 half, 2 quarter) */
function mergeLayer(comp, L, rx0, ry0, rx1, ry1) {
  const x0 = Math.max(L.x0, rx0), y0 = Math.max(L.y0, ry0), x1 = Math.min(L.x1, rx1), y1 = Math.min(L.y1, ry1);
  const lw = L.rb.w, W = comp.w, f = L.fade;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const li = (y - L.y0) * lw + (x - L.x0);
    const part = L.rb.part[li];
    if (part === -2) continue;
    if (f === 1 && ((x + y) & 1) && !L.line[li]) continue;
    if (f === 2 && !(((x & 1) === 0 && (y & 1) === 0)) && !L.line[li]) continue;
    if (f === 2 && L.line[li] && ((x + y) & 1)) continue;
    const i = y * W + x;
    if (L.rb.dep[li] <= comp.dep[i]) continue;
    comp.col[i] = L.rb.col[li]; comp.dep[i] = L.rb.dep[li]; comp.part[i] = part; comp.mat[i] = L.rb.mat[li]; comp.obj[i] = L.rb.obj[li];
  }
}
/* rebuild comp in a rect from the base and every layer touching it */
function recompose(S, x0, y0, x1, y1) {
  S.rb.copyFrom(S.base, x0, y0, x1, y1);
  for (const L of S.layers) if (L.x1 >= x0 && L.x0 <= x1 && L.y1 >= y0 && L.y0 <= y1) mergeLayer(S.rb, L, x0, y0, x1, y1);
}
