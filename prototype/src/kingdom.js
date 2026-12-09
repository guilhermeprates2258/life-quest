'use strict';
/* =====================================================================
   THE KINGDOM (Ruins map, west side)
   · a raised plateau ("um nível acima") with the castle keep, cottages,
     a windmill and a well, reached by two stone stairways
   · the walled town below it: open-air market with stalls, the
     blacksmith's forge (click to go in), houses, a gate with guards
   · a river with a stone bridge, the battlefield north of the plateau,
     the soldiers' war camp
   · the goblin village to the west: palisade, huts, towers, a bonfire
     and its army
   · sea to the south, a lake to the east, forest everywhere else
   ===================================================================== */
const KG = {
  castle: { x0: -11.8, y0: 4.8, x1: -7.8, y1: 8.8 },
  camp: { x0: -10.4, y0: -10.8, x1: 4.6, y1: -5.6 },
  plat: { x0: -12.5, y0: 4, x1: 4.5, y1: 15.5, z: 1.1 },
  stS: { x0: -1.6, x1: -0.4, y0: 15.5, y1: 17.3 },     /* stairs down to the town */
  stN: { x0: -6.6, x1: -5.4, y0: 2.2, y1: 4 },         /* stairs down to the battlefield */
  /* the town doubled across the river to the west, with a port on the sea (owner, 2026-12-08, part 13) */
  town: { x0: -29.5, y0: 17.3, x1: 4.5, y1: 35 },
  plaza2: { x0: -26.2, y0: 21.6, x1: -23.4, y1: 28.0 },
  streetY: 28.9, streetX: -22.6,
  /* the magic school behind the mountains, reached by a pass (owner, 2026-12-08, part 13) */
  school: { x0: 5.0, y0: -39.0, x1: 18.6, y1: -29.6, z: 0.9, gate: [11.6, -29.6] },
  slake: { c: [1.4, -31.6], rx: 3.2, ry: 4.4 },
  passX: 10.9,
  gate: [4.5, 26.2],
  market: { x0: -7.4, y0: 20.9, x1: 3.0, y1: 30.4 },
  forge: { x0: -11.6, y0: 25.8, x1: -9.4, y1: 28.4, door: [-9.05, 27.6] },   /* moved to face the market square (owner, 2026-12-08, part 11) */
  bridgeY: 1.0,
  gob: { c: [28.6, -4.6], r: 6.2, gate: [22.0, -4.6] },
  /* the farms, four times larger and stretching back to the west, with a windmill in the middle (owner, 2026-12-08, part 11) */
  farm: { x0: -59.2, y0: -11.4, x1: -17.8, y1: 14.4 },
  mill: [-38.5, 1.5],
  field: { x0: -14, y0: -11, x1: 3, y1: 3.4 },
  lake: { c: [35.4, 5.0], rx: 2.2, ry: 3.4 },
  seaY: 39.6,
};
/* the goblin villages (owner, 2026-12-08, part 11): the green one marches on the kingdom in the wars; the red and the
   shadow ones lie beyond it to the east, one after the other (part 13: "deveriam ficar perto da aldeia de goblins e ser
   meio como um ecosistema ali de cidades goblin"), and are harder and the hero challenges them only while up to date with the week */
const GOB_VILLAGES = [
  { id: 'verde', name: 'Vila goblin', c: KG.gob.c, r: KG.gob.r, gateA: Math.PI, tint: null, cloth: ['#5f7d3a', '#4c6630', '#c9d58a'], lvl: 1 },
  { id: 'rubra', name: 'Vila Rubra', c: [44.5, -4.6], r: 6.2, gateA: Math.PI, tint: 'r', cloth: ['#8a2f2a', '#6a2420', '#e8b0a0'], lvl: 2, win: 0.6, need: 18, coins: [40, 70], drop: { raro: 0.7, lendario: 0.25, unico: 0.05 }, extra: 0.25 },
  { id: 'sombria', name: 'Vila Sombria', c: [51.0, 9.0], r: 6.2, gateA: Math.PI, tint: 'b', cloth: ['#4a3a6a', '#372b52', '#c3b0e8'], lvl: 3, win: 0.4, need: 28, coins: [80, 130], drop: { raro: 0.35, lendario: 0.5, unico: 0.15 }, extra: 0.45 },
];
const riverX = y => -15.5 + 1.4 * Math.sin(y * 0.21);
const inBox = (x, y, b) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
/* ground height for anything that walks or stands in the Ruins (the plateau and its stairs) */
function zAt(x, y) {
  if (SCENE !== 'forest') return 0;
  const P = KG.plat;
  if (inBox(x, y, P)) return P.z;
  if (inBox(x, y, KG.stS)) return P.z * (KG.stS.y1 - y) / (KG.stS.y1 - KG.stS.y0);
  if (inBox(x, y, KG.stN)) return P.z * (y - KG.stN.y0) / (KG.stN.y1 - KG.stN.y0);
  const Sc = KG.school;
  if (inBox(x, y, Sc)) return Sc.z;
  if (x > Sc.gate[0] - 0.6 && x < Sc.gate[0] + 0.6 && y > Sc.y1 && y < Sc.y1 + 1.4) return Sc.z * (Sc.y1 + 1.4 - y) / 1.4;
  return 0;
}
const KPATHS = [[[23.4, 21.4], [14.5, 19.2]], [[14.5, 19.2], [8.2, 24.6]], [[8.2, 24.6], [4.6, 26.2]], [[4.6, 26.2], [1.6, 26.0]],
  [[-1.0, 17.3], [-1.6, 22.0]], [[-5.6, 28.4], [-8.2, 27.6]], [[-6, 2.2], [-6, -1]], [[-13.3, 1.0], [-6, 0.4]], [[-17.3, 1.0], [-18.4, 0.4]], [[-18.4, 0.4], [-35.0, 1.4]], [[-42.0, 1.6], [-58.4, 2.0]], [[22.0, -4.6], [12.0, -2.6]], [[12.0, -2.6], [4.0, -1.2]], [[8.2, 24.6], [10.2, 13.6]], [[-6, -1], [-1, -7.5]],
  /* the west district: main street over the river, the north-south street from the farm gate to the port */
  [[-7.4, 28.9], [-28.4, 28.9]], [[-22.6, 17.3], [-22.6, 37.4]], [[-22.6, 17.3], [-17.0, 15.6]], [[-17.0, 15.6], [-17.0, 1.6]],
  /* the goblin trail from the green village to the red and the shadow ones */
  [[22.0, -4.6], [22.4, -11.6]], [[22.4, -11.6], [36.4, -11.6]], [[36.4, -11.6], [38.3, -4.6]], [[38.3, -4.6], [40.6, 3.6]], [[40.6, 3.6], [44.8, 9.0]],
  /* the mountain pass to the school */
  [[12.0, -2.6], [11.4, -12.0]], [[11.4, -12.0], [10.9, -24.6]], [[10.9, -24.6], [11.6, -28.2]]];
let KPATH_IX = null;
const kpathD = (x, y) => (KPATH_IX ||= segIndex(KPATHS, 1.6))(x, y);
/* trees stay out of all of this */
function kingdomNoTree(x, y) {
  if (x > -13.4 && x < 5.6 && y > 3.0 && y < 35.8) return true;
  if (inBox(x, y, { x0: KG.town.x0 - 1.1, y0: KG.town.y0 - 1.1, x1: -12, y1: KG.town.y1 + 0.8 })) return true;
  if (inBox(x, y, { x0: -29.6, y0: 35, x1: -5, y1: 48 })) return true;
  if (inBox(x, y, { x0: -14.5, y0: -12, x1: 3.6, y1: 3.6 })) return true;
  if (y < -12.2 && y > -25.6) return true;
  if (inBox(x, y, { x0: KG.school.x0 - 1.2, y0: KG.school.y0 - 0.8, x1: KG.school.x1 + 1.2, y1: KG.school.y1 + 1.8 })) return true;
  if (Math.hypot((x - KG.slake.c[0]) / (KG.slake.rx + 0.8), (y - KG.slake.c[1]) / (KG.slake.ry + 0.8)) < 1) return true;
  if (inBox(x, y, { x0: 5.6, y0: 26.6, x1: 15.0, y1: 35.8 }) || inBox(x, y, { x0: 5.6, y0: 8.0, x1: 9.2, y1: 12.2 })) return true;
  if (Math.abs(x - riverX(y)) < 2.3) return true;
  if (GOB_VILLAGES.some(v => Math.hypot(x - v.c[0], y - v.c[1]) < v.r + 1.4)) return true;
  if (inBox(x, y, { x0: KG.farm.x0 - 0.6, y0: KG.farm.y0 - 0.6, x1: KG.farm.x1 + 0.6, y1: KG.farm.y1 + 0.6 })) return true;
  if (y > KG.seaY - 1.6) return true;
  if (Math.hypot((x - KG.lake.c[0]) / (KG.lake.rx + 0.6), (y - KG.lake.c[1]) / (KG.lake.ry + 0.6)) < 1) return true;
  return kpathD(x, y) < 1.3;
}
const KGP = { cob: ['#9c958a', '#8c857b', '#77716a'].map(packHex), cobJ: packHex('#5f5a54'), mud: ['#7a6448', '#6c573f', '#5b4935'].map(packHex), field: ['#7d7a52', '#6f6c48', '#5f5d3e'].map(packHex) };
Object.assign(KGP, Object.fromEntries(Object.entries({ earth: ['#a27c4e', '#94704a', '#7e5f3e'], slab: ['#9a9a80', '#8c8c74', '#7b7b66'], slabD: ['#6d6d5a', '#646452', '#5a5a4a'], moss: ['#6f8a44', '#627a3c', '#566c35'],
  lane: ['#9a7c55', '#8c704c', '#7a6143'], soil: ['#7a5634', '#6b4a2d', '#5a3e26'], wheat: ['#e2c06a', '#d1ac58', '#b8944a'], leaf: ['#7da24a', '#6a8d3e', '#567534'], pump: ['#e08a2e', '#c9782a', '#a86224'] }).map(([k, v]) => [k, v.map(packHex)])));
function farmGround(x, y, tone, cx, cy) {
  const F = KG.farm; if (!inBox(x, y, F)) return 0;
  /* the mill yard: packed earth inside a ring of cobbles */
  { const dm = Math.hypot(x - KG.mill[0], y - KG.mill[1]); if (dm < 3.4) return dm > 3.0 ? KGP.cob[tone] : KGP.earth[h2(cx, cy, 83) < 0.08 ? 2 : tone]; }
  if (inBox(x, y, { x0: -22.4, y0: F.y0, x1: F.x1, y1: -4.6 }) || inBox(x, y, { x0: F.x0, y0: F.y0, x1: F.x0 + 4.6, y1: -5.4 })) return KGP.earth[tone];   /* the two farmyards */
  const PW = 4.6, PH = 4.3, lx = x - F.x0, ly = y - F.y0, pc = Math.floor(lx / PW), pr = Math.floor(ly / PH), ux = lx - pc * PW, uy = ly - pr * PH;
  if (ux < 0.5 || uy < 0.5) return (h2(cx, cy, 81) < 0.1 ? KGP.earth[2] : KGP.lane[tone]);
  const kind = (pc * 5 + pr * 3) % 5, along = (pc + pr) % 2, r = (along ? ux : uy) - 0.5, ph = ((r * 2.4) % 1 + 1) % 1, nn = h2(cx, cy, 82);
  if (kind === 0) return ph < 0.6 ? (nn < 0.12 ? KGP.wheat[0] : KGP.wheat[nn > 0.85 ? 2 : 1]) : KGP.soil[2];
  if (kind === 1) return ph < 0.5 && nn > 0.15 ? KGP.leaf[nn > 0.8 ? 0 : nn < 0.3 ? 2 : 1] : KGP.soil[ph < 0.5 ? 1 : 2];
  if (kind === 2) return KGP.soil[ph < 0.5 ? 0 : 2];
  if (kind === 4) { const pm = h2(Math.floor(x * 2.4), Math.floor(y * 2.4), 84); return ph < 0.55 ? (pm < 0.22 && nn > 0.3 ? KGP.pump[nn > 0.75 ? 0 : 1] : KGP.leaf[nn > 0.7 ? 1 : 2]) : KGP.soil[1]; }   /* pumpkins */
  return ph < 0.3 && nn > 0.55 ? KGP.leaf[0] : KGP.soil[ph < 0.5 ? 1 : 2];
}
function kingdomGround(x, y) {
  const cx = Math.floor(x * 8), cy = Math.floor(y * 8), n = h2(cx, cy, 7), tone = n < 0.12 ? 0 : n > 0.86 ? 2 : 1;
  /* sea and beach */
  if (y > KG.seaY - 1.8) { const c = seaPix(x, y, KG.seaY, tone, cx, cy); if (c) return c; }
  /* past the map's edges only the plain forest floor (the rock band of the range must not run on outside) */
  if (x < MAPS.forest.x0 - 0.5 || x > MAPS.forest.x1 + 0.5 || y < MAPS.forest.y0 - 0.5) return 0;
  /* the pass through the range keeps its trail */
  if (y < -12.4 && kpathD(x, y) < 0.55) return GPK.dirt[tone];
  /* rocky foothills under the northern range, which is now a thick chain with the school behind it */
  if (y < -12.4 && y > -26.4) { const r = h2(cx >> 2, cy >> 2, 9) < Math.min(0.85, (-12.4 - y) * 0.22, (y + 26.4) * 0.4); return (r ? GPK.rock : GPK.grassOut)[tone]; }
  /* the school lake */
  { const L = KG.slake, c = pondPix(x, y, L.c[0], L.c[1], L.rx, L.ry, 0.7, tone); if (c) return c; }
  /* lake */
  { const L = KG.lake, c = pondPix(x, y, L.c[0], L.c[1], L.rx, L.ry, 0.4, tone); if (c) return c; }
  /* river with muddy banks */
  if (y > -12.6) { const d = Math.abs(x - riverX(y)); if (d < 0.95) return (d < 0.5 ? GPK.waterD : GPK.water)[tone]; if (d < 1.2) return KGP.mud[tone]; }
  /* the town inside the walls: cobbled market and streets, packed earth elsewhere */
  if (inBox(x, y, KG.town)) {
    const M = KG.market;
    if (inBox(x, y, M) || inBox(x, y, KG.plaza2) || kpathD(x, y) < 0.7) { const fx = ((x * 2.2) % 1 + 1) % 1, fy = ((y * 2.2 + (Math.floor(x * 2.2) % 2) * 0.5) % 1 + 1) % 1; if (fx < 0.08 || fy < 0.08) return KGP.cobJ; return KGP.cob[h2(Math.floor(x * 2.2), Math.floor(y * 2.2), 3) < 0.2 ? 2 : tone]; }
    return GPK.dirt[n > 0.6 ? 2 : tone === 0 ? 0 : 1];
  }
  /* roads */
  if (kpathD(x, y) < 0.55) return GPK.dirt[tone];
  /* the battlefield: trampled grass and mud */
  if (inBox(x, y, KG.field)) { const m = h2(Math.floor(x * 1.6), Math.floor(y * 1.6), 14); return m < 0.35 ? KGP.mud[tone] : KGP.field[tone]; }
  /* goblin village: bare mud inside the palisade */
  if (GOB_VILLAGES.some(v => Math.hypot(x - v.c[0], y - v.c[1]) < v.r + 0.3)) {
    /* packed earth with flat mossy stepping stones, like the goblin camp reference */
    const gx = Math.floor(x / 0.85 + 0.5 * Math.floor(y / 0.85)), gy = Math.floor(y / 0.85), fx = (x / 0.85 + 0.5 * Math.floor(y / 0.85)) - gx, fy = y / 0.85 - gy;
    if (h2(gx, gy, 71) < 0.3 && fx > 0.1 && fx < 0.9 && fy > 0.12 && fy < 0.88) { const e = Math.min(fx - 0.1, 0.9 - fx, fy - 0.12, 0.88 - fy); return (e < 0.06 ? KGP.slabD : h2(cx, cy, 72) < 0.18 ? KGP.moss : KGP.slab)[tone]; }
    if (h2(cx, cy, 73) < 0.05) return KGP.moss[1];
    return KGP.earth[n > 0.7 ? 2 : tone];
  }
  { const c = farmGround(x, y, tone, cx, cy); if (c) return c; }
  return 0;
}

/* ---------------------------------------------------------------- buildings */
function buildKingdom(P, SP) {
  const AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  /* anything tall standing on the ground is also a footprint the hero cannot walk through in manual control */
  const box = (x0, y0, z0, x1, y1, z1, m, o) => {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, gz = inBox(cx, cy, KG.plat) ? KG.plat.z : inBox(cx, cy, KG.school) ? KG.school.z : 0, a = (x1 - x0) * (y1 - y0);
    const stair = inBox(cx, cy, KG.stS) || inBox(cx, cy, KG.stN) || (Math.abs(cx - KG.school.gate[0]) < 0.7 && cy > KG.school.y1 && cy < KG.school.y1 + 1.5);
    if (!stair && z0 - gz <= 0.35 && z1 - gz >= 0.7 && a >= 0.2 && a < 40) PAD_SOLID.push([x0 - 0.15, y0 - 0.15, x1 + 0.15, y1 + 0.15]);
    return P(P_aabb(x0, y0, z0, x1, y1, z1, m, o));
  };
  PAD_SOLID.length = 0; PAD_WALLS.length = 0; PAD_ROUND.length = 0;
  PAD_ROUND.push([KG.mill[0], KG.mill[1], 1.65], [-24.8, 24.8, 1.1], [-2.6, 9.0, 0.55], [-8.2, 25.4, 0.55], [-18.6, -8.0, 0.55], [KG.school.gate[0], -31.2, 0.8]);
  const NS = { noShadow: true };
  const stone = M('kStone', '#a49c8e'), stoneD = M('kStoneD', '#7e776c'), cliff = M('kCliff', '#8c8478'), grassT = M('kGrassTop', '#6d8a50'), dirtT = M('kDirtTop', '#8f7656');
  const plaster = ['#eadfc6', '#e2d2b0', '#d9cdb8', '#efe6d4'].map((c, i) => M('kPlaster' + i, c));
  const roofs = ['#a5473a', '#7a4a30', '#4f5d73', '#8a3a30', '#6a5a3a'].map((c, i) => M('kRoof' + i, c));
  const beam = M('kBeam', '#4e3524'), wood = M('kWood', '#8a5c38'), woodL = M('kWoodL', '#a8784a'), glass = M('kWin', '#2b3446'), shut = M('kShutter', '#3f6a4a');
  const blue = M('kBlue', '#3a5fa8'), gold = M('kGold', '#e8b84a'), red = M('kRed', '#a8323a'), cloth = ['#c9433a', '#e8d9c0', '#3a6aa8', '#e8b84a', '#4f8a5a'].map((c, i) => M('kCloth' + i, c));
  ROCK_MATS.add(stone); ROCK_MATS.add(stoneD); CLIFF_MATS.add(cliff); GRASSTOP_MATS.add(grassT);
  const pl = KG.plat;

  /* the plateau and its two stairways */
  box(pl.x0, pl.y0, 0, pl.x1, pl.y1, pl.z - 0.08, cliff);
  box(pl.x0, pl.y0, pl.z - 0.08, pl.x1, pl.y1, pl.z, grassT);
  for (const [a, b] of [[[-6.2, 4.0], [-6.2, 9.4]], [[-6.2, 8.2], [4.0, 8.2]], [[-1.0, 8.2], [-1.0, 15.5]]]) box(Math.min(a[0], b[0]) - 0.45, Math.min(a[1], b[1]) - 0.45, pl.z, Math.max(a[0], b[0]) + 0.45, Math.max(a[1], b[1]) + 0.45, pl.z + 0.005, dirtT, NS);
  for (let i = 0; i < 6; i++) { const S = KG.stS, y = S.y0 + i * 0.3; box(S.x0, y, 0, S.x1, y + 0.3, pl.z * (1 - i / 6), stone); }
  for (let i = 0; i < 6; i++) { const S = KG.stN, y = S.y1 - (i + 1) * 0.3; box(S.x0, y, 0, S.x1, y + 0.3, pl.z * (1 - i / 6), stone); }

  /* a half-timbered house: stone base, plaster, dark beams, shuttered windows, pitched roof */
  const house = (x0, y0, x1, y1, z0, h, k, opt = {}) => {
    const wall = plaster[k % plaster.length], roof = roofs[(k * 3 + 1) % roofs.length];
    box(x0 - 0.05, y0 - 0.05, z0, x1 + 0.05, y1 + 0.05, z0 + 0.22, stoneD);
    box(x0, y0, z0 + 0.22, x1, y1, z0 + h, wall);
    for (const [cx, cy] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) box(cx - 0.05, cy - 0.05, z0 + 0.22, cx + 0.05, cy + 0.05, z0 + h, beam, NS);
    for (const z of h > 1.6 ? [z0 + h * 0.5, z0 + h - 0.06] : [z0 + h - 0.06]) { box(x1, y0, z, x1 + 0.03, y1, z + 0.07, beam, NS); box(x0, y1, z, x1, y1 + 0.03, z + 0.07, beam, NS); }
    const rows = h > 1.6 ? [z0 + 0.55, z0 + h * 0.5 + 0.22] : [z0 + 0.55];
    for (const zw of rows) for (const t of [0.28, 0.72]) {
      const yw = y0 + (y1 - y0) * t, xw = x0 + (x1 - x0) * t;
      if (!(opt.door === 'x' && Math.abs(t - 0.5) < 0.3 && zw < z0 + 1)) { box(x1, yw - 0.17, zw, x1 + 0.02, yw + 0.17, zw + 0.36, glass, NS); box(x1, yw - 0.32, zw, x1 + 0.03, yw - 0.18, zw + 0.36, shut, NS); box(x1, yw + 0.18, zw, x1 + 0.03, yw + 0.32, zw + 0.36, shut, NS); }
      if (!(opt.door === 'y' && Math.abs(t - 0.5) < 0.3 && zw < z0 + 1)) { box(xw - 0.17, y1, zw, xw + 0.17, y1 + 0.02, zw + 0.36, glass, NS); box(xw - 0.32, y1, zw, xw - 0.18, y1 + 0.03, zw + 0.36, shut, NS); box(xw + 0.18, y1, zw, xw + 0.32, y1 + 0.03, zw + 0.36, shut, NS); }
    }
    if (opt.door === 'x') { const yd = opt.at ?? (y0 + y1) / 2; box(x1, yd - 0.24, z0 + 0.22, x1 + 0.04, yd + 0.24, z0 + 0.95, wood, NS); }
    if (opt.door === 'y') { const xd = opt.at ?? (x0 + x1) / 2; box(xd - 0.24, y1, z0 + 0.22, xd + 0.24, y1 + 0.04, z0 + 0.95, wood, NS); }
    P(gableRoof(x0, y0, x1, y1, z0 + h, opt.roofH || 0.95, roof, 0.22));
    if (opt.chimney) box(x0 + 0.3, y0 + 0.3, z0 + h, x0 + 0.7, y0 + 0.7, z0 + h + 1.25, stoneD);
  };
  const tower = (x, y, r, h, z0, roof) => {
    P(P_cyl([x, y, z0], [x, y, z0 + h], r, stone));
    if (roof) P(P_cone([x, y, z0 + h], [x, y, z0 + h + r * 1.6], r + 0.15, 0.03, roof));
    else for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; box(x + Math.cos(a) * r * 0.85 - 0.1, y + Math.sin(a) * r * 0.85 - 0.1, z0 + h, x + Math.cos(a) * r * 0.85 + 0.1, y + Math.sin(a) * r * 0.85 + 0.1, z0 + h + 0.24, stone, NS); }
  };
  const banner = (x, y, z0, m, tall = 1.9) => { P(P_cyl([x, y, z0], [x, y, z0 + tall], 0.035, beam)); box(x - 0.02, y + 0.04, z0 + tall - 0.62, x + 0.02, y + 0.4, z0 + tall - 0.05, m, NS); };
  const wall = (x0, y0, x1, y1, h) => {
    box(x0, y0, 0, x1, y1, h, stone);
    const alongX = x1 - x0 > y1 - y0, L = alongX ? x1 - x0 : y1 - y0;
    for (let s = 0.15; s < L - 0.2; s += 0.55) alongX ? box(x0 + s, y0, h, x0 + s + 0.28, y1, h + 0.24, stone, NS) : box(x0, y0 + s, h, x1, y0 + s + 0.28, h + 0.24, stone, NS);
  };

  /* a wall line on the 2-unit grid: towers at the ends (and every other node), wall pieces between, gates where asked */
  const wallRun = (ax, ay, bx, by, kind, opt = {}) => {
    const alongX = Math.abs(by - ay) < 1e-6, L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / 2)), open = [];
    PAD_WALLS.push([ax, ay, bx, by, open]);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      const g = (opt.gates || []).find(([gx, gy, gn]) => Math.hypot(gx - x, gy - y) < L / n * 0.55);
      if (g) open.push([x, y]);
      SP(g ? g[2] : kind + (alongX ? '_x' : '_y'), x, y);
    }
    for (let i = 0; i <= n; i++) if (i === 0 || i === n || (opt.every && i % opt.every === 0)) SP(kind + '_t', ax + (bx - ax) * i / n, ay + (by - ay) * i / n);
  };
  /* ---- the castle on the plateau: dark curtain walls, four towers, a gate facing the town */
  {
    const C = KG.castle;
    wallRun(C.x0, C.y0, C.x1, C.y0, 'w'); wallRun(C.x0, C.y0, C.x0, C.y1, 'w'); wallRun(C.x1, C.y0, C.x1, C.y1, 'w');
    wallRun(C.x0, C.y1, C.x1, C.y1, 'w', { gates: [[(C.x0 + C.x1) / 2 + 1, C.y1, 'g_xdoor']] });
  }
  /* ---- cottages, windmill and well on the plateau */
  [[-5.6, 5.0, -3.6, 6.8, 'y'], [-2.6, 5.0, -0.4, 6.7, 'y'], [0.8, 5.2, 3.8, 7.0, 'y'], [-5.4, 9.4, -3.4, 11.2, 'x'], [1.0, 9.6, 3.2, 11.6, 'y'], [-11.6, 11.2, -9.4, 13.0, 'x'], [-8.2, 12.2, -6.0, 14.0, 'y'], [1.0, 12.8, 3.6, 14.6, 'y']]
    .forEach(([x0, y0, x1, y1, d], k) => house(x0, y0, x1, y1, pl.z, 1.15, k + 2, { door: d, chimney: k % 3 === 0, roofH: 0.8 }));
  { const x = -2.6, y = 9.0, z = pl.z; P(P_cyl([x, y, z], [x, y, z + 0.5], 0.42, stone)); P(P_cyl([x, y, z + 0.45], [x, y, z + 0.52], 0.3, GPK ? M('kWater', '#3f7fa6') : stone)); for (const s of [-1, 1]) P(P_cyl([x + s * 0.36, y, z + 0.5], [x + s * 0.36, y, z + 1.3], 0.04, beam)); P(gableRoof(x - 0.5, y - 0.45, x + 0.5, y + 0.45, z + 1.3, 0.35, roofs[0], 0.06, true)); }

  /* village houses, a bell tower and carts from the Pixel Isometric pack */
  for (const [n, x, y] of [['fhay', 0.4, 7.6], ['fbarrel', -3.0, 8.6], ['fbench', -0.6, 11.4], ['fsack', 3.9, 8.2], ['fern0', -6.6, 10.2], ['fern1', -0.2, 14.8]]) SP(n, x, y);

  /* ---- the walled town */
  const T = KG.town;
  /* stone town walls (Isometric Strategy): towers every 4 units, an open arch at the east gate */
  {
    const rN = riverX(T.y0), rS = riverX(T.y1), GX = KG.streetX;
    wallRun(T.x0, T.y0, T.x0, T.y1, 'w', { every: 2 });
    wallRun(T.x0, T.y0, rN - 1.5, T.y0, 'w', { every: 2, gates: [[GX, T.y0, 'g_xarch']] }); wallRun(rN + 1.5, T.y0, -12.5, T.y0, 'w');
    wallRun(T.x0, T.y1, rS - 1.5, T.y1, 'w', { every: 2, gates: [[GX, T.y1, 'g_xarch']] }); wallRun(rS + 1.5, T.y1, T.x1, T.y1, 'w', { every: 2 });
    wallRun(T.x1, T.y0, T.x1, T.y1, 'w', { every: 2, gates: [[T.x1, 26.2, 'g_yarch']] });
    /* water gates: a stone arch over the river where it crosses the walls */
    for (const [y, rx] of [[T.y0, rN], [T.y1, rS]]) {
      for (const s_ of [-1, 1]) box(rx + s_ * 1.5 - 0.3, y - 0.35, 0, rx + s_ * 1.5 + 0.3, y + 0.35, 1.9, stone);
      box(rx - 1.5, y - 0.35, 1.25, rx + 1.5, y + 0.35, 1.9, stone);
      for (let s = -1.35; s < 1.4; s += 0.55) box(rx + s, y - 0.35, 1.9, rx + s + 0.28, y + 0.35, 2.12, stone, NS);
      for (let s = -1.0; s < 1.1; s += 0.5) P(P_cyl([rx + s, y - 0.3, 0.2], [rx + s, y - 0.3, 1.25], 0.035, M('kIron', '#3b3f47')));
    }
  }
  banner(T.x1 + 0.7, 24.6, 0, blue); banner(T.x1 + 0.7, 27.8, 0, blue);
  /* the market: striped stalls with goods on the counters */
  const stall = (x, y, c1, c2, goods) => {
    for (const [dx, dy] of [[-0.65, -0.45], [0.65, -0.45], [-0.65, 0.45], [0.65, 0.45]]) P(P_cyl([x + dx, y + dy, 0], [x + dx, y + dy, 1.35], 0.04, beam));
    for (let s = 0; s < 4; s++) P(P_box([x - 0.6 + s * 0.4 + 0.2, y, 1.42], [0.2, 0.6, 0.025], [[1, 0, 0], [0, Math.cos(0.18), Math.sin(0.18)], [0, -Math.sin(0.18), Math.cos(0.18)]], s % 2 ? c2 : c1));
    box(x - 0.68, y + 0.2, 0, x + 0.68, y + 0.5, 0.62, woodL);
    goods.forEach((g, i) => { const gx = x - 0.5 + i * 0.25; if (g.b) P(P_cyl([gx, y + 0.35, 0.62], [gx, y + 0.35, 0.8], 0.06, g.m)); else P(P_sph([gx, y + 0.35, 0.69], 0.07, g.m)); });
  };
  const apple = M('kApple', '#c9433a'), pear = M('kPear', '#b9c44a'), potR = M('kPotR', '#d0453a'), potB = M('kPotB', '#3a8fd0'), bread = M('kBread', '#c99a5e');
  stall(-5.6, 22.4, cloth[0], cloth[1], [{ m: potR, b: 1 }, { m: potB, b: 1 }, { m: potR, b: 1 }, { m: potB, b: 1 }, { m: potR, b: 1 }]);
  stall(-3.2, 22.4, cloth[2], cloth[1], [{ m: apple }, { m: pear }, { m: apple }, { m: pear }, { m: apple }]);
  stall(1.0, 22.4, cloth[3], cloth[0], [{ m: bread }, { m: bread }, { m: bread }, { m: bread }, { m: bread }]);
  stall(-3.6, 29.0, cloth[4], cloth[1], [{ m: apple }, { m: bread }, { m: potR, b: 1 }, { m: pear }, { m: bread }]);
  stall(-0.2, 29.0, cloth[0], cloth[3], [{ m: pear }, { m: pear }, { m: apple }, { m: apple }, { m: pear }]);
  stall(2.2, 29.0, cloth[2], cloth[0], [{ m: potB, b: 1 }, { m: bread }, { m: potR, b: 1 }, { m: bread }, { m: potB, b: 1 }]);
  SP('statueR', 2.7, 27.2);   /* moved off the line of sight to Lia's stall (owner, 2026-12-08, part 11) */
  /* the forge: a sturdy house with a big chimney, an anvil and a sign out front */
  const F = KG.forge;
  house(F.x0, F.y0, F.x1, F.y1, 0, 1.5, 7, { door: 'x', at: F.door[1], roofH: 1.0 });
  box(F.x0 + 0.3, F.y0 + 0.2, 0, F.x0 + 1.1, F.y0 + 1.0, 3.3, stoneD);
  /* the smithy yard (owner, 2026-12-08, part 11: "refatore a forja do bruno para ser um lugar que visualmente se pareça
     com uma forja de fato"): an open stone hearth with its fire and a tall chimney, an anvil on a stump, a rack of blades
     and a quenching trough, all in front of the door, where Bruno works */
  {
    const iron = M('kIron', '#3b3f47'), ironL = M('kIronL', '#6b717c'), ember = M('kEmber', '#e8642a'), coal = M('kCoal', '#2a2422'), stump = M('kStump', '#6b4a2d'), blade = M('kBlade', '#c9d1dc');
    /* the yard opens on the market square, the side the camera sees */
    const hx = F.x1 + 0.75, hy = F.y0 + 0.6;                          /* hearth centre, free-standing, mouth to the square */
    box(hx - 0.55, hy - 0.5, 0, hx + 0.55, hy - 0.32, 0.55, stoneD);  /* back wall */
    box(hx - 0.55, hy - 0.5, 0, hx - 0.37, hy + 0.5, 0.42, stone);    /* side walls */
    box(hx + 0.37, hy - 0.5, 0, hx + 0.55, hy + 0.5, 0.42, stone);
    box(hx - 0.37, hy + 0.32, 0, hx + 0.37, hy + 0.5, 0.22, stone);   /* low front lip */
    box(hx - 0.37, hy - 0.32, 0, hx + 0.37, hy + 0.32, 0.1, coal, NS);
    for (let i = 0; i < 7; i++) P(P_sph([hx - 0.22 + (i % 4) * 0.15, hy - 0.15 + Math.floor(i / 4) * 0.2, 0.13], 0.07, ember));
    box(hx - 0.42, hy - 0.5, 0.55, hx + 0.42, hy - 0.16, 1.0, stoneD); /* hood */
    box(hx - 0.25, hy - 0.48, 1.0, hx + 0.25, hy - 0.2, 3.0, stoneD);  /* chimney */
    box(hx - 0.3, hy - 0.53, 2.95, hx + 0.3, hy - 0.15, 3.08, stone);
    /* the anvil on a stump, where Bruno works */
    const ax = F.x1 + 0.85, ay = F.y0 + 1.75;
    P(P_cyl([ax, ay, 0], [ax, ay, 0.34], 0.2, stump));
    box(ax - 0.12, ay - 0.08, 0.34, ax + 0.12, ay + 0.08, 0.44, iron);
    box(ax - 0.28, ay - 0.11, 0.44, ax + 0.22, ay + 0.11, 0.56, iron);
    P(P_cone([ax - 0.28, ay, 0.5], [ax - 0.48, ay, 0.53], 0.06, 0.01, iron));
    box(ax - 0.05, ay - 0.02, 0.56, ax + 0.18, ay + 0.02, 0.6, ironL);   /* a hammer resting on it */
    /* the rack of blades against the wall of the house */
    const ry = F.y1 - 1.05;
    for (const dy of [0, 0.9]) P(P_cyl([F.x1 + 0.12, ry + dy, 0], [F.x1 + 0.12, ry + dy, 1.05], 0.035, beam));
    box(F.x1 + 0.08, ry, 0.95, F.x1 + 0.16, ry + 0.9, 1.0, beam, NS);
    for (let k = 0; k < 4; k++) { const y = ry + 0.15 + k * 0.2; box(F.x1 + 0.1, y - 0.025, 0.12, F.x1 + 0.14, y + 0.025, 0.9, blade, NS); box(F.x1 + 0.07, y - 0.07, 0.84, F.x1 + 0.17, y + 0.07, 0.88, iron, NS); }
    /* the quenching trough */
    box(F.x1 + 0.3, F.y0 - 0.65, 0, F.x1 + 0.9, F.y0 - 0.15, 0.32, woodL);
    box(F.x1 + 0.35, F.y0 - 0.6, 0.3, F.x1 + 0.85, F.y0 - 0.2, 0.31, M('kWater', '#3a6f96'), NS);
  }
  box(F.x1 + 0.05, F.door[1] + 0.5, 1.1, F.x1 + 0.08, F.door[1] + 1.1, 1.45, woodL, NS); P(P_cyl([F.x1 + 0.06, F.door[1] + 0.55, 1.45], [F.x1 + 0.06, F.door[1] + 1.05, 1.45], 0.02, beam));
  /* houses of the town */
  [[-11.6, 18.0, -9.0, 20.4, 'y', 1.9], [-8.0, 18.0, -5.4, 20.2, 'y', 1.3], [1.4, 18.0, 3.6, 20.4, 'x', 1.9], [-11.6, 22.2, -9.2, 25.0, 'x', 1.3], [-10.8, 29.4, -7.6, 32.2, 'x', 1.5], [1.2, 30.9, 3.6, 33.4, 'y', 1.3], [-5.8, 31.0, -3.0, 33.4, 'y', 1.9], [-1.6, 31.2, 0.6, 33.6, 'y', 1.3]]
    .forEach(([x0, y0, x1, y1, d, h], k) => house(x0, y0, x1, y1, 0, h, k, { door: d, chimney: k % 2 === 1 }));
  { const x = -8.2, y = 25.4; P(P_cyl([x, y, 0], [x, y, 0.5], 0.42, stone)); for (const s of [-1, 1]) P(P_cyl([x + s * 0.36, y, 0.5], [x + s * 0.36, y, 1.25], 0.04, beam)); P(gableRoof(x - 0.5, y - 0.45, x + 0.5, y + 0.45, 1.25, 0.35, roofs[0], 0.06, true)); }
  for (const [n, x, y] of [['barrel', -11.3, 30.6], ['crate', -11.4, 31.3], ['barrel', 2.6, 20.9], ['crate', 3.4, 21.6], ['pot', -0.4, 20.9], ['barrel', -12.0, 31.9], ['sign', 6.0, 23.8]]) SP(n, x, y);
  /* street lanterns, a tavern sign and market clutter (Doors pack, Fan-tasy Tileset) */
  for (const [n, x, y] of [['dlamp', -0.6, 19.4], ['dlamp', 3.4, 24.0], ['dlamp', 3.4, 27.6], ['dlamp', -2.0, 30.8], ['dlamp', -7.8, 23.6], ['dlamp', -7.6, 29.0], ['dlamp', -1.4, 16.8], ['dtavern', -5.2, 20.6],
    ['fbarrel', -7.0, 22.0], ['fcrate', -7.0, 21.3], ['fsack', -4.4, 21.7], ['fbasket', -2.4, 21.6], ['fcrate2', 2.2, 21.7], ['fhay', 2.6, 22.9], ['fboard', 0.4, 26.4], ['fbench', -4.6, 25.9], ['fbench', 0.6, 25.0], ['ftable', -6.4, 28.8],
    ['fsack', -2.6, 29.8], ['fbarrel', 1.0, 29.9], ['fbasket', -4.6, 29.9], ['fstump', -10.4, 32.4]]) SP(n, x, y);

  /* ---- outside the gate: a wooden watchtower, hay and a cart */
  SP('swatch', 7.4, 20.0);
  for (const [x, y] of [[6.2, 28.8], [6.8, 29.4], [6.0, 29.8]]) P(P_cyl([x - 0.25, y, 0.22], [x + 0.25, y, 0.22], 0.22, M('kHay', '#d9b75a')));
  for (const [n, x, y] of [['pcart2', 7.4, 30.6], ['fhay', 8.0, 29.2], ['dlamp', 5.2, 23.4], ['dlamp', 5.2, 29.0], ['dguard', 6.2, 22.4], ['tmonast', 9.6, 33.4], ['phouse2', 12.6, 31.0], ['fwell', 10.4, 28.4], ['fbench', 8.4, 34.0], ['fstump', 7.2, 9.4], ['fstump', 8.2, 10.4]]) SP(n, x, y);

  /* ---- the river: a stone bridge with parapets */
  {
    const y = KG.bridgeY, rx = riverX(y);
    box(rx - 1.8, y - 0.6, 0.3, rx + 1.8, y + 0.6, 0.45, stone);
    box(rx - 1.8, y - 0.6, 0.45, rx + 1.8, y - 0.5, 0.75, stone, NS); box(rx - 1.8, y + 0.5, 0.45, rx + 1.8, y + 0.6, 0.75, stone, NS);
    for (const dx of [-0.9, 0.9]) box(rx + dx - 0.2, y - 0.6, 0, rx + dx + 0.2, y + 0.6, 0.3, stoneD);
  }
  /* ---- the west district across the river (part 13): a second square with a fountain, a chapel, the guild hall,
     a tavern, houses and the port warehouses; a bridge carries the main street over the river */
  {
    const SY = KG.streetY, rx = riverX(SY), plank = M('kPlank', '#8f6743'), plankD = M('kPlankD', '#6e4e33');
    box(rx - 1.8, SY - 0.6, 0.3, rx + 1.8, SY + 0.6, 0.45, stone);
    box(rx - 1.8, SY - 0.6, 0.45, rx + 1.8, SY - 0.5, 0.75, stone, NS); box(rx - 1.8, SY + 0.5, 0.45, rx + 1.8, SY + 0.6, 0.75, stone, NS);
    for (const dx of [-0.9, 0.9]) box(rx + dx - 0.2, SY - 0.6, 0, rx + dx + 0.2, SY + 0.6, 0.3, stoneD);
    [[-28.8, 18.2, -26.2, 20.8, 'x', 1.9], [-25.8, 18.2, -23.4, 20.4, 'y', 1.5], [-21.6, 18.2, -18.6, 20.6, 'y', 1.6], [-21.4, 21.8, -18.6, 24.6, 'x', 2.0], [-21.2, 25.6, -18.6, 27.8, 'x', 1.4],
      [-28.8, 29.8, -25.8, 32.0, 'x', 1.9], [-28.8, 32.6, -25.0, 34.6, 'y', 1.4], [-24.8, 29.8, -23.4, 32.0, 'x', 1.3], [-21.6, 29.8, -18.4, 32.0, 'y', 1.6], [-21.6, 32.6, -17.6, 34.6, 'y', 1.3]]
      .forEach(([x0, y0, x1, y1, d, h], k) => house(x0, y0, x1, y1, 0, h, k + 9, { door: d, chimney: k % 3 === 1 }));
    /* the chapel with its bell tower on the square */
    house(-28.8, 21.6, -26.8, 24.6, 0, 2.3, 3, { door: 'x', roofH: 1.3 });
    P(P_cyl([-28.1, 22.2, 0], [-28.1, 22.2, 3.9], 0.5, stone)); P(P_cone([-28.1, 22.2, 3.9], [-28.1, 22.2, 5.0], 0.62, 0.03, roofs[2]));
    box(-27.65, 21.95, 2.9, -27.58, 22.45, 3.4, M('kBell', '#c9a04a'), NS);
    /* the fountain in the middle of the square */
    { const [x, y] = [-24.8, 24.8], water = M('kWater', '#3a6f96'); P(P_cyl([x, y, 0], [x, y, 0.35], 1.0, stone)); P(P_cyl([x, y, 0.3], [x, y, 0.36], 0.86, water)); P(P_cyl([x, y, 0.3], [x, y, 1.05], 0.16, stoneD)); P(P_cyl([x, y, 1.0], [x, y, 1.12], 0.42, stone)); P(P_sph([x, y, 1.25], 0.14, water)); }
    for (const [n, x, y] of [['dtavern', -25.6, 30.9], ['dlamp', -23.6, 21.8], ['dlamp', -23.6, 27.6], ['dlamp', -18.4, 28.4], ['dlamp', -26.2, 28.4], ['dlamp', -22.0, 33.8], ['fbench', -25.6, 22.6], ['fbench', -23.8, 26.6],
      ['fbarrel', -25.2, 29.5], ['fcrate', -24.4, 32.4], ['fbarrel', -18.0, 32.2], ['fsack', -19.0, 25.3], ['fbasket', -21.0, 21.4], ['fcrate2', -26.0, 21.2], ['fsign', -21.0, 25.2], ['banner_', 0, 0]]) if (n !== 'banner_') SP(n, x, y);
    banner(-23.5, 22.2, 0, blue); banner(-23.5, 27.4, 0, blue);
    /* ---- the port outside the south gate: a timber wharf on the beach, three piers into the sea, moored ships, a crane and the lighthouse */
    const GX = KG.streetX, hull = M('kHull', '#6a4428'), hullD = M('kHullD', '#4e321e'), deck = M('kDeck', '#b08454'), sail = M('kSail', '#efe6d0'), sailS = M('kSailS', '#c9433a'), rope = M('kRope', '#b5975a');
    box(-28.8, 35.4, 0, -17.0, 38.9, 0.16, plank);
    for (let x = -28.6; x <= -17.1; x += 1.15) P(P_cyl([x, 38.9, -0.2], [x, 38.9, 0.36], 0.07, plankD));
    for (const px of [-27.0, -23.4, -19.8]) {
      box(px - 0.6, 38.9, 0, px + 0.6, 44.6, 0.16, plank);
      for (let y = 39.6; y <= 44.6; y += 1.25) for (const s_ of [-0.55, 0.55]) P(P_cyl([px + s_, y, -0.3], [px + s_, y, 0.3], 0.06, plankD));
      P(P_cyl([px - 0.45, 44.3, 0.16], [px - 0.45, 44.3, 0.45], 0.08, plankD)); P(P_cyl([px + 0.45, 44.3, 0.16], [px + 0.45, 44.3, 0.45], 0.08, plankD));
    }
    /* a ship lies along a pier: pointed bow toward the open sea, a cabin at the stern, masts with square sails */
    const ship = (x, y, L, W, masts, sailM) => {
      const b = 1.3, AXZ = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      const h = hullLocal([x, y, 0], AXZ, [[1, 0, 0, W / 2], [-1, 0, 0, W / 2], [0, 0, -1, 0.25], [0, 0, 1, 0.62], [0, -1, 0, L / 2], [b, W / 2, 0, W * L / 4], [-b, W / 2, 0, W * L / 4]], hull); h.bc = [x, y, 0.2]; h.br = L / 2 + 0.2; P(h);
      box(x - W / 2 + 0.06, y - L / 2 + 0.06, 0.55, x + W / 2 - 0.06, y + L / 2 - b, 0.64, deck, NS);
      box(x - W / 2, y - L / 2, 0.62, x + W / 2, y - L / 2 + 0.12, 0.95, hullD, NS);
      box(x - W / 2 + 0.1, y - L / 2 + 0.1, 0.62, x + W / 2 - 0.1, y - L / 2 + 1.1, 1.2, hullD);
      box(x - W / 2 + 0.08, y - L / 2 + 0.08, 1.2, x + W / 2 - 0.08, y - L / 2 + 1.12, 1.26, deck, NS);
      masts.forEach((my, i) => {
        const H = i === 0 && masts.length > 1 ? 4.2 : 3.4, ym = y + my;
        P(P_cyl([x, ym, 0.6], [x, ym, H], 0.06, hullD));
        P(P_cyl([x - 0.9, ym, H - 0.35], [x + 0.9, ym, H - 0.35], 0.035, hullD)); P(P_cyl([x - 0.75, ym, 1.4], [x + 0.75, ym, 1.4], 0.035, hullD));
        box(x - 0.85, ym + 0.02, 1.45, x + 0.85, ym + 0.06, H - 0.4, sailM, NS);
        box(x - 0.02, ym, H, x + 0.02, ym + 0.45, H + 0.28, sailS, NS);
      });
      P(P_cyl([x, y + L / 2 - b * 0.4, 0.7], [x, y + L / 2 + 0.6, 1.1], 0.035, hullD));
      P(P_cyl([x, y + L / 2 + 0.5, 1.05], [x, y + masts[0] + 0, 3.4], 0.012, rope));
    };
    ship(-25.2, 42.0, 5.0, 1.5, [-0.6, 1.0], sail);
    ship(-21.6, 42.4, 3.8, 1.25, [0.3], M('kSail2', '#d8c9a8'));
    ship(-11.4, 43.6, 2.8, 1.0, [0.2], M('kSail3', '#3a6aa8'));
    /* the crane on the wharf */
    { const x = -24.8, y = 37.6; P(P_cyl([x, y, 0.16], [x, y, 2.9], 0.12, plankD)); P(P_cyl([x, y, 2.7], [x + 0.2, y + 2.2, 3.0], 0.08, plankD)); P(P_cyl([x + 0.2, y + 2.2, 3.0], [x + 0.2, y + 2.2, 1.4], 0.015, rope)); box(x - 0.18, y + 2.0, 1.1, x + 0.58, y + 2.4, 1.4, M('kCrate', '#a8784a')); }
    for (const [n, x, y] of [['fcrate', -27.8, 36.2], ['fcrate2', -27.2, 36.0], ['fbarrel', -26.4, 36.3], ['fbarrel', -20.8, 36.4], ['fsack', -19.6, 36.2], ['fcrate', -18.2, 37.6], ['scrates2', -21.8, 37.9], ['fbarrel', -28.2, 38.2]]) SP(n, x, y);
    /* the lighthouse on its breakwater */
    { const x = -8.6, y = 41.4, white = M('kLhW', '#efece4'), redL = M('kLhR', '#b8362f'), lamp = M('kLamp', '#ffe08a');
      for (let k = 0; k < 9; k++) { const t = k / 8; P(P_sph([-12.4 + t * 3.6 + h2(k, 1, 61) * 0.3, 39.0 + t * 2.2, 0.0], 0.42 + h2(k, 2, 61) * 0.2, k % 2 ? stone : stoneD)); }
      P(P_cyl([x, y, 0], [x, y, 0.5], 1.0, stoneD));
      P(P_cone([x, y, 0.5], [x, y, 4.3], 0.58, 0.42, white));
      for (const z of [1.3, 2.4, 3.5]) P(P_cone([x, y, z], [x, y, z + 0.4], 0.58 - (z - 0.5) * 0.042 + 0.02, 0.58 - (z + 0.4 - 0.5) * 0.042 + 0.02, redL));
      P(P_cyl([x, y, 4.3], [x, y, 4.38], 0.62, stoneD)); P(P_cyl([x, y, 4.38], [x, y, 4.9], 0.34, lamp)); P(P_cone([x, y, 4.9], [x, y, 5.5], 0.46, 0.04, redL)); }
  }
  /* ---- the magic school behind the mountains (part 13: "uma escola de magia ... que deve ficar atras da cadeia de
     montanhas; deve haver uma passagem entre as montanhas até lá"): a rocky plateau over a lake, a gatehouse, the great
     hall with tall lit windows, slender towers with slate spires, a covered bridge to a tower on an islet, a greenhouse */
  {
    const Sc = KG.school, z = Sc.z, sStone = M('sStone', '#b9b2a4'), sStoneD = M('sStoneD', '#8f887c'), slate = M('sSlate', '#3d4a6b'), slateD = M('sSlateD', '#2e3954'), glow = M('sGlow', '#f4c86a'), purple = M('sPurple', '#5b3a8a'), goldM = M('sGold', '#e0b84a'), orb = M('sOrb', '#9a7cff'), glassG = M('sGlass', '#9fd3c7');
    ROCK_MATS.add(sStoneD);
    box(Sc.x0, Sc.y0, 0, Sc.x1, Sc.y1, z - 0.06, cliff); box(Sc.x0, Sc.y0, z - 0.06, Sc.x1, Sc.y1, z, grassT);
    const [gx] = Sc.gate;
    for (let i = 0; i < 5; i++) { const y = Sc.y1 + 1.4 - (i + 1) * 0.28; box(gx - 0.6, y, 0, gx + 0.6, y + 0.28, z * (i + 1) / 5, sStone); }
    box(gx - 0.45, Sc.y1 - 3.0, z, gx + 0.45, Sc.y1, z + 0.005, dirtT, NS);
    /* the low curtain wall round the plateau, open at the gate */
    const cw = (x0, y0, x1, y1) => { box(x0, y0, z, x1, y1, z + 0.75, sStone); const ax = x1 - x0 > y1 - y0, L = ax ? x1 - x0 : y1 - y0; for (let s = 0.1; s < L - 0.2; s += 0.5) ax ? box(x0 + s, y0, z + 0.75, x0 + s + 0.25, y1, z + 0.95, sStone, NS) : box(x0, y0 + s, z + 0.75, x1, y0 + s + 0.25, z + 0.95, sStone, NS); };
    cw(Sc.x0 + 0.2, Sc.y1 - 0.45, gx - 1.3, Sc.y1 - 0.2); cw(gx + 1.3, Sc.y1 - 0.45, Sc.x1 - 0.2, Sc.y1 - 0.2); cw(Sc.x1 - 0.45, Sc.y0 + 0.2, Sc.x1 - 0.2, Sc.y1 - 0.2);
    const twr = (x, y, r, h, roofH, m = sStone, rm = slate) => { PAD_ROUND.push([x, y, r + 0.12]); P(P_cyl([x, y, z], [x, y, z + h], r, m)); P(P_cyl([x, y, z + h - 0.12], [x, y, z + h], r + 0.08, sStoneD)); P(P_cone([x, y, z + h], [x, y, z + h + roofH], r + 0.16, 0.02, rm));
      for (let zz = z + 0.9; zz < z + h - 0.5; zz += 1.1) for (const a of [Math.PI * 0.25, Math.PI * 0.5 - 0.35, 0.35]) box(x + Math.cos(a) * r - 0.07, y + Math.sin(a) * r - 0.07, zz, x + Math.cos(a) * r + 0.07, y + Math.sin(a) * r + 0.07, zz + 0.38, glow, NS); };
    /* gatehouse */
    twr(gx - 1.05, Sc.y1 - 0.35, 0.55, 2.4, 1.1); twr(gx + 1.05, Sc.y1 - 0.35, 0.55, 2.4, 1.1);
    box(gx - 0.6, Sc.y1 - 0.7, z + 1.4, gx + 0.6, Sc.y1, z + 2.1, sStone); for (let s = -0.55; s < 0.5; s += 0.3) box(gx + s, Sc.y1 - 0.7, z + 2.1, gx + s + 0.16, Sc.y1, z + 2.3, sStone, NS);
    box(gx - 0.18, Sc.y1 + 0.01, z + 1.55, gx + 0.18, Sc.y1 + 0.03, z + 1.95, purple, NS);
    /* the great hall: tall walls, a steep slate roof, tall lit windows on the two faces the camera sees */
    { const x0 = 7.6, y0 = -35.6, x1 = 14.6, y1 = -32.6, h = 2.8;
      box(x0, y0, z, x1, y1, z + h, sStone);
      for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) box(x - 0.14, y - 0.14, z, x + 0.14, y + 0.14, z + h + 0.25, sStoneD);
      for (let x = x0 + 0.55; x < x1 - 0.4; x += 0.9) { box(x, y1, z + 0.7, x + 0.32, y1 + 0.03, z + 2.3, glow, NS); P(P_cone([x + 0.16, y1 + 0.02, z + 2.3], [x + 0.16, y1 + 0.02, z + 2.5], 0.16, 0.01, glow)); box(x + 0.4, y1, z, x + 0.52, y1 + 0.12, z + h, sStoneD, NS); }
      for (let y = y0 + 0.5; y < y1 - 0.3; y += 0.9) box(x1, y, z + 0.7, x1 + 0.03, y + 0.32, z + 2.3, glow, NS);
      P(gableRoof(x0, y0, x1, y1, z + h, 1.8, slate, 0.2, true));
      box(10.9, y1, z, 12.3, y1 + 0.05, z + 1.6, M('sDoor', '#4e3524'), NS); }
    /* wings and the courtyard */
    box(15.2, -35.0, z, 18.0, -31.8, z + 2.2, sStone); P(gableRoof(15.2, -35.0, 18.0, -31.8, z + 2.2, 1.2, slateD, 0.18, false));
    for (let y = -34.6; y < -32.2; y += 0.8) box(18.0, y, z + 0.8, 18.03, y + 0.3, z + 1.7, glow, NS);
    box(5.6, -36.4, z, 7.6, -32.2, z + 2.0, sStone); P(gableRoof(5.6, -36.4, 7.6, -32.2, z + 2.0, 1.2, slateD, 0.18, false));
    for (let x = 5.9; x < 7.3; x += 0.7) box(x, -32.2, z + 0.8, x + 0.3, -32.17, z + 1.6, glow, NS);
    { const x = gx, y = -31.2; P(P_cyl([x, y, z], [x, y, z + 0.3], 0.7, sStoneD)); P(P_cyl([x, y, z + 0.3], [x, y, z + 1.1], 0.14, sStone)); P(P_sph([x, y, z + 1.32], 0.24, orb)); }
    /* towers: the tall one, its neighbours and the turrets */
    twr(16.6, -36.8, 1.0, 6.8, 2.6); twr(6.4, -37.6, 0.75, 5.2, 2.0); twr(14.9, -38.0, 0.5, 4.6, 1.6); twr(9.0, -37.9, 0.55, 4.0, 1.6);
    twr(6.0, -31.1, 0.6, 3.6, 1.4); twr(17.8, -30.8, 0.6, 3.4, 1.4, sStone, slateD); twr(12.2, -36.6, 0.45, 5.6, 1.8);
    P(P_cyl([16.6, -36.8, z + 4.6], [16.6, -36.8, z + 4.72], 1.3, sStoneD));   /* the observatory balcony */
    for (const [x, y, hh] of [[16.6, -36.8, 9.4], [6.4, -37.6, 7.1], [12.2, -36.6, 7.4]]) { P(P_cyl([x, y, z + hh], [x, y, z + hh + 0.5], 0.02, goldM)); box(x, y, z + hh + 0.15, x + 0.02, y + 0.4, z + hh + 0.45, purple, NS); }
    /* the greenhouse */
    { const x0 = 15.4, y0 = -31.4, x1 = 17.2, y1 = -30.0; box(x0, y0, z, x1, y1, z + 0.9, glassG); P(gableRoof(x0, y0, x1, y1, z + 0.9, 0.45, glassG, 0.02, true)); for (let x = x0; x <= x1 + 0.01; x += 0.45) box(x - 0.03, y1, z, x + 0.03, y1 + 0.03, z + 0.9, sStoneD, NS); }
    /* the covered bridge to the islet tower on the lake */
    { const L = KG.slake, ix = L.c[0] + 0.6, iy = -33.4;
      P(P_sph([ix, iy, -0.4], 1.25, sStoneD)); twr(ix, iy, 0.6, 2.6, 1.4);
      box(ix + 0.5, iy - 0.35, z + 0.8, Sc.x0 + 0.6, iy + 0.35, z + 0.92, sStone);
      for (const x of [ix + 1.4, ix + 2.4]) box(x - 0.15, iy - 0.25, 0, x + 0.15, iy + 0.25, z + 0.8, sStone);
      P(gableRoof(ix + 0.5, iy - 0.4, Sc.x0 + 0.6, iy + 0.4, z + 1.7, 0.45, slateD, 0.08, true));
      for (let x = ix + 0.7; x < Sc.x0 + 0.5; x += 0.5) box(x, iy + 0.33, z + 0.92, x + 0.07, iy + 0.38, z + 1.7, sStoneD, NS); }
    /* two little boats with lanterns on the lake */
    for (const [x, y] of [[0.4, -29.4], [2.6, -28.8]]) { box(x - 0.22, y - 0.5, -0.05, x + 0.22, y + 0.5, 0.18, M('kHull', '#6a4428')); P(P_cyl([x, y + 0.35, 0.18], [x, y + 0.35, 0.65], 0.02, beam)); P(P_sph([x, y + 0.35, 0.7], 0.06, glow)); }
    banner(gx - 1.9, Sc.y1 + 0.6, 0, purple, 2.2); banner(gx + 1.9, Sc.y1 + 0.6, 0, purple, 2.2);
    for (const [n, x, y] of [['dlamp', gx - 0.9, Sc.y1 + 1.8], ['dlamp', gx + 0.9, Sc.y1 + 1.8], ['fbench', gx + 2.4, Sc.y1 + 2.2], ['fern0', gx - 2.6, Sc.y1 + 2.4], ['frock2', gx + 3.2, Sc.y1 + 1.0]]) SP(n, x, y);
  }
  /* ---- the soldiers' war camp on the battlefield's edge */
  {
    const W = KG.camp;
    wallRun(W.x0, W.y0, W.x1, W.y0, 'p', { every: 3 }); wallRun(W.x0, W.y0, W.x0, W.y1, 'p'); wallRun(W.x1, W.y0, W.x1, W.y1, 'p');
    for (const [n, x, y] of [['stent_b', -7.4, -9.4], ['stent_w', -5.2, -9.4], ['stent_b', -3.0, -9.4], ['stent_r', -0.8, -9.4], ['stent_w', -7.4, -7.6], ['shouse', 2.4, -8.8], ['swatch', -9.0, -5.2], ['swatch', 3.4, -5.2],
      ['scrates2', 0.9, -7.0], ['fwater', -8.4, -6.6], ['ffire', -5.0, -7.4], ['fbarrel', 1.6, -6.4], ['fsack', -1.8, -7.2]]) SP(n, x, y);
  }
  /* ---- a mountain range closes the north edge, pines at its feet */
  {
    const rock = M('rock', '#857d72'), rockB = M('rockB', '#6f6a63'), snow = M('snow', '#eef1f4'), AXZ = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    ROCK_MATS.add(rock); ROCK_MATS.add(rockB);
    const peak = (x, y, r, H, n, rot, m, snowK) => {
      const side = [];
      for (let k = 0; k < n; k++) { const a = rot + k / n * TAU; side.push([Math.cos(a) * H, Math.sin(a) * H, r, r * H]); }
      const p = hullLocal([x, y, 0], AXZ, side.concat([[0, 0, -1, 0]]), m); p.bc = [x, y, H * 0.45]; p.br = Math.max(H, r) * 1.02; P(p);
      if (snowK) { const cap = side.map(([a, b, c, d]) => [a, b, c, d + 0.05 * Math.hypot(a, b, c)]).concat([[0, 0, -1, -H * snowK]]); const q = hullLocal([x, y, 0], AXZ, cap, snow); q.bc = [x, y, H * (0.5 + snowK / 2)]; q.br = Math.max(H * (1 - snowK), r * (1 - snowK)) * 1.2 + 0.1; P(q); }
    };
    const ridge = [];
    for (const [row, oy, k] of [[0, -22.2, 1.2], [1, -19.6, 1.05], [2, -16.8, 1], [3, -14.4, 0.6]]) for (let x = MAPS.forest.x0 + 0.5 + row * 1.2; x <= MAPS.forest.x1 - 0.5; x += 2.5) {
      const px = x + h2(x * 10 | 0, 1 + row, 41) * 1.0, py = oy + h2(x * 10 | 0, 2 + row, 41) * 1.0;
      ridge.push([px, py, k]);
    }
    ridge.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]));
    for (const [x, y, k] of ridge) {
      const corner = Math.max(0, 1 - Math.hypot(x - MAPS.forest.x0 - 1, y + 20) / 40);
      const H = (2.4 + corner * 3.0 + h2(x * 3 | 0, y * 3 | 0, 43) * 1.8) * k, r = H * (0.72 + h2(x * 3 | 0, y * 3 | 0, 44) * 0.2);
      if (Math.abs(x - KG.passX) < r + 1.15) continue;   /* the pass to the school stays open between the peaks */
      peak(x, y, r, H, 6 + (h2(x * 3 | 0, y * 3 | 0, 45) * 3 | 0), h2(x * 3 | 0, y * 3 | 0, 46) * TAU, h2(x * 3 | 0, y * 3 | 0, 47) < 0.5 ? rock : rockB, H > 4.4 ? 0.7 : 0);
    }
    for (let x = MAPS.forest.x0 + 3, k = 0; x < MAPS.forest.x1 - 1; x += 1.6 + h2(k, 3, 9) * 1.4, k++) if (!inBox(x, -12.6, { x0: -14.5, y0: -14, x1: 3.6, y1: -11 }) && Math.abs(x - KG.passX) > 2.2 && !(x > 21.5 && x < 37.2)) SP(['spines0', 'pine0', 'spines2', 'pine1', 'fpine', 'spines4'][k % 6], x, -12.4 + h2(k, 4, 9) * 0.5);
  }
  for (let y = -10.4, k = 0; y < 30; y += 2.6, k++) SP(['spines1', 'spines3', 'spines0'][k % 3], MAPS.forest.x0 + 0.4, y);
  for (const x of [-6.2, -2.0, 1.4]) banner(x, -8.2, 0, blue, 2.2);

  /* ---- the goblin village, far east of the kingdom: a ring of sharpened logs, a lookout under a green awning, spear racks,
     barrels, ferns, mossy rocks and mushrooms on packed earth with stepping stones (after the goblin camp reference) */
  for (const V of GOB_VILLAGES) {
    const [cx, cy] = V.c, R = V.r, gx = cx + Math.cos(V.gateA) * R, gy = cy + Math.sin(V.gateA) * R, out = Math.cos(V.gateA) < 0 ? 1 : -1;
    const log = M('gLog', '#7d5534'), logD = M('gLogD', '#654329'), tipM = M('gTip', '#d2b483'), rope = M('gRope', '#b5975a'), gcloth = M('gCloth' + V.id, V.cloth[0]), gclothD = M('gClothD' + V.id, V.cloth[1]), plank = M('gPlank', '#8f6743'), skull = M('gSkull', '#e9e3d4'), emb = M('gEmblem' + V.id, V.cloth[2]);
    let k = 0;
    for (let a = 0; a < TAU; a += 0.072, k++) {
      if (Math.abs(((a - V.gateA) % TAU + TAU + Math.PI) % TAU - Math.PI) < 0.2) continue;   /* the gate faces the kingdom */
      const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R, front = Math.cos(a) + Math.sin(a) > 0.3, h = (front ? 0.7 : 1.45) + h2(k, 3, 91) * 0.3;
      P(P_cyl([x, y, 0], [x, y, h], 0.14, k % 3 ? log : logD)); P(P_cone([x, y, h], [x, y, h + 0.32], 0.14, 0.01, tipM));
      if (!front && k % 2) P(P_cyl([x, y, h * 0.55], [x, y, h * 0.55 + 0.06], 0.155, rope));
    }
    /* gate posts with green banners */
    for (const s_ of [-1, 1]) { const x = gx, y = gy + s_ * 0.95; P(P_cyl([x, y, 0], [x, y, 2.2], 0.17, logD)); P(P_cone([x, y, 2.2], [x, y, 2.55], 0.17, 0.01, tipM)); box(Math.min(x + out * 0.18, x + out * 0.21), y - 0.25, 0.9, Math.max(x + out * 0.18, x + out * 0.21), y + 0.25, 1.95, gcloth, NS); box(Math.min(x + out * 0.21, x + out * 0.22), y - 0.08, 1.25, Math.max(x + out * 0.21, x + out * 0.22), y + 0.08, 1.6, emb, NS); }
    /* the lookout: four posts, a plank floor, a sloped green awning, a ladder */
    { const x = cx + 1.4, y = cy - 3.2;
      for (const [dx, dy] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) P(P_cyl([x + dx, y + dy, 0], [x + dx, y + dy, 2.7], 0.11, log));
      box(x - 0.9, y - 0.9, 1.35, x + 0.9, y + 0.9, 1.5, plank); box(x - 0.9, y + 0.85, 1.5, x + 0.9, y + 0.9, 1.85, plank, NS); box(x + 0.85, y - 0.9, 1.5, x + 0.9, y + 0.9, 1.85, plank, NS);
      const aw = hullLocal([x, y, 2.5], AX, [[0, 0, -1, 0], [0, 0, 1, 0.45], [1, 0, 0, 1.0], [-1, 0, 0, 1.0], [0, 1, 0, 1.0], [0, -1, 0, 1.0], [0, -0.45, 1, 0.05]], gcloth); aw.bc = [x, y, 2.7]; aw.br = 1.5; P(aw);
      box(x - 0.2, y + 1.0, 2.1, x + 0.2, y + 1.03, 2.5, emb, NS);
      for (const s_ of [-0.28, 0.28]) P(P_cyl([x + s_, y + 1.0, 0], [x + s_, y + 0.92, 1.45], 0.04, logD));
      for (let z = 0.25; z < 1.45; z += 0.28) P(P_cyl([x - 0.28, y + 1.0 - z * 0.055, z], [x + 0.28, y + 1.0 - z * 0.055, z], 0.025, plank));
      /* bunting from the lookout to the gate */
      for (let t = 0.1; t < 1; t += 0.12) { const bx = x + (gx - x) * t, by = y + (gy - 0.95 - y) * t, bz = 2.4 - Math.sin(t * Math.PI) * 0.5; box(bx - 0.05, by - 0.05, bz - 0.25, bx + 0.05, by + 0.05, bz, t * 10 % 2 < 1 ? gcloth : gclothD, NS); }
    }
    /* spear racks against the back wall */
    for (const [x, y] of [[cx + 3.0, cy - 1.2], [cx - 0.6, cy - 4.6]]) { box(x - 0.6, y - 0.08, 0.5, x + 0.6, y + 0.08, 0.58, logD); for (let s_ = -0.45; s_ <= 0.46; s_ += 0.3) { P(P_cyl([x + s_, y, 0], [x + s_, y, 1.5], 0.025, plank)); P(P_cone([x + s_, y, 1.5], [x + s_, y, 1.75], 0.06, 0.005, skull)); } }
    /* totems and the fire ring */
    for (const [x, y] of [[cx + 0.6, cy + 2.6], [cx - 2.8, cy - 1.8]]) { P(P_cyl([x, y, 0], [x, y, 1.6], 0.14, logD)); P(P_sph([x, y, 1.75], 0.2, skull)); P(P_cyl([x - 0.35, y, 1.3], [x + 0.35, y, 1.3], 0.05, log)); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; P(P_sph([cx - 1.4 + Math.cos(a) * 0.45, cy + 0.4 + Math.sin(a) * 0.45, 0.05], 0.11, stoneD)); }
    for (const [dx, dy] of [[3.4, -3.4], [4.2, 0.6], [2.6, 3.6], [-1.2, -4.6], [0.2, 4.6]]) SP('ghouse', cx + dx, cy + dy);
    for (const [n, dx, dy] of [['fbarrel', 2.2, -4.2], ['fbarrel', 2.8, -3.9], ['fbarrel', -4.6, 2.4], ['fsack', -3.8, 3.2], ['grockM', -4.2, -2.8], ['grockM', 4.6, 2.6], ['grockB', 1.2, 5.4],
      ['fern0', -5.0, -1.2], ['fern1', -4.6, 3.6], ['fern0', 3.8, 4.4], ['fern1', 5.2, -1.4], ['fern0', -0.4, 5.6], ['fern1', 2.4, 5.2], ['mushroom', -4.8, 1.4], ['mushroom', 4.8, 1.0], ['mushroom', -1.8, 5.2], ['stump', 5.0, -2.6], ['ffire', -4.0, 0.2]]) SP(n, cx + dx, cy + dy);
  }
  /* ---- the farms west of the river, where the goblins used to be: crop parcels, a farmhouse, a barn, fences, hay and a scarecrow */
  {
    const F = KG.farm, post = M('fPost', '#7a5a3a'), straw = M('fStraw', '#d9b75a'), shirt = M('fShirt', '#a8473a'), hat = M('fHat', '#c9a25a');
    house(-21.8, -9.2, -19.4, -7.0, 0, 1.4, 2, { door: 'y', chimney: true });
    house(-22.2, -6.4, -19.0, -5.2, 0, 1.6, 5, { door: 'x', roofH: 1.1 });
    { const x = -18.6, y = -8.0; P(P_cyl([x, y, 0], [x, y, 0.5], 0.4, stone)); for (const s_ of [-1, 1]) P(P_cyl([x + s_ * 0.34, y, 0.5], [x + s_ * 0.34, y, 1.2], 0.04, beam)); P(gableRoof(x - 0.5, y - 0.45, x + 0.5, y + 0.45, 1.2, 0.33, roofs[0], 0.06, true)); }
    /* fence round the fields */
    const fence = (ax, ay, bx, by) => { const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / 1.2)); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, y = ay + (by - ay) * i / n; P(P_cyl([x, y, 0], [x, y, 0.62], 0.05, post)); } for (const z of [0.3, 0.55]) box(Math.min(ax, bx) - 0.02, Math.min(ay, by) - 0.02, z, Math.max(ax, bx) + 0.02, Math.max(ay, by) + 0.02, z + 0.05, post, NS); };
    fence(F.x0, F.y0, F.x1, F.y0); fence(F.x0, F.y0, F.x0, 1.0); fence(F.x0, 3.0, F.x0, F.y1); fence(F.x0, F.y1, F.x1, F.y1); fence(F.x1, F.y0, F.x1, -0.6); fence(F.x1, 1.6, F.x1, F.y1);
    /* the west farmyard: a farmhouse and a barn */
    house(-58.6, -10.8, -56.2, -8.6, 0, 1.4, 3, { door: 'x', chimney: true });
    house(-58.8, -7.8, -55.6, -6.2, 0, 1.6, 6, { door: 'x', roofH: 1.1 });
    /* the windmill in the middle of the fields: a whitewashed tower on a stone base, a red cap; the sails turn (drawSails) */
    { const [x, y] = KG.mill, wallM = M('mWall', '#e6dcc4'), capM = M('mCap', '#8a3a30'), doorM = M('mDoor', '#4e3524'), winM = M('mWin', '#2b3446'), d = Math.SQRT1_2;
      P(P_cyl([x, y, 0], [x, y, 0.4], 1.5, stoneD));
      P(P_cone([x, y, 0.4], [x, y, 3.3], 1.28, 0.86, wallM));
      P(P_cyl([x, y, 3.25], [x, y, 3.4], 0.98, beam));
      P(P_cone([x, y, 3.4], [x, y, 4.5], 1.02, 0.06, capM));
      const door = 1.2 * d; box(x + door - 0.26, y + door - 0.26, 0.4, x + door + 0.16, y + door + 0.16, 1.45, doorM, NS);
      for (const [a, z] of [[0.15, 2.0], [Math.PI / 2 - 0.15, 2.0], [Math.PI / 4, 2.75]]) { const r = 1.28 - (z - 0.4) / 2.9 * 0.42 + 0.02, wx = x + Math.cos(a) * r, wy = y + Math.sin(a) * r; box(wx - 0.12, wy - 0.12, z, wx + 0.12, wy + 0.12, z + 0.32, winM, NS); }
      P(P_cyl([x + 0.7, y + 0.7, 3.32], [x + 1.08, y + 1.08, 3.32], 0.14, beam));
      for (const [n, dx, dy] of [['fsack', 1.9, -0.9], ['fsack', 2.2, -0.4], ['fsack', -0.9, 2.1], ['fhay', -2.2, -1.2], ['pcart2', 2.3, 1.6], ['fbarrel', -1.6, 1.9]]) SP(n, x + dx, y + dy);
    }
    /* scarecrows */
    for (const [x, y] of [[-29.0, -2.6], [-24.4, 6.4], [-47.2, -6.8], [-53.6, 8.2], [-44.0, 11.2], [-31.6, 11.6], [-50.4, -1.2]]) { P(P_cyl([x, y, 0], [x, y, 1.55], 0.04, post)); P(P_cyl([x - 0.45, y, 1.15], [x + 0.45, y, 1.15], 0.035, post)); box(x - 0.18, y - 0.12, 0.7, x + 0.18, y + 0.12, 1.25, shirt); P(P_sph([x, y, 1.4], 0.15, straw)); P(P_cone([x, y, 1.5], [x, y, 1.75], 0.24, 0.05, hat)); }
    for (const [n, x, y] of [['fhay', -20.2, -4.4], ['fhay', -27.2, 0.4], ['fhay', -22.6, 5.2], ['fbarrel', -19.0, -6.0], ['fsack', -18.6, -4.6], ['pcart2', -21.4, -4.2], ['fwater', -19.6, -9.6], ['fstump', -31.0, 9.0],
      ['fhay', -45.2, -1.4], ['fhay', -51.6, 4.6], ['fhay', -33.8, -7.6], ['fhay', -27.4, 12.2], ['fwater', -55.0, -9.8], ['fbarrel', -54.8, -5.6], ['fsack', -55.2, -8.0], ['pcart2', -53.2, -9.6], ['fstump', -57.6, 12.4]]) SP(n, x, y);
  }
}

/* ---------------------------------------------------------------- people of the kingdom */
const KP = { people: [], army: [], soldiers: [] };
const SENTRIES = [['gspear', 21.6, -5.9, true, 'idle'], ['gspear', 21.6, -3.3, true, 'idle'], ['gspear2', 30.0, -7.8, true, 'idle'], ['gspear2', 32.6, -3.6, true, 'idle'], ['gspear', 29.6, -2.4, false, 'idle'],
  ['monk', 11.0, -28.0, false, 'idle'], ['lancer', -21.8, 16.4, false, 'idle'], ['lancer', -21.6, 35.9, true, 'idle'],
  ['lancer', -8.2, -4.9, false, 'idle'], ['lancer', 2.6, -4.9, true, 'idle'], ['lancer', 4.6, 24.0, true, 'idle'], ['pawn', 7.7, 9.9, false, 'work'], ['pawn', 7.0, 11.0, true, 'work'], ['monk', 10.5, 34.0, true, 'idle']];
const VILLAGER_SPECS = [
  { model: 'm', hair: 'topete', hairColor: 1, skin: 2, eyes: 1, sig: '#4f7a5a', body: 'tee', weapon: null, head: null, back: null, beard: false },
  { model: 'f', hair: 'longo', hairColor: 4, skin: 1, eyes: 2, sig: '#8a3a5a', body: 'tee', weapon: null, head: null, back: null },
  { model: 'm', hair: 'buzz', hairColor: 0, skin: 4, eyes: 0, sig: '#a87a3a', body: 'hoodie', weapon: null, head: null, back: 'backpack', beard: true },
  { model: 'f', hair: 'rabo', hairColor: 2, skin: 3, eyes: 1, sig: '#3a5fa8', body: 'jacket', weapon: null, head: null, back: null },
];
const GUARD = sk => ({ model: 'mw', skin: sk, sig: '#3a5fa8', hairColor: 0, head: null });
function kingdomInit() {
  /* the hero's walk now goes through the kingdom: the gate, the market, the forge, up the stairs to the well, and back */
  if (!FROUTE.kingdom) {
    const i = FROUTE.findIndex((w, k) => k > 4 && Math.hypot(w[0] - 23.4, w[1] - 21.4) < 0.3);
    const loop = [[14.5, 19.2, 0], [8.2, 24.6, 0], [5.4, 26.1, 0], [1.2, 26.0, 0], [-1.4, 25.3, 3, 'idle'], [-5.8, 28.4, 0], [-7.6, 27.6, 3, 'idle'], [-8.0, 28.9, 0], [-12.5, 28.9, 0], [-19.0, 28.9, 0], [-22.6, 28.9, 0], [-22.6, 26.2, 2, 'idle'], [-22.6, 28.9, 0], [-22.6, 36.6, 0], [-22.6, 37.8, 3, 'idle'], [-22.6, 28.9, 0], [-12.5, 28.9, 0], [-8.0, 28.9, 0], [-3.0, 26.0, 0], [-1.6, 21.4, 0], [-1.0, 18.0, 0], [-1.0, 15.4, 0], [-1.0, 10.6, 0], [-2.0, 10.0, 3, 'search'], [-1.0, 10.6, 0], [-1.0, 15.4, 0], [-1.0, 18.0, 0], [-1.6, 21.4, 0], [1.2, 26.0, 0], [5.4, 26.1, 0], [8.2, 24.6, 0], [14.5, 19.2, 0], [23.4, 21.4, 0]];
    FROUTE.splice(i + 1, 0, ...loop); FROUTE.kingdom = true;
  }
  const W = (spec, pts, name, lines, speed = 0.55) => ({ spec, pts, i: 0, x: pts[0][0], y: pts[0][1], face: 0, anim: 'idle', t: Math.random() * 3, wait: Math.random() * 3, speed, name, lines, id: name });
  KP.people = [
    W(VILLAGER_SPECS[0], [[-3.6, 25.0], [0.6, 25.6], [-0.6, 27.2], [-4.0, 26.4]], 'Tomé', ['Bom dia, viajante!', 'O pão da banca está ótimo.', 'Viu os goblins a oeste?']),
    W(VILLAGER_SPECS[1], [[-6.8, 24.6], [-7.6, 27.8], [-4.4, 30.0], [-3.2, 26.6]], 'Clara', ['Dizem que a guerra vem aí.', 'Compre poções antes de sair.', 'O ferreiro faz espadas lindas.']),
    W(VILLAGER_SPECS[2], [[-4.6, 7.6], [2.6, 8.4], [-1.0, 14.0], [-1.8, 9.8]], 'Davi', ['Daqui de cima dá pra ver tudo.', 'O moinho voltou a girar.', 'O rei não sai do castelo.']),
    W(VILLAGER_SPECS[3], [[0.8, 18.8], [-1.0, 20.8], [2.4, 21.8]], 'Ana', ['Os soldados treinam no campo.', 'Cuidado na ponte!']),
    W(VILLAGER_SPECS[2], [[-28.6, -3.4], [-24.0, -3.0], [-23.6, 2.6], [-28.2, 3.0]], 'Seu Jorge', ['A colheita vai ser boa.', 'Os goblins foram embora pro leste.', 'Trigo, couve e abóbora.'], 0.4),
    W(VILLAGER_SPECS[0], [[-35.6, 3.6], [-35.4, -0.4], [-40.4, -1.2], [-41.0, 3.8]], 'Bento, o moleiro', ['O moinho mói o trigo da fazenda inteira.', 'A fazenda ficou quatro vezes maior!', 'Depois da vila goblin, a leste, ficam a Rubra e a Sombria.'], 0.4),
    W(VILLAGER_SPECS[3], [[-52.6, -4.0], [-46.0, -4.2], [-46.2, 6.6], [-52.4, 6.8]], 'Lúcia', ['Abóboras para o mês inteiro.', 'Dizem que há uma escola de magia atrás das montanhas.', 'Só enfrente as vilas se estiver em dia.'], 0.4),
    W(VILLAGER_SPECS[3], [[-28.0, 36.6], [-18.4, 36.6], [-19.8, 38.4], [-26.6, 38.2]], 'Marina, a capitã', ['Navios chegam toda semana.', 'Do farol se vê o mar inteiro.', 'A cidade agora atravessa o rio.'], 0.45),
    W(VILLAGER_SPECS[0], [[-25.8, 22.4], [-23.8, 23.0], [-24.0, 27.2], [-26.0, 27.0]], 'Teo, o taverneiro', ['A taverna nova abre todo dia.', 'A cidade dobrou de tamanho!', 'Pela passagem ao norte se chega à Academia Arcana.'], 0.4),
    W(VILLAGER_SPECS[2], [[10.6, -27.4], [12.6, -27.0], [12.2, -25.2], [10.4, -25.6]], 'Íris, a aprendiz', ['Bem-vindo à Academia Arcana.', 'As aulas de magia começam ao anoitecer.', 'O lago guarda segredos.'], 0.35),
    W(VILLAGER_SPECS[1], [[-26.2, 7.6], [-20.4, 7.2], [-20.6, 2.4]], 'Rosa', ['Bom dia! Quer uma maçã?', 'O espantalho espanta até goblin.'], 0.4),
    { spec: GUARD(0), pts: [[5.3, 24.4]], i: 0, x: 5.3, y: 24.4, face: Math.PI * 0.25, anim: 'idle', t: 0, wait: 99, guard: true, name: 'Guarda', id: 'guard1', lines: ['Alto lá! Ah, é você.', 'O reino está seguro.'] },
    { spec: GUARD(1), pts: [[5.3, 28.0]], i: 0, x: 5.3, y: 28.0, face: Math.PI * 0.25, anim: 'idle', t: 1, wait: 99, guard: true, name: 'Guarda', id: 'guard2', lines: ['Cuidado com os goblins a oeste.', 'Fique perto dos soldados na guerra.'] },
  ];
  /* the goblin army in formation inside the palisade, a brute in front */
  KP.army = [];
  const [gcx, gcy] = KG.gob.c;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) KP.army.push({ k: r === 3 ? 'tnt' : 'goblin', hx: gcx - 2.6 + r * 0.9, hy: gcy - 1.9 + c * 0.95, t: Math.random() * 3 });
  KP.army.push({ k: 'brute', hx: gcx - 4.4, hy: gcy, t: 0, boss: true });
  for (const u of KP.army) { u.x = u.hx; u.y = u.hy; u.left = true; u.st = 'idle'; }
  /* the red and shadow villages keep their own warband by the fire, facing their gate */
  KP.camps = GOB_VILLAGES.filter(v => v.tint).map(v => {
    const [cx, cy] = v.c, units = [];
    const dir = Math.cos(v.gateA) < 0 ? -1 : 1;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) units.push({ k: r === 2 ? 'tnt' : 'goblin', x: cx + dir * (0.4 + r * 0.9), y: cy - 1.4 + c * 0.95, t: Math.random() * 3 });
    units.push({ k: 'brute', x: cx + dir * 3.4, y: cy + 0.2, t: 0, boss: true });
    for (const s of [-1, 1]) units.push({ k: 'gspear', x: cx + dir * (v.r + 0.7), y: cy + s * 1.4, t: Math.random() * 3 });
    return { v, units };
  });
  /* the soldiers train in pairs at the war camp: partners face each other across the screen (the side-view sprites
     only turn left and right), close enough for the blades to meet. Pair i stands along the camp's long side. */
  KP.soldiers = [];
  /* pair centres in screen pixels around the camp's centre (a world step of x is (+16, +8) px, of y (-16, +8) px) */
  const CX = -2.2, CY = -5.55, toW = (sx, sy) => [CX + (sx / 16 + sy / 8) / 2, CY + (sy / 8 - sx / 16) / 2];
  const PAIRS = [[-42, -12], [42, -12], [-42, 16], [42, 16], [0, 40]];
  for (let k = 0; k < 10; k++) {
    const pair = k >> 1, b = k & 1, [px, py] = PAIRS[pair], [hx, hy] = toW(px + (b ? 14 : -14), py);
    KP.soldiers.push({ spec: GUARD(k % 3), pair, side: b, hx, hy, face: b ? Math.PI * 0.75 : -Math.PI * 0.25, anim: 'idle', t: Math.random() * 3 });
  }
  for (const s of KP.soldiers) { s.x = s.hx; s.y = s.hy; }
}
function peopleTick(dt) {
  for (const p of KP.people) {
    p.t += dt;
    if (p.guard || WAR.phase !== 'none' && false) { p.anim = 'idle'; continue; }
    if (p.wait > 0) { p.wait -= dt; p.anim = 'idle'; continue; }
    const g = p.pts[p.i], dx = g[0] - p.x, dy = g[1] - p.y, d = Math.hypot(dx, dy);
    if (d < 0.05) { p.i = (p.i + 1) % p.pts.length; p.wait = 2 + Math.random() * 4; continue; }
    p.anim = 'walk'; p.face = Math.atan2(dy, dx); const s = Math.min(d, p.speed * dt); p.x += dx / d * s; p.y += dy / d * s;
  }
  for (const u of KP.army) u.t += dt;
  for (const s of KP.soldiers) s.t += dt;
}
/* draw a person made from the hero sprite system */
function blitPerson(rb, cam, p) {
  const px = heroPixels(lookSpec(p.spec)), hf = heroFrame(p, p.t, p.spec.model);
  if (Math.abs(Math.cos(p.face) - Math.sin(p.face)) > 0.05) p.left = faceLeft(p.face);
  return blitHero(rb, cam, px, hf.f, hf.abs ? false : !!p.left !== hf.flipX, p.x, p.y, hf);
}
/* speech bubbles: each person talks now and then, and greets the hero when he passes close */
function talkLine(p, t) {
  const h = FH, near = Math.hypot(h.x - p.x, h.y - p.y) < 2.6;
  const seed = (p.id || p.name).length * 1.7 + (p.x | 0) * 0.3, cyc = (t * 0.11 + seed) % 1;
  if (!near && cyc > 0.32) return null;
  const k = Math.floor(t * 0.11 + seed) % p.lines.length;
  return p.lines[k];
}

/* ---------------------------------------------------------------- the war against the goblin village */
const WAR = { phase: 'none', t: 0, units: [], result: null, center: [-6, -2] };
function warStrength() { return typeof ratio === 'function' ? Math.min(1.2, ratio()) : 0.8; }
function startWar() {
  if (WAR.phase !== 'none') return;
  const r = warStrength();
  WAR.phase = 'march'; WAR.t = 0; WAR.result = null; WAR.r = r;
  WAR.units = [];
  /* 10 soldiers + the hero against 20 goblins and their brute: twice as many */
  KP.soldiers.forEach((s, i) => WAR.units.push({ side: 'k', spec: s.spec, x: s.x, y: s.y, face: -Math.PI / 2, hp: 3 + Math.round(2 * r), dmg: 1, hit: 0.3 + 0.45 * r, atkT: Math.random(), t: s.t, anim: 'walk', slot: [-2.4 - Math.floor(i / 5) * 1.0, -3.4 + (i % 5) * 1.1] }));
  KP.army.forEach((u, i) => WAR.units.push({ side: 'g', k: u.k, boss: u.boss, x: u.x, y: u.y, hp: u.boss ? 20 : u.k === 'tnt' ? 2 : 3, dmg: u.boss ? 2 : 1, hit: u.boss ? 0.6 : 0.5, atkT: Math.random(), t: u.t, st: 'run', left: false }));
  FH.fight = null; FH.atk = null; FH.flee = false;
  log('Guerra! A aldeia goblin marcha sobre o reino: 20 goblins e o brutamontes contra 10 soldados e você. Força do exército: ' + Math.round(r * 100) + '% (suas atividades da semana).', 'threat');
  G.onToast && G.onToast('A guerra começou');
}
function warTick(dt) {
  if (WAR.phase === 'none') return false;
  WAR.t += dt;
  const K = WAR.units.filter(u => u.side === 'k' && u.hp > 0), Gs = WAR.units.filter(u => u.side === 'g' && u.hp > 0);
  const h = FH, heroUp = !h.dead && !h.hidden;
  if (WAR.phase === 'march') {
    /* soldiers take their line, the goblins cross the bridge */
    let ready = 0;
    for (const u of K) { if (stepUnit(u, u.slot, 0.9, dt)) { ready++; u.anim = 'idle'; } u.t += dt; }
    /* goblins pour out of their gate, march down the east road and spread into a battle line facing the soldiers */
    const road = [[KG.gob.gate[0] - 0.4, KG.gob.gate[1]], [12.0, -2.6], [4.4, -1.2]];
    Gs.forEach((u, i) => {
      u.t += dt;
      if (!u.slot) u.slot = u.boss ? [0.9, -1.2] : [1.5 + (i % 3) * 0.75, -4.1 + Math.floor(i / 3) * 0.75];
      u.leg = u.leg || 0;
      const jy = ((i % 5) - 2) * 0.28, to = u.leg < 3 ? [road[u.leg][0], road[u.leg][1] + jy] : u.slot;
      if (stepFoe(u, to, u.leg === 3 ? 0.9 : 1.4, dt)) { if (u.leg < 3) u.leg++; else { u.st = 'idle'; u.inLine = true; u.left = true; } }
    });
    if (h.wait !== undefined && heroUp) stepTo(h, [-1.4, -1.2], SPEED.run, dt);
    if (WAR.t > 40 || Gs.every(u => u.inLine)) { WAR.phase = 'battle'; log('As linhas se chocam: segure a frente com os soldados!', 'threat'); }
    return true;
  }
  if (WAR.phase === 'battle') {
    const all = WAR.units.filter(u => u.hp > 0);
    for (const u of all) u.eng = 0;
    WAR.heroEng = 0;
    for (const u of all) {
      u.t += dt;
      const foes = all.filter(o => o.side !== u.side && o.hp > 0);
      if (u.side === 'g' && heroUp) foes.push({ hero: true, x: h.x, y: h.y, hp: G.hp, eng: WAR.heroEng });
      if (!foes.length) continue;
      /* spread out: a foe already fought by others is less attractive, so the lines engage one to one */
      let tgt = null, best = 1e9, sc = 1e9; for (const f of foes) { const d = Math.hypot(f.x - u.x, f.y - u.y), v = d + 1.6 * (f.eng || 0); if (v < sc) { sc = v; best = d; tgt = f; } }
      if (tgt.hero) WAR.heroEng++; else tgt.eng = (tgt.eng || 0) + 1;
      if (best > 0.75) { u.side === 'k' ? (stepUnit(u, [tgt.x, tgt.y], 1.0, dt), u.anim = 'run') : (stepFoe(u, [tgt.x, tgt.y], 0.95, dt)); continue; }
      if (u.side === 'k') { u.face = Math.atan2(tgt.y - u.y, tgt.x - u.x); u.anim = 'attack'; u.atk = u.atk || { s: 0 }; u.atk.s = (u.atk.s + dt / 0.6) % 1; }
      else { u.st = 'attack'; u.left = tgt.x - tgt.y < u.x - u.y; }
      u.atkT -= dt;
      if (u.atkT <= 0) {
        u.atkT = 1.0 + Math.random() * 0.5;
        if (Math.random() < u.hit) {
          if (tgt.hero) ruinsHurt(u.boss ? 14 : 6);
          else { tgt.hp -= u.dmg; tgt.flash = 0.1; if (tgt.hp <= 0) { tgt.dieT = 0; if (tgt.side === 'g') earn(tgt.boss ? 15 : 2); } }
        }
      }
    }
    /* the hero fights the nearest goblin */
    if (heroUp) {
      const gs = WAR.units.filter(u => u.side === 'g' && u.hp > 0);
      let tgt = null, best = 1e9; for (const g of gs) { const d = Math.hypot(g.x - h.x, g.y - h.y); if (d < best) { best = d; tgt = g; } }
      if (tgt) {
        turnTo(h, Math.atan2(tgt.y - h.y, tgt.x - h.x), dt, 10);
        if (h.atk) { const a = h.atk, pv = a.s; a.s += dt / a.dur; h.anim = 'attack'; if (pv < a.hitAt && a.s >= a.hitAt && Math.hypot(tgt.x - h.x, tgt.y - h.y) < 1.0 && Math.random() < 0.7) { const atk = heroStats(G.hero.spec).total.atk; tgt.hp -= 1 + Math.floor(atk / 10); tgt.flash = 0.1; if (tgt.hp <= 0) { tgt.dieT = 0; earn(tgt.boss ? 15 : 2); } } if (a.s >= 1) h.atk = null; }
        else if (best > 0.8) stepTo(h, [tgt.x, tgt.y], SPEED.run * 0.8, dt, 0.7);
        else h.atk = { kind: 'attack', s: 0, dur: 0.8, hitAt: 0.5 };
      }
    }
    for (const u of WAR.units) if (u.hp <= 0 && u.dieT !== undefined) u.dieT += dt;
    const k = WAR.units.filter(u => u.side === 'k' && u.hp > 0).length, g = WAR.units.filter(u => u.side === 'g' && u.hp > 0).length;
    if (!g || (!k && !heroUp) || WAR.t > 120) endWar(!g);
    return true;
  }
  if (WAR.phase === 'won' || WAR.phase === 'lost') {
    WAR.t += 0; WAR.after = (WAR.after || 0) + dt;
    if (WAR.after > 6) { WAR.phase = 'none'; WAR.after = 0; WAR.units = []; for (const u of KP.army) { u.x = u.hx; u.y = u.hy; } for (const s of KP.soldiers) { s.x = s.hx; s.y = s.hy; } FH.wp = 0; FH.wait = 2; }
    return true;
  }
  return false;
}
function endWar(won) {
  WAR.phase = won ? 'won' : 'lost'; WAR.after = 0;
  const alive = WAR.units.filter(u => u.side === 'k' && u.hp > 0).length;
  if (won) {
    const prize = ['dawnblade', 'cloak', 'tactical', 'ak'].find(id => !BAG[id]) || 'potion_l';
    log('Vitória! O reino resistiu com ' + alive + ' de 10 soldados de pé.', 'win');
    found(prize, 'O rei recompensou o herói com');
    earn(60, 'Saque de guerra');
  } else {
    log('Derrota. O exército recuou para o castelo; os goblins voltaram para a aldeia com o saque.', 'threat');
    if (!FH.dead) addPenalty('A guerra foi perdida.');
  }
  G.onToast && G.onToast(won ? 'Vitória na guerra!' : 'O exército recuou');
  G.onChange && G.onChange();
}
function stepUnit(u, p, sp, dt) { const dx = p[0] - u.x, dy = p[1] - u.y, d = Math.hypot(dx, dy); if (d < 0.08) return true; u.face = Math.atan2(dy, dx); u.anim = 'run'; const s = Math.min(d, sp * dt); u.x += dx / d * s; u.y += dy / d * s; return false; }
function stepFoe(u, p, sp, dt) { const dx = p[0] - u.x, dy = p[1] - u.y, d = Math.hypot(dx, dy); u.st = 'run'; if (d < 0.08) { u.st = 'idle'; return true; } u.left = dx - dy < 0; const s = Math.min(d, sp * dt); u.x += dx / d * s; u.y += dy / d * s; return false; }

/* draw everything the kingdom adds to the Ruins */
function drawKingdom(rb, cam, now, U) {
  RU.talkers = [];
  /* the windmill turns; sentries, woodcutters and a monk from the Tiny Swords and Spear Goblin packs */
  U(blitProp(rb, cam, 'smill' + (Math.floor(G.time * 5) % 4), 4.9, 3.6));
  U(blitProp(rb, cam, 'fort' + (Math.floor(G.time * 7) % 14), (KG.castle.x0 + KG.castle.x1) / 2, (KG.castle.y0 + KG.castle.y1) / 2));
  for (const [k, x, y, l, an] of SENTRIES) U(blitActor(rb, cam, k, an, G.time + x * 0.37, l, x, y));
  for (const p of KP.people) { const b = blitPerson(rb, cam, p); U(b); if (b) { RU.talkers.push({ id: p.id, bb: b, text: talkLine(p, G.time) }); } }
  if (WAR.phase === 'none') {
    for (const u of KP.army) U(blitActor(rb, cam, u.k, 'idle', u.t, false, u.x, u.y));
    KP.soldiers.forEach((s, i) => {
      /* sparring drill: in each pair one strikes and the other takes it on the shield, then they swap; every few
         exchanges the pair steps back for a breath. The blades meet halfway, with a spark. */
      const T = 1.5, off = s.pair * 0.37, cyc = ((G.time + off) / T), turn = Math.floor(cyc) % 2, ph = cyc % 1;
      const rest = Math.floor((G.time + off) / (T * 4)) % 3 === 2;
      s.face = s.side ? Math.PI * 0.75 : -Math.PI * 0.25;
      if (rest) { s.anim = 'idle'; s.atk = null; }
      else if (turn === s.side) {
        /* the striker: the swing lands at 55% */
        s.anim = 'attack'; s.atk = s.atk || { s: 0 }; s.atk.s = Math.min(0.99, ph * 1.15);
        if (s.lastPh !== undefined && s.lastPh < 0.55 && ph >= 0.55 && SCENE === 'forest') {
          const mate = KP.soldiers[i ^ 1]; sparks((s.x + mate.x) / 2, (s.y + mate.y) / 2, 0.75, 5);
        }
      } else {
        /* the partner braces and recoils when the blow lands */
        s.atk = null; s.anim = ph > 0.55 && ph < 0.8 ? 'hurt' : 'idle';
      }
      s.lastPh = ph;
      U(blitPerson(rb, cam, s));
    });
  } else {
    for (const u of WAR.units) {
      if (u.hp <= 0 && (u.dieT || 0) > 0.7) continue;
      if (u.side === 'k') { if (u.hp <= 0) u.anim = 'hurt'; U(blitPerson(rb, cam, u)); }
      else U(blitActor(rb, cam, u.k, u.hp <= 0 ? (ACTORS[u.k].anims.death ? 'death' : 'idle') : u.st, u.t, u.left, u.x, u.y, u.flash > 0 ? (u.flash -= 0.016, 1) : 0));
    }
  }
  /* goblins shout from the village now and then */
  if (WAR.phase === 'none' && KP.army.length && ((G.time * 0.1) % 1) < 0.25) { const u = KP.army[Math.floor(G.time * 0.1) % KP.army.length]; const [sx, sy] = proj(cam, u.x, u.y, 0); RU.talkers.push({ id: 'gob', bb: [sx - 6, sy - 26, sx + 6, sy], text: ['Grrr!', 'Ataque ao reino!', 'Fogo nas casas!'][Math.floor(G.time * 0.1) % 3] }); }
  { const F = KG.forge; let bb = null; for (const [x, y, z] of [[F.x0, F.y0, 2.6], [F.x1, F.y0, 0], [F.x0, F.y1, 0], [F.x1, F.y1, 0], [F.x1, F.y1, 2.6], [F.x0, F.y0, 0]]) { const [sx, sy] = proj(cam, x, y, z); bb = bb ? [Math.min(bb[0], sx), Math.min(bb[1], sy), Math.max(bb[2], sx), Math.max(bb[3], sy)] : [sx, sy, sx, sy]; } RU.npcBB.push({ id: 'forge', bb }); }
  /* the whole stall answers a tap, not only Lia */
  { let bb = null; for (const [x, y, z] of [[-6.3, 21.9, 1.5], [-4.9, 21.9, 1.5], [-6.3, 22.9, 0], [-4.9, 22.9, 0]]) { const [sx, sy] = proj(cam, x, y, z); bb = bb ? [Math.min(bb[0], sx), Math.min(bb[1], sy), Math.max(bb[2], sx), Math.max(bb[3], sy)] : [sx, sy, sx, sy]; } RU.npcBB.push({ id: 'merchant', bb }); }
  /* the hearth burns and throws sparks now and then */
  if (FIRE_SPR.ready) { const F = KG.forge; U(blitFire(rb, cam, F.x1 + 0.75, F.y0 + 0.65, Math.floor((now || 0) / 80) % FIRE_SPR.n)); }
  if (FIRE_SPR.ready) U(blitFire(rb, cam, KG.gob.c[0] - 1.4, KG.gob.c[1] + 0.4, Math.floor((now || 0) / 95) % FIRE_SPR.n));
  U(drawSails(rb, cam, G.time));
  drawCamps(rb, cam, now, U);
}
/* the windmill's four sails turn in the plane that faces the camera: lattice frames with cloth, drawn every frame */
function drawSails(rb, cam, t) {
  const [mx, my] = KG.mill, hx = mx + 1.12, hy = my + 1.12, hz = 3.32, R = 2.5, ux = Math.SQRT1_2, uy = -Math.SQRT1_2;
  const H = proj(cam, hx, hy, hz), d = H[2] + 0.3;
  const pt = (s, q, a) => { const ca = Math.cos(a), sa = Math.sin(a), du = s * ca - q * sa, dz = s * sa + q * ca; return proj(cam, hx + ux * du, hy + uy * du, hz + dz); };
  const frame = packHex('#4e3524'), cloth = packHex('#efe6d4'), clothD = packHex('#d4c7ac');
  let bb = null;
  for (let k = 0; k < 4; k++) {
    const a = t * 1.1 + k * Math.PI / 2, O = pt(0.3, -0.06, a), A = pt(R, -0.06, a), B = pt(0.3, 0.52, a);
    const e1x = A[0] - O[0], e1y = A[1] - O[1], e2x = B[0] - O[0], e2y = B[1] - O[1], det = e1x * e2y - e1y * e2x; if (Math.abs(det) < 1e-6) continue;
    const xs = [O[0], A[0], B[0], A[0] + e2x], ys = [O[1], A[1], B[1], A[1] + e2y];
    const X0 = Math.max(0, Math.floor(Math.min(...xs))), X1 = Math.min(rb.w - 1, Math.ceil(Math.max(...xs))), Y0 = Math.max(0, Math.floor(Math.min(...ys))), Y1 = Math.min(rb.h - 1, Math.ceil(Math.max(...ys)));
    if (X0 > X1 || Y0 > Y1) continue;
    for (let Y = Y0; Y <= Y1; Y++) for (let X = X0; X <= X1; X++) {
      const px = X + 0.5 - O[0], py = Y + 0.5 - O[1], s = (px * e2y - py * e2x) / det, q = (e1x * py - e1y * px) / det;
      if (s < 0 || s > 1 || q < 0 || q > 1) continue;
      const i = Y * rb.w + X; if (rb.dep[i] > d) continue;
      const edge = q < 0.2 || q > 0.86 || s > 0.95, slat = (s * 8) % 1 < 0.16;
      rb.col[i] = edge || slat ? frame : ((s * 8 | 0) % 2 ? cloth : clothD); rb.dep[i] = d; rb.part[i] = 80000; rb.obj[i] = -1; rb.mat[i] = -1;
    }
    bb = bb ? [Math.min(bb[0], X0), Math.min(bb[1], Y0), Math.max(bb[2], X1), Math.max(bb[3], Y1)] : [X0, Y0, X1, Y1];
  }
  return bb;
}
/* recoloured goblins: the green skin turns red (Vila Rubra) or violet in a darker outfit (Vila Sombria) */
function goblinTints() {
  if (ATLAS.act_goblin_r || !ATLAS.act_goblin) return;
  for (const k of ['goblin', 'tnt', 'brute', 'gspear']) {
    const P = ATLAS['act_' + k]; if (!P) continue;
    for (const t of ['r', 'b']) {
      const px = new Uint32Array(P.px);
      for (let i = 0; i < px.length; i++) {
        const c = px[i]; if (!c) continue;
        let r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255;
        if (g > r + 6 && g > b + 6) { if (t === 'r') { const nr = g * 1.08, ng = r * 0.5, nb = b * 0.55; r = nr; g = ng; b = nb; } else { const nr = g * 0.62, ng = r * 0.42, nb = g * 0.98; r = nr; g = ng; b = nb; } }
        else if (t === 'b') { r *= 0.78; g *= 0.74; b *= 0.9; }
        px[i] = packRGB(Math.min(255, r) | 0, Math.min(255, g) | 0, Math.min(255, b) | 0);
      }
      px.sh = P.px.sh; ATLAS['act_' + k + '_' + t] = { w: P.w, h: P.h, px };
    }
  }
}
function drawCamps(rb, cam, now, U) {
  goblinTints();
  for (const C of KP.camps || []) {
    const fighting = GOB_FIGHT.v === C.v;
    for (const u of C.units) {
      u.t += 0.016;
      const b = blitActor(rb, cam, u.k + '_' + C.v.tint, fighting ? 'attack' : 'idle', u.t, Math.cos(C.v.gateA) < 0, u.x, u.y);
      if (b) { U(b); RU.npcBB.push({ id: 'gob_' + C.v.id, name: C.v.name, bb: b }); }
    }
    const boss = C.units.find(u => u.boss), [bx, by] = proj(cam, boss.x, boss.y, 1.6);
    if (!fighting && ((G.time * 0.12 + C.v.lvl * 0.37) % 1) < 0.45) RU.talkers.push({ id: 'gob_' + C.v.id, bb: [bx - 4, by - 30, bx + 4, by], text: C.v.name + ' · nível ' + C.v.lvl + ': desafie se for capaz!' });
    if (FIRE_SPR.ready) U(blitFire(rb, cam, C.v.c[0] - 1.4, C.v.c[1] + 0.4, Math.floor((now || 0) / 95) % FIRE_SPR.n));
    if (fighting && Math.random() < 0.3) { const u = C.units[(Math.random() * C.units.length) | 0]; sparks(u.x + 0.2, u.y, 0.6, 8); }
  }
}
/* ---------------------------------------------------------------- challenging a village (owner, 2026-12-08, part 11: "o heroi para desafiar elas
   precisa sempre estar em dia com suas obrigações e ao enfrentar gera uma possibilidade de ganhar e dropar itens raros") */
const GOB_FIGHT = { v: null, t: 0 };
function weekUpToDate() {
  const W_ = G.week || {}, due = W_.due || 0, done = W_.done || 0, pens = (G.penalties || []).filter(p => !p.done).length;
  return { ok: done >= due && !pens, done, due, pens };
}
function winChance(V) {
  const s = heroStats(G.hero.spec).total, pow = s.atk + s.def;
  return Math.max(0.1, Math.min(0.9, V.win + Math.max(-0.15, Math.min(0.2, (pow - V.need) * 0.012)) + 0.1 * ((typeof ratio === 'function' ? ratio() : 0.8) - 0.8)));
}
const todayKey = () => new Date().toISOString().slice(0, 10);
function challengeVillage(id) {
  const V = GOB_VILLAGES.find(v => v.id === id); if (!V || !V.tint) return;
  META.gob = META.gob || {};
  const st = weekUpToDate();
  if (!st.ok) {
    const body = modalHead(V.name, 'Nível ' + V.lvl + ' · só aceita desafio de quem está em dia');
    const p = document.createElement('p'); p.className = 'note';
    p.textContent = 'Para desafiar a ' + V.name + ' o herói precisa estar em dia com as obrigações da semana. ' + (st.due > st.done ? 'Feitas até hoje: ' + st.done + ' de ' + st.due + '. ' : '') + (st.pens ? 'Penalidades pendentes: ' + st.pens + '. ' : '') + 'Cumpra o que falta no app e volte aqui.';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn primary'; b.textContent = 'Entendi'; b.addEventListener('click', closeModal);
    body.append(p, b); return;
  }
  if (META.gob[id] === todayKey()) { showToast('A ' + V.name + ' ainda se recupera da última batalha. Volte amanhã.'); return; }
  if (GOB_FIGHT.v || WAR.phase !== 'none') { showToast('Agora não: já há uma batalha em andamento'); return; }
  const pc = Math.round(winChance(V) * 100);
  askEnter(V.name, 'Nível ' + V.lvl + ' · chance de vitória ' + pc + '%', 'Desafiar a ' + V.name + '? Vencendo, o herói leva moedas e pode ganhar itens raros. Uma batalha por dia.', () => {
    META.gob[id] = todayKey(); GOB_FIGHT.v = V; GOB_FIGHT.t = 0;
    lookAt(V.c[0], V.c[1]); showToast('Batalha na ' + V.name + '!');
    log('O herói desafiou a ' + V.name + ' (nível ' + V.lvl + ', chance de ' + pc + '%).', 'threat');
    setTimeout(() => finishChallenge(V), 3600);
  }, 'Desafiar');
}
function rollTier(drop) { let r = Math.random(); for (const [t, p] of Object.entries(drop)) { if ((r -= p) < 0) return t; } return 'raro'; }
function dropItem(tier) {
  const pool = ITEM_LIST.filter(it => it.r === tier && EQUIP_SLOTS.includes(it.slot) && !it.reward && ICON_IDX[it.id] !== undefined);
  return pool.length ? pool[(Math.random() * pool.length) | 0].id : null;
}
function finishChallenge(V) {
  GOB_FIGHT.v = null;
  const won = Math.random() < winChance(V), body = modalHead(won ? 'Vitória na ' + V.name + '!' : 'O herói recuou', V.name + ' · nível ' + V.lvl);
  const wrap = document.createElement('div'); wrap.className = 'chest-pop';
  const p = document.createElement('p');
  if (won) {
    const coins = V.coins[0] + Math.round(Math.random() * (V.coins[1] - V.coins[0])); earn(coins, 'Saque da ' + V.name);
    const got = [dropItem(rollTier(V.drop))]; if (Math.random() < V.extra) got.push(dropItem(rollTier(V.drop)));
    const row = document.createElement('div'); row.className = 'acts';
    for (const id of got.filter(Boolean)) { found(id, 'Saque da ' + V.name); const c = cellEl(id, 56); c.disabled = true; row.append(c); }
    p.textContent = coins + ' moedas e ' + got.filter(Boolean).map(id => ITEM[id].name + ' (' + RARITY[ITEM[id].r].label.toLowerCase() + ')').join(' e ') + '.';
    wrap.append(p, row);
    log('Vitória na ' + V.name + ': ' + p.textContent, 'win');
  } else {
    p.textContent = 'Os goblins resistiram. Nada foi perdido: amanhã há nova chance. Equipamentos melhores e uma semana em dia aumentam a chance de vitória.';
    wrap.append(p); log('O herói recuou da ' + V.name + '.', 'sys');
  }
  const done = document.createElement('button'); done.type = 'button'; done.className = 'btn primary'; done.textContent = 'Fechar'; done.addEventListener('click', closeModal);
  wrap.append(done); body.append(wrap);
  updateHUD(); if (A.open) buildSlots(); metaSave(true);
}

/* ---------------------------------------------------------------- inside the forge (a small scene of its own) */
const SH = { x: 5.4, y: 3.8, face: Math.PI, anim: 'idle', t: 0, left: true, hidden: false };
function smithyGround(x, y) {
  if (x >= 0 && x <= 7 && y >= 0 && y <= 6) {
    const pl = Math.floor(y * 2.4), off = (pl % 2) * 0.37, fx = ((x * 0.8 + off) % 1 + 1) % 1;
    const c = ['#8a6243', '#7d583c', '#6e4d34'].map(packHex)[h2(Math.floor(x * 0.8 + off), pl, 5) < 0.25 ? 2 : h2(Math.floor(x * 0.8 + off), pl, 6) < 0.5 ? 0 : 1];
    if (((y * 2.4) % 1) < 0.07 || fx < 0.025) return packHex('#4e3524');
    return c;
  }
  return packHex('#0d1016');
}
function buildSmithyEnv() {
  const prims = [], sprites = [];
  const P = (p) => { const obj = ENV_OBJ++; OBJ_LINE.set(obj, 'mat'); p.obj = obj; p.part = newPart(); p.layer = false; if (p.br === undefined) bound(p); prims.push(p); return p; };
  const box = (x0, y0, z0, x1, y1, z1, m) => P(P_aabb(x0, y0, z0, x1, y1, z1, m));
  const stone = M('sStone', '#8c857b'), stoneD = M('sStoneD', '#6a645c'), wood = M('sWood', '#8a5c38'), woodD = M('sWoodD', '#5e3f27'), metal = M('sMetal', '#9aa3ad'), metalD = M('sMetalD', '#4c545c'), coal = M('sCoal', '#ff8a3a', { emit: true }), water = M('sWater', '#3f7fa6'), lamp = M('sLamp', '#ffe9a8', { emit: true }), red = M('sRed', '#a8323a'), blue = M('sBlue', '#3a5fa8');
  ROCK_MATS.add(stone);
  /* back walls only, so the room is seen from outside */
  box(-0.3, -0.3, 0, 0, 6, 2.5, stone); box(-0.3, -0.3, 0, 7, 0, 2.5, stone);
  box(0, 6, 0, 7, 6.2, 0.25, stoneD); box(7, 0, 0, 7.2, 6.2, 0.25, stoneD);
  for (const y of [1.6, 3.2, 4.8]) box(-0.05, y - 0.06, 0, 0, y + 0.06, 2.5, woodD);
  /* the hearth with its hood and chimney */
  box(0.2, 0.2, 0, 2.2, 1.6, 0.45, stoneD); box(0.45, 0.45, 0.45, 1.95, 1.35, 0.5, coal);
  { const h = hullLocal([1.2, 0.9, 1.5], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[1, 0, 0.6, 1.0], [-1, 0, 0.6, 1.0], [0, 1, 0.8, 0.7], [0, -1, 0.8, 0.7], [0, 0, -1, 0], [0, 0, 1, 0.6]], stoneD); h.bc = [1.2, 0.9, 1.8]; h.br = 1.4; P(h); }
  box(0.8, 0.5, 2.1, 1.6, 1.3, 2.5, stoneD);
  /* quench trough, grindstone, workbench, weapon rack, shields */
  box(2.6, 0.15, 0, 3.8, 0.75, 0.5, wood); box(2.7, 0.25, 0.45, 3.7, 0.65, 0.47, water);
  P(P_cyl([5.2, 0.9, 0.55], [5.4, 0.9, 0.55], 0.4, stone)); box(5.0, 0.7, 0, 5.6, 1.1, 0.25, woodD);
  box(4.4, 4.9, 0, 6.6, 5.6, 0.75, wood); box(4.6, 5.0, 0.75, 4.9, 5.4, 0.85, metalD); box(5.5, 5.1, 0.75, 6.3, 5.25, 0.79, metal);
  box(3.9, -0.05, 0.4, 6.7, 0.02, 0.5, woodD); box(3.9, -0.05, 1.7, 6.7, 0.02, 1.8, woodD);
  for (let k = 0; k < 6; k++) { const x = 4.1 + k * 0.45; box(x - 0.03, 0.02, 0.5, x + 0.03, 0.06, 1.65, metal); box(x - 0.12, 0.02, 0.6, x + 0.12, 0.07, 0.66, woodD); }
  for (const [y, m] of [[2.4, red], [4.0, blue]]) { P(P_cyl([0.0, y, 1.4], [0.06, y, 1.4], 0.42, m)); P(P_cyl([0.06, y, 1.4], [0.09, y, 1.4], 0.12, metal)); }
  P(P_cyl([3.5, 3.0, 2.3], [3.5, 3.0, 2.5], 0.02, metalD)); P(P_sph([3.5, 3.0, 2.2], 0.12, lamp));
  for (const [n, x, y] of [['barrel', 6.4, 1.2], ['crate', 6.4, 2.0], ['fbarrel', 0.6, 5.2], ['fcrate2', 1.3, 5.5], ['fsack', 6.5, 3.0], ['fwater', 0.5, 3.6], ['fstump', 5.0, 5.4]]) sprites.push({ name: n, x, y });
  return { prims, layers: [], winGlow: [], sprites };
}
function smithyTick(dt) { SH.t += dt; G.time += dt; SH.anim = 'idle'; SH.face = Math.PI * 0.85; for (const n of RU.npcs) n.t += dt; RU.smithT = (RU.smithT || 0) + dt; }
function drawSmithy(rb, cam, now, U) {
  RU.talkers = []; RU.npcBB = [];
  const b = blitActor(rb, cam, 'smith', 'idle', RU.smithT || 0, false, 2.8, 2.6); U(b);
  if (b) { RU.npcBB.push({ id: 'smithIn', name: 'Bruno, o ferreiro', bb: b }); RU.talkers.push({ id: 'smithIn', bb: b, text: ['Bem-vindo à forja!', 'Clique em mim para ver as armas.', 'O ferro está no ponto.'][Math.floor(G.time / 5) % 3] }); }
  if (FIRE_SPR.ready) U(blitFire(rb, cam, 1.2, 0.95, Math.floor((now || 0) / 95) % FIRE_SPR.n));
}
