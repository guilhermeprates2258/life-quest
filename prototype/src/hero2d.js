'use strict';
/* =====================================================================
   HERO — the Warrior sprite sheet (Clembod), used as drawn. The look
   and the loadout only swap palette ramps: hair, skin, eyes, cape
   (signature color), armor (outfit) and blade (weapon).
   The sprite is a side view: it faces screen-right, or is mirrored.
   ===================================================================== */
const HW = { cw: 72, ch: 44, cols: 8, ax: 27, ay: 43 };
const HANIM = { idle: [0, 6], run: [6, 8], attack: [14, 12], crouch: [26, 6], hurt: [32, 4], jump: [36, 3], lie: [39, 1] };
const WO = { H: '#7d311a', h: '#4d0f0a', S: '#fcdca0', o: '#ec8d2f', A: '#7e8e93', a: '#3f4b4e', C: '#560b28', c: '#320632', w: '#c3cbdb', l: '#8173a8', e: '#2e5887' };
const ARMOR = { tee: ['#b9a98a', '#75684f'], hoodie: ['#7f9366', '#45553a'], jacket: null, vest: ['#7088b3', '#33456b'], cape: ['#565b6b', '#24272f'] };
const BLADE = { pipe: ['#9d9ba3', '#6a6878'], bat: ['#cf9f66', '#8a5d3a'], machete: null, axe: ['#e58573', '#a03a3a'], gateaxe: ['#ffd76a', '#c98a2c'], signedbat: ['#f2c14e', '#a8742c'], hammer: ['#9d9ba3', '#6a6878'] };
const HERO_PX = new Map();
const WK = { H: packHex(WO.H), h: packHex(WO.h), S: packHex(WO.S), o: packHex(WO.o), A: packHex(WO.A), a: packHex(WO.a), C: packHex(WO.C), c: packHex(WO.c), W: packHex('#fcfcfc'), w: packHex(WO.w), l: packHex(WO.l), g: packHex('#f2bf57'), b: packHex('#b05f28'), k: packHex('#2c2c2c'), d: packHex('#120022') };
const STUB = '#f0c88e', SKIN_HI = '#fe0203', ARM_MID = '#fe0204';
const isBlade = c => c === WK.W || c === WK.w || c === WK.l;
const isHair = c => c === WK.H || c === WK.h;
/* ---- per-frame editing: every edit works inside one 72×44 cell of a copy of the sheet */
function cellOps(px, aw, f) {
  const cx = (f % HW.cols) * HW.cw, cy = Math.floor(f / HW.cols) * HW.ch;
  const I = (x, y) => (cy + y) * aw + cx + x;
  const inb = (x, y) => x >= 0 && y >= 0 && x < HW.cw && y < HW.ch;
  const get = (x, y) => inb(x, y) ? px[I(x, y)] : 0;
  const set = (x, y, c) => { if (inb(x, y)) px[I(x, y)] = c; };
  return { get, set, inb };
}
function faceBox(o) {
  let x0 = 99, y0 = 99, x1 = -1, y1 = -1;
  for (let y = 0; y < HW.ch; y++) for (let x = 0; x < HW.cw; x++) if (o.get(x, y) === WK.S) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : [x0, y0, x1, y1];
}
/* remove a set of pixels: holes inside the body are filled with the commonest neighbour, the rest goes transparent */
function erase(o, list, fillC, noFill) {
  const key = (x, y) => y * 100 + x, S = new Set(list.map(p => key(p[0], p[1])));
  for (const [x, y] of list) o.set(x, y, 0);
  if (noFill) return;
  for (let pass = 0; pass < 4; pass++) {
    const add = [];
    for (const [x, y] of list) {
      if (o.get(x, y)) continue;
      const cnt = new Map(); let n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const c = o.get(x + dx, y + dy); if (c) { n++; cnt.set(c, (cnt.get(c) || 0) + 1); } }
      if (n >= 6) { let best = 0, bc = 0; for (const [c, v] of cnt) if (v > bc && c !== WK.g) { bc = v; best = c; } add.push([x, y, fillC || best]); }
    }
    if (!add.length) break;
    for (const [x, y, c] of add) o.set(x, y, c);
  }
}
/* hair styles: 13 columns (dx −10…+2 from the front of the face), first row is dy −6 from the top of the face.
   H base · h dark · L light · B bead · S skin · o skin shade */
const HAIR_T = {
  topete: [
    '..........LH.', '......hHHLLHH', '....hHHHLLHHH', '...hHHHHHLHHh', '..hHHHHHHHHh.', '..hHHHHH.....', '..hhHH.......', '...hHS.......', '....oS.......', '....oS.......', '.....o.......'],
  dreads: [
    '.............', '....hHHHHh...', '...HHLHHLHHh.', '..HhHHhHHhHHh', '..HhHLhHHhHh.', '.HHhHHhH...H.', '.HhHhH.....h.', '.HhHhH.....H.', '.LhHhL.....B.', '.HhLhH.......', '.HhHhH.......', '.HhHhH.......', '.HhHhh.......', '.Bh.Bh.......', '.H..H........', '.h..h........'],
  cacheado: [
    '....HLHHLH...', '..HLHHhHHLHH.', '.HHhHLHHhHHLH', 'HLHHhHHLHHhHH', 'HHhHLHhHHLHHh', 'hHLHHhHH...Hh', 'HHhHLH.....HL', 'HLHHhH.....hH', 'hHHLHH......h', 'HHhHHh.......', 'HLHHLH.......', '.HHhHH.......', '.hHLHh.......', '..hHh........'],
  longo: [
    '.............', '.....HHHHH...', '...HHLLHHHHH.', '..HHLLHHHHHHh', '..HLLHHHHHHHh', '.HHLHHHHHHHHh', '.HHLHH.....Hh', '.HHLHH......h', '.HHLHH......h', '.HHLHH......h', '.HHLHH.......', '.HHLHH.......', '.HHLHH.......', '.HHLHH.......', '.HHLHh.......', '.HHLHh.......', '.HHHHh.......', '..HHh........', '..hh.........'],
  buzz: [
    '.............', '.............', '.....hHHHh...', '...hHHhHHHHh.', '..hHhHHHhHHh.', '..hHHhH......', '..hhHS.......', '...hoS.......', '....oS.......', '....oS.......', '.....o.......'],
  coque: [
    '.hH..........', 'hHLh..hHHHh..', 'hHHhhHHLLHHh.', '.hhHHHLLHHHHh', '..hHHHHHHHHh.', '..hHHHH......', '..hHHS.......', '...hoS.......', '....oS.......', '....oS.......', '.....o.......'],
  afro: [
    '....hHLHHh...', '..hHLHHhHLHh.', '.hHHhHLHHhHHh', '.HLHHhHHLHHhH', '.HHhHLHhHHLHh', '.hHLHHhH...h.', '.hHhHLH......', '..hHhHS......', '...hoS.......', '....oS.......', '.....o.......'],
  rabo: [
    '.............', '.....HHHHH...', '.hHhHHLLHHHH.', 'hHLHHLLHHHHHh', 'hHHhHLHHHHHHh', 'hHh.HLHHH..Hh', 'hHH.HH......h', 'hLH.hH.......', '.HHh.........', '.hLH.........', '..HHh........', '..hLH........', '...hh........'],
  trancas: [
    '.............', '.....HHHHH...', '...HHLLHHHHH.', '..HHLHHHHHHHh', '..HLHHHHHHHHh', '..HHHHHH...Hh', '..hHHH......H', '...HhH......h', '...hHh......H', '...HhH......h', '...hHh......H', '...HhH......h', '...hHh......B', '...HhH.......', '...hHh.......', '....B........'],
  chanel: [
    '.............', '.....HHHHH...', '...HHLLHHHHH.', '..HHLLHHHHHHh', '..HLLHHHHHHHh', '..HLHHHH...Hh', '..HLHH.....Hh', '..HLHH......h', '..HLHH......h', '..HLHH.......', '..HLHH.......', '..hHHH.......', '...hh........'],
};
const HAIR_BY = {
  m: [['topete', 'Topete'], ['dreads', 'Rastafári'], ['buzz', 'Raspado'], ['coque', 'Coque'], ['afro', 'Black power']],
  f: [['cacheado', 'Cacheado'], ['longo', 'Liso longo'], ['chanel', 'Liso curto'], ['rabo', 'Rabo de cavalo'], ['trancas', 'Tranças']],
};
const HAIR_LONG = { longo: 1, cacheado: 1, trancas: 1, dreads: 1, rabo: 1 };
const HAIR_LIGHT = '#fe0102', BEAD = packHex('#f2bf57');
function restyleHair(o, fb, style) {
  const T = HAIR_T[style]; if (!T) return false;
  const hair = [];
  for (let y = 0; y < HW.ch; y++) for (let x = 0; x < HW.cw; x++) if (isHair(o.get(x, y))) hair.push([x, y]);
  if (!fb) { /* back view: short styles keep only the crown */
    if (!HAIR_LONG[style]) { let hy0 = 99; for (const p of hair) if (p[1] < hy0) hy0 = p[1]; erase(o, hair.filter(p => p[1] > hy0 + 7), 0, true); }
    return true;
  }
  erase(o, hair);
  const col = { H: WK.H, h: WK.h, L: packHex(HAIR_LIGHT), B: BEAD, S: WK.S, o: WK.o };
  for (let r = 0; r < T.length; r++) for (let c = 0; c < 13; c++) { const ch = T[r][c]; if (ch !== '.') o.set(fb[2] - 10 + c, fb[1] - 6 + r, col[ch]); }
  return true;
}
/* the male model: cropped hair, a jaw shadow, and the skirt cut into a tunic over the legs */
function makeMale(o, fb, keepHair, beard, f) {
  if (!keepHair) {
    const hair = [];
    let hy0 = 99;
    for (let y = 0; y < HW.ch; y++) for (let x = 0; x < HW.cw; x++) if (isHair(o.get(x, y))) { hair.push([x, y]); if (y < hy0) hy0 = y; }
    if (!fb) erase(o, hair.filter(([x, y]) => y > hy0 + 7), 0, true);
    else {
      const [x0, y0, x1, y1] = fb, mid = y0 + 3, cut = [];
      for (const [x, y] of hair) {
        if (y > y1 || (x > x1 && y > y0 + 1) || (x < x0 - 5 && y > y0 - 2)) cut.push([x, y]);
        else if (x < x0 && y > mid) { if (x >= x0 - 2 && y < y1) o.set(x, y, x === x0 - 2 ? WK.o : WK.S); else cut.push([x, y]); }
      }
      erase(o, cut, 0, true);
    }
  }
  if (!fb) return;
  const [x0, y0, x1, y1] = fb;
  /* heavier brow, no lashes, jaw shadow */
  for (let x = x0; x <= x1; x++) { if (o.get(x, y1) === WK.S && o.get(x, y1 + 1) !== WK.S) o.set(x, y1, packHex(STUB)); }
  /* beard */
  if (beard === 'full' || beard === 'goatee') {
    const stub = packHex(STUB), isSk = c => c === WK.S || c === WK.o || c === stub;
    const full = beard === 'full';
    for (let x = x0 - 1; x <= x1 + 1; x++) {
      const front = x >= x1;
      if (isSk(o.get(x, y1)) && (full || x >= x0 + 2)) o.set(x, y1, WK.h);
      if (isSk(o.get(x, y1 - 1)) && (full ? x !== x1 - 1 : x === x1)) o.set(x, y1 - 1, full && !front ? WK.H : WK.h);
      if (full && x <= x0 && isSk(o.get(x, y1 - 2))) o.set(x, y1 - 2, WK.H);
      if (x >= x0 + 1 && x <= x1 && !o.get(x, y1 + 1)) o.set(x, y1 + 1, WK.h);
      if (full && x >= x0 + 2 && x <= x1 - 1 && !o.get(x, y1 + 2)) o.set(x, y1 + 2, WK.h);
    }
  }
  /* a man's torso: no bust shadow, no waist, wider shoulders, bare muscular arms */
  const isAr = c => c === WK.A || c === WK.a;
  const tx0 = x0 - 2, tx1 = x1 + 2;
  for (let y = y1 + 2; y <= y1 + 4; y++) for (let x = x0; x <= x1 + 1; x++) if (o.get(x, y) === WK.a && o.get(x, y - 1) === WK.A && isAr(o.get(x - 1, y)) && isAr(o.get(x + 1, y))) o.set(x, y, WK.A);
  for (let y = y1 + 3; y <= y1 + 6; y++) for (let x = tx0; x <= tx1; x++) {
    if (o.get(x, y)) continue;
    let l = 0, r = 0; for (let k = 1; k <= 2; k++) { if (isAr(o.get(x - k, y))) l = 1; if (isAr(o.get(x + k, y))) r = 1; }
    if (l && r) o.set(x, y, WK.a);
  }
  /* pec line and a centre seam so the chest reads flat and broad */
  const cxm = Math.round((x0 + x1) / 2) + 1;
  if (o.get(cxm, y1 + 3) === WK.A && o.get(cxm - 2, y1 + 3) === WK.A && o.get(cxm + 2, y1 + 3) === WK.A) { o.set(cxm - 1, y1 + 3, WK.a); o.set(cxm + 1, y1 + 3, WK.a); o.set(cxm, y1 + 4, WK.a); }
  const arm = [];
  for (let y = 0; y <= y1 + 6; y++) for (let x = 0; x < HW.cw; x++) { const c = o.get(x, y); if (isAr(c) && (x < tx0 || x > tx1) && y > y1 - 2) arm.push([x, y, c]); }
  const mid = packHex(ARM_MID);
  for (const [x, y, c] of arm) o.set(x, y, c === WK.A ? WK.S : mid);
  /* bare fists instead of dark gloves at the end of each arm */
  for (let pass = 0; pass < 2; pass++) { const add = [], isArm = c => c === WK.S || c === mid;
    for (let y = y1 - 3; y <= y1 + 8; y++) for (let x = 0; x < HW.cw; x++) { if (o.get(x, y) !== WK.k || (x >= tx0 && x <= tx1)) continue; let near = false; for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (isArm(o.get(x + dx, y + dy))) { near = true; break; } if (near) add.push([x, y]); }
    for (const [x, y] of add) o.set(x, y, pass ? mid : WK.S); }
  for (const [x, y] of arm) { if (!o.get(x, y + 1) && y + 1 <= y1 + 7) o.set(x, y + 1, mid); }
  const hi = packHex(SKIN_HI);
  for (const [x, y, c] of arm) if (c === WK.A && !o.get(x, y - 1) && (x + y) % 3 !== 0) o.set(x, y, hi);
  for (let y = y1 + 1; y <= y1 + 2; y++) {
    let a0 = -1, a1 = -1; for (let x = tx0 - 1; x <= tx1 + 1; x++) if (o.get(x, y)) { if (a0 < 0) a0 = x; a1 = x; }
    if (a0 > 0 && !o.get(a0 - 1, y)) o.set(a0 - 1, y, o.get(a0, y)); if (a1 > 0 && !o.get(a1 + 1, y)) o.set(a1 + 1, y, o.get(a1, y));
  }
  /* the skirt becomes trousers: drop the cloth and draw each thigh from the hip to the knee guard */
  const gold = [];
  for (let y = y1 + 8; y < HW.ch; y++) for (let x = 0; x < HW.cw; x++) if (o.get(x, y) === WK.g) gold.push([x, y]);
  const knees = [];
  { const key = (x, y) => y * 100 + x, has = new Set(gold.map(p => key(p[0], p[1]))), seen = new Set();
    for (const p of gold) { if (seen.has(key(p[0], p[1]))) continue; const comp = [], st = [p]; seen.add(key(p[0], p[1]));
      while (st.length) { const [x, y] = st.pop(); comp.push([x, y]); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const k = key(x + dx, y + dy); if (has.has(k) && !seen.has(k)) { seen.add(k); st.push([x + dx, y + dy]); } } }
      let ty = 99, sx = 0, n = 0; for (const [x, y] of comp) if (y < ty) ty = y; for (const [x, y] of comp) if (y === ty) { sx += x; n++; }
      knees.push({ x: sx / n, y: ty, n: comp.length }); }
    knees.sort((a, b) => b.n - a.n); knees.length = Math.min(2, knees.length); }
  /* in the run cycle the cloth is the body's silhouette, so it stays as a waist cloak */
  const running = f >= HANIM.run[0] && f < HANIM.run[0] + HANIM.run[1];
  if (knees.length && !running) {
    const cloth = [], ck = new Set();
    for (let y = y1 + 6; y < HW.ch; y++) for (let x = 0; x < HW.cw; x++) { const c = o.get(x, y); if (c === WK.C || c === WK.c) { cloth.push([x, y]); ck.add(y * 100 + x); } }
    for (let y = y1 + 6; y < HW.ch; y++) for (let x = 0; x < HW.cw; x++) if (o.get(x, y) === WK.d) { let adj = false; for (let dy = -1; dy <= 1 && !adj; dy++) for (let dx = -1; dx <= 1; dx++) if (ck.has((y + dy) * 100 + x + dx)) { adj = true; break; } if (adj) cloth.push([x, y]); }
    erase(o, cloth, 0, true);
    let bx = 0, bn = 0; for (let x = x0 - 5; x <= x1 + 5; x++) { const c = o.get(x, y1 + 5); if (c === WK.A || c === WK.a) { bx += x; bn++; } }
    const hx0 = bn ? bx / bn : (x0 + x1) / 2 + 0.5, hy = y1 + 7, hxr = Math.round(hx0);
    knees.sort((a, b) => a.x - b.x);
    for (let y = hy - 1; y <= hy + 1; y++) for (let x = hxr - 3; x <= hxr + 3; x++) { const c = o.get(x, y); if (!c || c === WK.d) o.set(x, y, x === hxr - 3 ? WK.c : WK.C); }
    knees.forEach((k, i) => {
      const sx = hx0 + (knees.length === 2 ? (i ? 1.6 : -1.6) : 0), n = Math.max(1, Math.ceil(Math.max(Math.abs(k.x - sx), Math.abs(k.y - 1 - hy))));
      for (let t = 0; t <= n; t++) {
        const x = Math.round(sx + (k.x - sx) * t / n), y = Math.round(hy + (k.y - 1 - hy) * t / n);
        for (let d = -1; d <= 1; d++) { const c = o.get(x + d, y); if (!c || c === WK.d || c === WK.C || c === WK.c) o.set(x + d, y, d === -1 ? WK.c : WK.C); }
      }
    });
  }
}
/* find the sword in a frame: [gripX, gripY, dirX, dirY, pixels] or null when it is only a motion smear */
function findBlade(o) {
  const all = [];
  let bx = 0, by = 0, bn = 0;
  for (let y = 0; y < HW.ch; y++) for (let x = 0; x < HW.cw; x++) { const c = o.get(x, y); if (isBlade(c)) all.push([x, y]); else if (c === WK.A || c === WK.a) { bx += x; by += y; bn++; } }
  if (all.length < 5 || all.length > 65 || !bn) return null;
  /* largest 8-connected piece */
  const seen = new Set(), key = (x, y) => y * 100 + x, has = new Set(all.map(p => key(p[0], p[1])));
  let best = [];
  for (const p of all) {
    if (seen.has(key(p[0], p[1]))) continue;
    const comp = [], st = [p]; seen.add(key(p[0], p[1]));
    while (st.length) { const [x, y] = st.pop(); comp.push([x, y]); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const k = key(x + dx, y + dy); if (has.has(k) && !seen.has(k)) { seen.add(k); st.push([x + dx, y + dy]); } } }
    if (comp.length > best.length) best = comp;
  }
  if (best.length < 5) return null;
  let mx = 0, my = 0; for (const [x, y] of best) { mx += x; my += y; } mx /= best.length; my /= best.length;
  let sxx = 0, sxy = 0, syy = 0; for (const [x, y] of best) { sxx += (x - mx) ** 2; sxy += (x - mx) * (y - my); syy += (y - my) ** 2; }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy); let ux = Math.cos(th), uy = Math.sin(th);
  let t0 = 1e9, t1 = -1e9; for (const [x, y] of best) { const t = (x - mx) * ux + (y - my) * uy; if (t < t0) t0 = t; if (t > t1) t1 = t; }
  const e0 = [mx + ux * t0, my + uy * t0], e1 = [mx + ux * t1, my + uy * t1];
  bx /= bn; by /= bn;
  const d0 = Math.hypot(e0[0] - bx, e0[1] - by), d1 = Math.hypot(e1[0] - bx, e1[1] - by);
  const g = d0 < d1 ? e0 : e1; if (d0 >= d1) { ux = -ux; uy = -uy; }
  return [g[0], g[1], ux, uy, all];
}
const hx = packHex;
/* weapon shapes: [t0, t1, n0, n1, color] strips along the shaft (t) and across it (n, toward the edge) */
const WSHAPE = {
  pipe: { L: 13, parts: [[0, 1.5, 0, 0, '#2e2a2f'], [2, 13, 0, 0, '#b3b6be'], [8, 8.5, 0, 0, '#6a6878'], [12.5, 13, 0, 0, '#6a6878'], [12, 13, 1, 1, '#8a8d96']] },
  bat: { L: 13, parts: [[0, 1.5, 0, 0, '#2e2a2f'], [2, 2.5, 0, 0, '#4fb3a9'], [3, 7, 0, 0, '#b07a45'], [7.5, 13, 0, 0, '#d9a868'], [7.5, 13, -1, -1, '#8f6236'], [8.5, 13, 1, 1, '#f0cd9a'], [13.5, 13.5, 0, 0, '#d9a868']] },
  signedbat: { L: 13, parts: [[0, 1.5, 0, 0, '#2e2a2f'], [2, 2.5, 0, 0, '#d6a33e'], [3, 7, 0, 0, '#bf8a52'], [7.5, 13, 0, 0, '#f0cd8e'], [7.5, 13, -1, -1, '#a8742c'], [8.5, 13, 1, 1, '#fff0c4'], [9, 9.4, 0, 0, '#2a2440'], [11, 11.4, 0, 0, '#2a2440'], [13.5, 13.5, 0, 0, '#f0cd8e']] },
  axe: { L: 12, parts: [[0, 1.5, 0, 0, '#2a2729'], [2, 12, 0, 0, '#e2b84a'], [8.5, 12, 1, 2, '#cc3b2c'], [9.5, 11.5, 3, 3, '#cc3b2c'], [9, 12, 4, 4, '#f4f6f8'], [8.5, 8.5, 3, 3, '#f4f6f8'], [10, 11.5, -1, -1, '#962a20']] },
  gateaxe: { L: 14, parts: [[0, 5, 0, 0, '#3a2c24'], [1, 1.4, 0, 0, '#d6a33e'], [3, 3.4, 0, 0, '#d6a33e'], [5.5, 14, 0, 0, '#8a5d3a'], [9.5, 14, 1, 3, '#666c7a'], [10.5, 13.5, 4, 4, '#666c7a'], [10, 14, 5, 5, '#f4f6f8'], [9.5, 9.5, 4, 4, '#f4f6f8'], [12, 12.4, 2, 2, '#ffcc5c'], [11, 13, -1, -2, '#3d414b'], [12, 12.4, -3, -3, '#f4f6f8']] },
  hammer: { L: 8, parts: [[0, 6.5, 0, 0, '#b07a45'], [6.5, 8.5, -1, 2, '#8f97a1'], [6.5, 8.5, 2, 2, '#c9cfd6'], [6.5, 8.5, -2, -2, '#5d636c']] },
};
function drawWeaponShape(o, kind, B) {
  const sh = WSHAPE[kind]; if (!sh) return;
  const [gx, gy, ux, uy] = B;
  let nx = uy, ny = -ux; if (ny > 0.2 || (Math.abs(ny) <= 0.2 && nx < 0)) { nx = -nx; ny = -ny; }
  for (const [t0, t1, n0, n1, col] of sh.parts) {
    const c = hx(col);
    for (let t = t0; t <= t1 + 1e-6; t += 0.5) for (let n = Math.min(n0, n1); n <= Math.max(n0, n1); n += 0.5) o.set(Math.round(gx + ux * t + nx * n), Math.round(gy + uy * t + ny * n), c);
  }
}
/* gear that sits on the head or the back, placed from where the face is in each frame */
const GC = { hel: hx('#3b4f78'), helL: hx('#6d86b0'), helD: hx('#263452'), vis: hx('#bfe0f0'), band: hx('#2c2a30'), lampY: hx('#e8d24a'), lampL: hx('#fffbe6'), pk: hx('#b0563a'), pkD: hx('#7c3426'), pkL: hx('#d07a52'), pkS: hx('#e8c860'), roll: hx('#5f7346') };
function addGear(o, fb, spec) {
  if (!fb) return;
  const [x0, y0, x1, y1] = fb;
  if (spec.back === 'backpack') {
    const T = ['.rrrr', 'dPPPL', 'dPPPP', 'dPsPP', 'dPPPP', 'dPPPP', '.dddd'], by = y1;
    const bx = x0 - 7;
    const col = { r: GC.roll, d: GC.pkD, P: GC.pk, L: GC.pkL, s: GC.pkS };
    for (let y = 0; y < T.length; y++) for (let x = 0; x < 5; x++) {
      const ch = T[y][x]; if (ch === '.') continue;
      const c = o.get(bx + x, by + y);
      if (!c || isHair(c) || c === WK.C || c === WK.c || c === WK.d || isBlade(c)) o.set(bx + x, by + y, col[ch]);
    }
  }
  if (spec.body === 'cape') {
    for (let r = 0; r < 18; r++) { const y = y1 + 1 + r, w = 4 + Math.floor(r / 4), xs = x0 - 2 - Math.floor(r / 7); for (let k = 0; k < w; k++) { const x = xs - k; const c = o.get(x, y); if (!c || isHair(c)) o.set(x, y, k === w - 1 || r === 17 || (k === 1 && r > 3 && r % 5 < 3) ? WK.c : WK.C); } }
    o.set(x0 - 1, y1 + 1, WK.g); o.set(x0, y1 + 1, WK.g);
  }
  if (spec.head === 'helmet') {
    for (let y = y0 - 7; y <= y0 + 1; y++) for (let x = x0 - 6; x <= x1 + 2; x++) {
      const c = o.get(x, y), dome = ((x - (x0 + x1) / 2 + 1.5) ** 2) / 30 + ((y - y0) ** 2) / 34 <= 1 && y < y0;
      if ((isHair(c) && y <= y0 + 1 && (y < y0 || x < x0)) || (dome && (!c || isHair(c)))) o.set(x, y, y >= y0 - 1 && y < y0 ? GC.helD : (x < x0 - 1 && y < y0 - 3) || y < y0 - 5 ? GC.helL : GC.hel);
    }
    for (let x = x0 + 1; x <= x1 + 1; x++) o.set(x, y0 - 1, GC.vis);
  }
  if (spec.head === 'headlamp') {
    for (let x = x0 - 5; x <= x1; x++) if (isHair(o.get(x, y0 - 1)) || x >= x0) o.set(x, y0 - 1, GC.band);
    o.set(x1, y0 - 1, GC.lampY); o.set(x1 - 1, y0 - 1, GC.lampY); o.set(x1 + 1, y0 - 1, GC.lampL); o.set(x1, y0 - 2, GC.lampY);
  }
  if (spec.acc === 'beltradio' || spec.acc === 'opradio') {
    const rx = x0 - 1, ry = y1 + (spec.acc === 'opradio' ? 3 : 8);
    o.set(rx, ry, hx('#33363d')); o.set(rx, ry + 1, hx('#33363d')); o.set(rx + 1, ry, hx('#4a4e57')); o.set(rx + 1, ry + 1, hx('#33363d')); o.set(rx, ry - 1, hx(spec.acc === 'opradio' ? '#ff5a4a' : '#7dff7a'));
  }
  /* cloth tiers have no metal shoulder pads */
  if (spec.body === 'tee' || spec.body === 'hoodie') for (let y = y1 - 1; y <= y1 + 5; y++) for (let x = x0 - 8; x <= x1 + 8; x++) { const c = o.get(x, y); if ((c === WK.g || c === WK.b) && (x < x0 - 1 || x > x1)) o.set(x, y, c === WK.g ? WK.A : WK.a); }
}
const WAR_SH = { cw: 72, ch: 44, cols: 8, ax: 27, ay: 43, aw: () => ATLAS.warrior.w };
/* ---- the male hero: the Adventurer sheet, four real directions (down, right, left, up) */
const ADV_SH = { cw: 84, ch: 58, cols: 8, ax: 41, ay: 40, aw: () => ATLAS.adv.w };
const ADV_O = { hair: ['#5d2c28', '#391f21'], skin: ['#f6ca9f', '#e69c69'], tunic: ['#c42430', '#891e2b', '#571c27', '#800020'], pants: ['#3d3d3d', '#272727', '#131313', '#1b1b1b'], eye: '#0069aa', blade: ['#c7cfdd', '#92a1b9'] };
const ADV_PANTS = { tee: '#3f5b87', hoodie: '#55603f', jacket: null, vest: '#5a4a3a', cape: '#23232b' };
const ADV_K = { b: packHex('#391f21'), c: packHex('#5d2c28'), n: packHex('#f6ca9f'), i: packHex('#e69c69') };
const ADV_HAIR = [['orig', 'Bagunçado'], ['topete', 'Topete'], ['buzz', 'Raspado'], ['coque', 'Coque'], ['afro', 'Black power'], ['longo', 'Comprido'], ['dreads', 'Rastafári']];
/* hair and gear are built from the artist's own hair pixels in every frame: trimmed, grown, extended or recoloured */
function advStyle(out, aw, f, spec) {
  const SH = ADV_SH, cx0 = (f % 8) * SH.cw, cy0 = Math.floor(f / 8) * SH.ch, dir = Math.floor(f / 8) % 4;
  const get = (x, y) => (x < 0 || y < 0 || x >= SH.cw || y >= SH.ch) ? 0 : out[(cy0 + y) * aw + cx0 + x];
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < SH.cw && y < SH.ch) out[(cy0 + y) * aw + cx0 + x] = c; };
  const isH = c => c === ADV_K.b || c === ADV_K.c, isS = c => c === ADV_K.n || c === ADV_K.i;
  let top = 99; for (let y = 0; y < SH.ch && top === 99; y++) for (let x = 0; x < SH.cw; x++) if (isH(get(x, y))) { top = y; break; }
  if (top === 99) return;
  const hair = []; let sx = 0, hx0 = 99, hx1 = -1;
  for (let y = top; y <= top + 12; y++) for (let x = 0; x < SH.cw; x++) if (isH(get(x, y))) { hair.push([x, y]); }
  /* keep the blob around the head only (the same browns appear on boots and straps further away) */
  hair.sort((p, q) => p[0] - q[0]); const med = hair[hair.length >> 1][0];
  const H = hair.filter(p => Math.abs(p[0] - med) <= 10);
  for (const [x] of H) { sx += x; if (x < hx0) hx0 = x; if (x > hx1) hx1 = x; }
  const cx = sx / H.length, cy = top + 7;
  const D = packHex('#391f21'), L = packHex('#5d2c28'), HL = packHex(HAIR_LIGHT);
  const back = dir === 1 ? -1 : dir === 2 ? 1 : 0;   /* which side the back of the head is on */
  const style = spec.hair;
  if (style === 'buzz') {
    for (const [x, y] of H) { const q = ((x - cx) ** 2) / 36 + ((y - cy) ** 2) / 44; if (q > 1) set(x, y, 0); else set(x, y, (x + y) % 3 === 0 ? L : D); }
  } else if (style === 'afro') {
    const add = [];
    for (let y = top - 2; y <= top + 9; y++) for (let x = hx0 - 2; x <= hx1 + 2; x++) {
      if (get(x, y)) continue;
      let near = false; for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) if (dx * dx + dy * dy <= 2 && isH(get(x + dx, y + dy))) { near = true; break; }
      if (near && y <= top + 7 && ((x - cx) ** 2) / 76 + ((y - cy + 1) ** 2) / 70 <= 1) add.push([x, y]);
    }
    for (const [x, y] of add) set(x, y, D);
    for (let y = top - 2; y <= top + 9; y++) for (let x = hx0 - 2; x <= hx1 + 2; x++) if (isH(get(x, y))) set(x, y, (x * 3 + y * 5) % 7 === 0 ? HL : (x + y * 2) % 3 === 0 ? L : D);
  } else if (style === 'topete') {
    const fx = dir === 1 ? Math.round(cx) + 1 : dir === 2 ? Math.round(cx) - 4 : Math.round(cx) - 2;
    for (let k = 0; k < 4; k++) set(fx + k, top - 1, k === 1 || k === 2 ? HL : L);
    for (let k = 1; k < 4; k++) set(fx + k - (dir === 2 ? 1 : 0), top - 2, k === 2 ? HL : L);
    set(fx + (dir === 2 ? 1 : 2), top - 3, L);
    /* shorter at the nape */
    for (const [x, y] of H) if (y > top + 9 && (back ? (x - cx) * back > 2 : false)) set(x, y, 0);
  } else if (style === 'coque') {
    const bx = Math.round(cx) + back * 4 - 2, by = top - 3 + (back ? 1 : 0);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) { if ((y === 0 || y === 3) && (x === 0 || x === 4)) continue; set(bx + x, by + y, y === 1 && x === 1 ? HL : y < 2 ? L : D); }
    for (const [x, y] of H) if (y > top + 9) set(x, y, 0);
  } else if (style === 'longo' || style === 'dreads') {
    const cols = [];
    for (let x = hx0; x <= hx1; x++) {
      const side = dir === 3 ? true : dir === 0 ? (x <= hx0 + 2 || x >= hx1 - 2) : (back < 0 ? x <= hx0 + 4 : x >= hx1 - 4);
      if (!side) continue;
      let ym = -1; for (let y = top; y <= top + 13; y++) if (isH(get(x, y))) ym = y;
      if (ym > 0) cols.push([x, ym]);
    }
    const len = dir === 3 ? 9 : 8;
    for (const [x, ym] of cols) for (let k = 1; k <= len; k++) {
      const y = ym + k, c = get(x, y);
      if (isS(c) && dir !== 3) continue;
      if (style === 'dreads') { if (x % 2 === 0) set(x, y, k === len ? packHex('#f2bf57') : (k % 3 === 0 ? L : D)); else if (dir === 3 && c) set(x, y, D); }
      else if (k < len - (Math.abs(x - cx) > 5 ? 2 : 0)) set(x, y, (x + (k >> 1)) % 3 === 0 ? L : D);
    }
    if (style === 'dreads') for (const [x, y] of H) if (y > top + 3) set(x, y, x % 2 === 0 ? L : D);
  }
  /* beard: the lowest rows of the face */
  if ((spec.beard === 'full' || spec.beard === 'goatee') && dir !== 3) {
    let fy = -1, fx0 = 99, fx1 = -1;
    for (let y = top + 5; y <= top + 14; y++) for (let x = hx0; x <= hx1; x++) if (isS(get(x, y))) { fy = y; }
    for (let x = hx0; x <= hx1; x++) if (isS(get(x, fy)) || isS(get(x, fy - 1))) { if (x < fx0) fx0 = x; if (x > fx1) fx1 = x; }
    if (fy > 0) for (let x = fx0; x <= fx1; x++) {
      const mid = Math.abs(x - (fx0 + fx1) / 2) <= 1.5;
      if (spec.beard === 'goatee' && !mid) continue;
      if (isS(get(x, fy))) set(x, fy, D);
      if (isS(get(x, fy - 1)) && (!mid || spec.beard === 'goatee') ) set(x, fy - 1, mid ? D : L);
      if (spec.beard === 'full' && !mid && isS(get(x, fy - 2)) && (x === fx0 || x === fx1)) set(x, fy - 2, L);
    }
  }
  /* head gear */
  if (spec.head === 'helmet') {
    for (let y = top - 1; y <= top + 8; y++) for (let x = hx0 - 1; x <= hx1 + 1; x++) {
      const c = get(x, y), dome = ((x - cx) ** 2) / 56 + ((y - (top + 6)) ** 2) / 52 <= 1;
      if (!dome || isS(c)) continue;
      if (isH(c) || !c) set(x, y, y >= top + 7 ? GC.helD : (x - cx < -2 && y < top + 4) ? GC.helL : GC.hel);
    }
    if (dir !== 3) for (let x = Math.round(cx) - 3; x <= Math.round(cx) + 3; x++) if (!isS(get(x, top + 7))) set(x, top + 7, GC.vis);
  } else if (spec.head === 'headlamp') {
    for (let x = hx0; x <= hx1; x++) if (isH(get(x, top + 5))) set(x, top + 5, GC.band);
    if (dir !== 3) { const lx = Math.round(cx) + (dir === 1 ? 4 : dir === 2 ? -5 : -1); set(lx, top + 5, GC.lampY); set(lx + 1, top + 5, GC.lampY); set(lx, top + 4, GC.lampY); set(lx + 1, top + 4, GC.lampL); }
  }
  /* backpack: on the back (seen fully from behind, as a block from the side, as straps from the front) */
  if (spec.back === 'backpack') {
    const by = top + 15, mx = Math.round(cx);
    if (dir === 3) { for (let y = 0; y < 9; y++) for (let x = -4; x <= 4; x++) { if ((y === 0 || y === 8) && Math.abs(x) === 4) continue; set(mx + x, by + y, y === 0 ? GC.roll : Math.abs(x) === 4 || y === 8 ? GC.pkD : y === 4 && Math.abs(x) <= 1 ? GC.pkS : x < -1 && y < 3 ? GC.pkL : GC.pk); } }
    else if (dir === 0) { for (let y = 0; y < 6; y++) { set(mx - 4, by + y, GC.pkD); set(mx + 4, by + y, GC.pkD); } }
    else { const sgn = back; for (let y = 0; y < 9; y++) for (let k = 0; k < 4; k++) { const x = mx + sgn * (5 + k); if ((y === 0 || y === 8) && k === 3) continue; const c = get(x, y + by); if (k < 1 && c && !isH(c)) continue; set(x, by + y, y === 0 ? GC.roll : k === 3 || y === 8 ? GC.pkD : y === 4 && k === 1 ? GC.pkS : GC.pk); } }
  }
}
function advPixels(spec) {
  const map = new Map(), put = (from, to) => map.set(packHex(from), packHex(to));
  const hair = HAIRC[spec.hairColor] || ADV_O.hair[0];
  put(ADV_O.hair[0], hair); put(ADV_O.hair[1], mixHex(hair, '#120a1e', 0.42)); put(HAIR_LIGHT, mixHex(hair, '#ffe6b8', 0.3));
  const skin = SKIN[spec.skin] || ADV_O.skin[0];
  put(ADV_O.skin[0], skin); put(ADV_O.skin[1], mixHex(skin, '#8a3418', 0.38));
  const t = spec.sig || ADV_O.tunic[0];
  put(ADV_O.tunic[0], mixHex(t, '#fff0dc', 0.12)); put(ADV_O.tunic[1], mixHex(t, '#120a1e', 0.28)); put(ADV_O.tunic[2], mixHex(t, '#120a1e', 0.55)); put(ADV_O.tunic[3], mixHex(t, '#120a1e', 0.4));
  const p = ADV_PANTS[spec.body];
  if (p) { put(ADV_O.pants[0], mixHex(p, '#ffffff', 0.12)); put(ADV_O.pants[1], p); put(ADV_O.pants[2], mixHex(p, '#000000', 0.45)); put(ADV_O.pants[3], mixHex(p, '#000000', 0.3)); }
  if (EYEC[spec.eyes]) put(ADV_O.eye, EYEC[spec.eyes]);
  const bl = BLADE[spec.weapon]; if (bl) { put(ADV_O.blade[0], bl[0]); put(ADV_O.blade[1], bl[1]); }
  const src = ATLAS.adv.px, out = new Uint32Array(src), aw = ATLAS.adv.w;
  for (let f = 0; f < 128; f++) advStyle(out, aw, f, spec);
  for (let i = 0; i < out.length; i++) { const c = out[i]; if (c) { const m = map.get(c); if (m !== undefined) out[i] = m; } }
  out.sh = ADV_SH;
  return out;
}
/* screen direction of a world facing: 0 down, 1 right, 2 left, 3 up */
function advDir(face) {
  const dx = Math.cos(face) - Math.sin(face), dy = (Math.cos(face) + Math.sin(face)) * 0.5;
  return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : 2) : (dy > 0 ? 0 : 3);
}
function advFrame(h, t) {
  const F = (anim, dir, i) => (anim * 4 + dir) * 8 + i;
  let dir = advDir(h.face || 0), f, dy = 0, crate = false;
  switch (h.anim) {
    case 'walk': f = F(1, dir, Math.floor(t * 9) % 8); break;
    case 'run': f = F(1, dir, Math.floor(t * 14) % 8); break;
    case 'carry': f = F(1, dir, Math.floor(t * 10) % 8); crate = true; break;
    case 'carryIdle': f = F(0, dir, Math.floor(t * 7) % 8); crate = true; break;
    case 'attack': { const s = h.atk ? h.atk.s : 0; f = F(2, dir, s < 0.35 ? 0 : 1 + Math.min(6, Math.floor((s - 0.35) / 0.65 * 7))); break; }
    case 'spin': { const s = h.atk ? h.atk.s : 0, k = Math.min(3, Math.floor(s * 4)); f = F(3, [1, 0, 2, 3][k], 1 + Math.min(3, Math.floor((s * 4 - k) * 4))); break; }
    case 'hammer': case 'search': f = F(0, 3, Math.floor(t * 7) % 8); dy = Math.floor(t * 4) % 2; break;
    case 'sit': f = F(0, 0, Math.floor(t * 4) % 8); break;
    case 'cheer': f = F(0, 0, Math.floor(t * 7) % 8); dy = -Math.round(Math.abs(Math.sin(t * 6)) * 5); break;
    default: f = F(0, dir, Math.floor(t * 7) % 8);
  }
  return { f, flipX: false, abs: true, dy, crate };
}
/* ---- extra side-view avatars (CC0 packs), tinted with the player's colors */
const SIDE_SH = {};
function sideSheet(m) { if (!SIDE_SH[m]) { const M = SIDE_META[m]; SIDE_SH[m] = { cw: M.cw, ch: M.ch, cols: M.cols, ax: M.ax, ay: M.ay, aw: () => ATLAS[m].w, anims: M.anims }; } return SIDE_SH[m]; }
const SIDE_TINT = {
  hk: { cloth: ['#883636'], metal: ['#4c5a5f', '#414e53', '#56666c', '#667980', '#333c3f'], skin: [] },
  mw: { cloth: ['#313f6c', '#1f2740', '#131829'], metal: [], skin: ['#c69287', '#b97263'] },
};
function sidePixels(spec) {
  const m = spec.model, T = SIDE_TINT[m], map = new Map(), sig = spec.sig || '#560b28';
  const lum = h => { const c = hex2rgb(h); return (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255; };
  for (const c of T.cloth) map.set(packHex(c), packHex(lum(c) > 0.3 ? mixHex(sig, '#fff0dc', 0.1) : lum(c) > 0.17 ? mixHex(sig, '#120a1e', 0.35) : mixHex(sig, '#120a1e', 0.62)));
  for (const c of T.metal) map.set(packHex(c), packHex(mixHex(c, sig, 0.38)));
  if (T.skin.length && SKIN[spec.skin]) { map.set(packHex(T.skin[0]), packHex(SKIN[spec.skin])); map.set(packHex(T.skin[1]), packHex(mixHex(SKIN[spec.skin], '#8a3418', 0.38))); }
  const src = ATLAS[m].px, out = new Uint32Array(src.length);
  for (let i = 0; i < src.length; i++) { const c = src[i]; out[i] = c ? (map.get(c) ?? c) : 0; }
  out.sh = sideSheet(m);
  sideTouch(out, src, spec);
  return out;
}
// Our own marks on the side avatars, frame by frame: the Soldado gets the player's hair colour, a signature bandana and the headlamp;
// the Cavaleiro gets an amber visor glow, a signature-coloured scarf and the headlamp on the helmet.
function sideTouch(out, src, spec) {
  const m = spec.model, sh = out.sh, aw = sh.aw(), rows = Math.floor(src.length / aw / sh.ch);
  const sig = spec.sig || '#560b28', sigL = packHex(mixHex(sig, '#fff0dc', 0.28)), sigM = packHex(mixHex(sig, '#fff0dc', 0.08)), sigD = packHex(mixHex(sig, '#120a1e', 0.4));
  const AMB = packHex('#ffc64a'), AMBL = packHex('#fff2b0'), STRAP = packHex('#23252e');
  const lamp = spec.head === 'headlamp' || spec.head === 'helmet';
  const hair = HAIRC[spec.hairColor] || '#120b0a', hairP = packHex(hair), hairD = packHex(mixHex(hair, '#120022', 0.5));
  const skinSet = new Set((SIDE_TINT[m].skin || []).map(packHex));
  for (let r = 0; r < rows; r++) for (let c = 0; c < sh.cols; c++) {
    const ox = c * sh.cw, oy = r * sh.ch;
    const S = (x, y) => (x < 0 || y < 0 || x >= sh.cw || y >= sh.ch) ? 0 : src[(oy + y) * aw + ox + x];
    const P = (x, y, v) => { if (x >= 0 && y >= 0 && x < sh.cw && y < sh.ch) out[(oy + y) * aw + ox + x] = v; };
    if (m === 'mw') {
      let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
      for (let y = 0; y < sh.ch; y++) for (let x = 0; x < sh.cw; x++) if (skinSet.has(S(x, y))) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0 || y1 - y0 > 9 || x1 - x0 > 9) continue;
      const dark = v => { if (!v) return false; const R = v & 255, G = (v >> 8) & 255, B = (v >> 16) & 255; return R < 60 && G < 40 && B < 40; };
      let hx0 = x0, hx1 = x1, hy0 = y0;
      for (let y = y0 - 4; y <= y1; y++) for (let x = x0 - 4; x <= x1 + 1; x++) {
        if (!dark(S(x, y))) continue;
        if (skinSet.has(S(x - 1, y)) && skinSet.has(S(x + 1, y))) continue; // the eye stays
        if (y > y0 + 1 && x > x0) continue;
        P(x, y, dark(S(x, y - 1)) || !S(x, y - 1) ? hairP : hairD);
        if (!S(x, y - 1)) P(x, y, hairP); else if (y >= y0) P(x, y, hairD);
        if (x < hx0) hx0 = x; if (x > hx1) hx1 = x; if (y < hy0) hy0 = y;
      }
      for (let y = y1 + 1; y <= y1 + 2; y++) for (let x = x0 - 2; x <= x1; x++) if (S(x, y)) P(x, y, y === y1 + 1 ? sigL : sigM);
      if (lamp) { for (let x = hx0; x <= x1; x++) if (S(x, y0)) P(x, y0, STRAP); P(x1, y0, AMB); P(x1 + 1, y0, AMBL); }
    } else {
      const neu = v => { if (!v) return 0; const R = v & 255, G = (v >> 8) & 255, B = (v >> 16) & 255; return Math.abs(R - G) < 4 && Math.abs(G - B) < 4 ? R : 0; };
      const hel = (x, y) => { const v = neu(S(x, y)); return v >= 85 && v <= 170; };
      let best = 0, bx = -1, by = -1;
      for (let y = 3; y < sh.ch - 12; y++) for (let x = 3; x < sh.cw - 3; x++) {
        let n = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (hel(x + i, y + j)) n++;
        if (n > best) { best = n; bx = x; by = y; }
      }
      if (best < 20) continue;
      // scarf: bright blobs near the helmet (the blade is a thin line and is left alone)
      let bright = 0; for (let y = 0; y < sh.ch; y++) for (let x = 0; x < sh.cw; x++) if (neu(S(x, y)) >= 240) bright++;
      if (bright < 150) for (let y = by - 8; y <= by + 14; y++) for (let x = bx - 16; x <= bx + 16; x++) {
        const v = neu(S(x, y)); if (v < 190) continue;
        let n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (neu(S(x + i, y + j)) >= 190) n++;
        if (n >= 6) P(x, y, v >= 240 ? sigL : v >= 215 ? sigM : sigD);
      }
      // visor: darkest pixels on the front half of the helmet glow amber
      let vx = -1, vy = -1, vd = 999;
      for (let y = by - 2; y <= by + 2; y++) for (let x = bx; x <= bx + 4; x++) { const v = neu(S(x, y)); if (v && v < vd && hel(x - 1, y)) { vd = v; vx = x; vy = y; } }
      if (vx >= 0) { P(vx, vy, AMB); if (S(vx - 1, vy)) P(vx - 1, vy, packHex('#b9802b')); }
      if (lamp) { let ty = by - 3; while (ty < by && !hel(bx + 1, ty)) ty++; P(bx + 2, ty, AMBL); P(bx + 1, ty, AMB); P(bx, ty, STRAP); P(bx - 1, ty, STRAP); }
    }
  }
}
function sideFrame(h, t, m) {
  const A = sideSheet(m).anims, cols = sideSheet(m).cols, F = (k, i) => A[k][0] * cols + i;
  let f, dy = 0, flipX = false, crate = false;
  switch (h.anim) {
    case 'walk': f = F('run', Math.floor(t * 8) % A.run[1]); break;
    case 'run': f = F('run', Math.floor(t * 13) % A.run[1]); break;
    case 'carry': f = F('run', Math.floor(t * 9) % A.run[1]); crate = true; break;
    case 'carryIdle': f = F('idle', Math.floor(t * 8) % A.idle[1]); crate = true; break;
    case 'attack': f = F('attack', Math.min(A.attack[1] - 1, Math.floor((h.atk ? h.atk.s : 0) * A.attack[1] * 1.15))); break;
    case 'spin': { const s = h.atk ? h.atk.s : 0, k = Math.min(3, Math.floor(s * 4)); f = F('attack2', Math.min(A.attack2[1] - 1, Math.floor((s * 4 - k) * A.attack2[1]))); flipX = k % 2 === 1; break; }
    case 'hurt': f = F('hurt', Math.floor(t * 8) % A.hurt[1]); break;
    case 'hammer': case 'search': f = F('idle', Math.floor(t * 8) % A.idle[1]); dy = Math.floor(t * 4) % 2; break;
    case 'cheer': f = F('idle', Math.floor(t * 8) % A.idle[1]); dy = -Math.round(Math.abs(Math.sin(t * 6)) * 5); break;
    default: f = F('idle', Math.floor(t * 8) % A.idle[1]);
  }
  return { f, flipX, dy, crate };
}
function heroPixels(spec) {
  if (SIDE_TINT[spec.model]) {
    const k = spec.model + '|' + [spec.skin, spec.sig, spec.hairColor, spec.head].join('|');
    if (!HERO_PX.has(k)) { if (HERO_PX.size > 40) HERO_PX.clear(); HERO_PX.set(k, sidePixels(spec)); }
    return HERO_PX.get(k);
  }
  if (spec.model === 'm') {
    const k = 'm|' + [spec.hair, spec.beard, spec.head, spec.back, spec.skin, spec.hairColor, spec.eyes, spec.sig, spec.body, spec.weapon].join('|');
    if (!HERO_PX.has(k)) { if (HERO_PX.size > 40) HERO_PX.clear(); HERO_PX.set(k, advPixels(spec)); }
    return HERO_PX.get(k);
  }
  const key = [spec.model, spec.hair, spec.beard, spec.skin, spec.hairColor, spec.eyes, spec.sig, spec.body, spec.weapon, spec.head, spec.back, spec.acc].join('|');
  if (HERO_PX.has(key)) return HERO_PX.get(key);
  const aw = ATLAS.warrior.w, out = new Uint32Array(ATLAS.warrior.px);
  const nF = HANIM.lie[0] + 1;
  for (let f = 0; f < nF; f++) {
    const o = cellOps(out, aw, f);
    const fb = faceBox(o);
    const B = spec.weapon !== 'machete' ? findBlade(o) : null;
    const styled = restyleHair(o, fb, spec.hair);
    if (spec.model === 'm') makeMale(o, fb, styled, spec.beard, f);
    if (f !== HANIM.lie[0]) addGear(o, fb, spec);
    if (B) { erase(o, B[4].filter(([x, y]) => isBlade(o.get(x, y)))); drawWeaponShape(o, spec.weapon, B); }
  }
  const map = new Map();
  const put = (from, to) => { if (to && to.toLowerCase() !== from) map.set(packHex(from), packHex(to)); };
  const hair = HAIRC[spec.hairColor] || WO.H;
  if (hair !== WO.H) { put(WO.H, hair); put(WO.h, mixHex(hair, '#120022', 0.5)); }
  const skin = SKIN[spec.skin] || WO.S;
  if (skin !== WO.S) { put(WO.S, skin); put(WO.o, mixHex(skin, '#8a3418', 0.42)); }
  put(HAIR_LIGHT, mixHex(hair, '#ffe6b8', 0.3));
  put(ARM_MID, mixHex(skin, mixHex(skin, '#8a3418', 0.42), 0.4));
  put(SKIN_HI, mixHex(skin, '#fff6e6', 0.45));
  put(STUB, mixHex(skin, mixHex(skin, '#8a3418', 0.42), 0.4));
  put(WO.e, EYEC[spec.eyes]);
  const sig = spec.sig || WO.C;
  if (sig !== WO.C) { put(WO.C, mixHex(sig, '#1c1030', 0.22)); put(WO.c, mixHex(sig, '#120022', 0.6)); }
  const ar = ARMOR[spec.body]; if (ar) { put(WO.A, ar[0]); put(WO.a, ar[1]); }
  const bl = BLADE[spec.weapon]; if (bl) { put(WO.w, bl[0]); put(WO.l, bl[1]); }
  for (let i = 0; i < out.length; i++) { const c = out[i]; if (c) { const m = map.get(c); if (m !== undefined) out[i] = m; } }
  if (HERO_PX.size > 40) HERO_PX.clear();
  HERO_PX.set(key, out);
  return out;
}
/* which frame for the hero's state: {f, flip, dy, crate} */
function heroFrame(h, t, model) {
  if (model === 'm') return advFrame(h, t);
  if (SIDE_TINT[model]) return sideFrame(h, t, model);
  const cyc = (name, fps) => HANIM[name][0] + Math.floor(t * fps) % HANIM[name][1];
  let f, dy = 0, flipX = false, crate = false;
  switch (h.anim) {
    case 'walk': f = cyc('run', 9); break;
    case 'run': f = cyc('run', 14); break;
    case 'carry': f = cyc('run', 10); crate = true; break;
    case 'carryIdle': f = cyc('idle', 7); crate = true; break;
    case 'attack': { const s = h.atk ? h.atk.s : 0; f = HANIM.attack[0] + (s < 0.47 ? Math.floor(s / 0.47 * 5) : 5 + Math.min(3, Math.floor((s - 0.47) / 0.53 * 4))); break; }
    case 'spin': { const q = [[4, 0], [5, 0], [6, 0], [9, 1], [10, 1], [11, 1], [5, 0], [6, 0], [9, 1], [10, 1]][Math.min(9, Math.floor((h.atk ? h.atk.s : 0) * 10))]; f = HANIM.attack[0] + q[0]; flipX = !!q[1]; break; }
    case 'hammer': case 'search': f = HANIM.crouch[0] + 1 + Math.floor(t * 6) % 4; break;
    case 'sit': f = HANIM.crouch[0] + 2; break;
    case 'cheer': f = HANIM.jump[0] + Math.floor(t * 8) % 3; dy = -Math.round(Math.abs(Math.sin(t * 6)) * 5); break;
    case 'hurt': f = HANIM.hurt[0] + Math.floor(t * 8) % 4; break;
    case 'lie': f = HANIM.lie[0]; break;
    default: f = cyc('idle', 7);
  }
  return { f, flipX, dy, crate };
}
const faceLeft = face => Math.cos(face) - Math.sin(face) < -0.05;
const CRATE_T = ['.vvvvvvvv.', 'vWWWWWWWWv', 'vwWwwwwWwv', 'nnnnnnnnnn', 'vwwWwwWwwv', 'vwwwwwwwwv', '.vvvvvvvv.'];
const CRATE_C = { W: packHex('#c8925a'), w: packHex('#a8784a'), v: packHex('#7a5432'), n: packHex('#5a3c24') };
/* draw one frame; target is an RB with depth (world) */
function blitHero(rb, cam, px, fr, flip, wx, wy, o = {}) {
  const [sx, sy, fd] = proj(cam, wx, wy, zAt(wx, wy));
  const X0 = Math.round(sx), Y0 = Math.round(sy) + (o.dy || 0);
  const HW = px.sh || WAR_SH, aw = HW.aw();
  const cx = (fr % HW.cols) * HW.cw, cy = Math.floor(fr / HW.cols) * HW.ch;
  const k = Math.tan(EL) / cam.P;
  let bb = null;
  const dot = (X, Y, c, d) => {
    if (X < 0 || Y < 0 || X >= rb.w || Y >= rb.h) return;
    const i = Y * rb.w + X; if (rb.dep[i] > d) return;
    rb.col[i] = c; rb.dep[i] = d; rb.part[i] = 90000; rb.obj[i] = -1; rb.mat[i] = -1;
    bb = bb ? [Math.min(bb[0], X), Math.min(bb[1], Y), Math.max(bb[2], X), Math.max(bb[3], Y)] : [X, Y, X, Y];
  };
  for (let y = 0; y < HW.ch; y++) {
    const d = fd + 0.12 + (HW.ay - y) * k;
    for (let x = 0; x < HW.cw; x++) {
      const c = px[(cy + y) * aw + cx + x]; if (!c) continue;
      dot(X0 + (flip ? HW.ax - x : x - HW.ax), Y0 + y - HW.ay, c, d);
    }
  }
  if (o.crate) for (let y = 0; y < CRATE_T.length; y++) for (let x = 0; x < 10; x++) {
    const ch = CRATE_T[y][x]; if (ch === '.') continue;
    dot(X0 + (flip ? -1 : 1) * 9 - 5 + x, Y0 - 21 + y, CRATE_C[ch], fd + 0.2 + 20 * k);
  }
  return bb;
}
/* integer-scaled frame onto a plain color buffer (close-up, icons) */
function drawHeroScaled(col, W, H, px, fr, flip, ox, oy, s) {
  const HW = px.sh || WAR_SH, aw = HW.aw();
  const cx = (fr % HW.cols) * HW.cw, cy = Math.floor(fr / HW.cols) * HW.ch;
  for (let y = 0; y < HW.ch; y++) for (let x = 0; x < HW.cw; x++) {
    const c = px[(cy + y) * aw + cx + x]; if (!c) continue;
    const bx = ox + (flip ? HW.ax - x : x - HW.ax) * s, by = oy + (y - HW.ay) * s;
    for (let v = 0; v < s; v++) { const Y = by + v; if (Y < 0 || Y >= H) continue; for (let u = 0; u < s; u++) { const X = bx + u; if (X >= 0 && X < W) col[Y * W + X] = c; } }
  }
}
/* scenery billboards from the props atlas, drawn into the static base */
const PROP_FLAT = /^(dais|slab|stone)/;
function blitProp(rb, cam, name, wx, wy) {
  const m = PROPS_META[name]; if (!m) return;
  const [sx, sy, fd] = proj(cam, wx, wy, zAt(wx, wy));
  const tile = m[5];  /* full-cell iso tiles: the cell centre row of the sprite sits on the world point */
  const X0 = Math.round(sx) - (m[2] >> 1), Y0 = tile !== undefined ? Math.round(sy) - tile : Math.round(sy) - (PROP_FLAT.test(name) ? m[3] >> 1 : m[3] - 2);
  const at = ATLAS[m[4] || 'props']; if (!at) return;
  const k = Math.tan(EL) / cam.P, kG = 1 / (Math.tan(EL) * cam.P), src = at.px, aw = at.w, flat = PROP_FLAT.test(name);
  /* soft ground shadow */
  const rx = Math.max(3, m[2] * (/tree|pine/.test(name) ? 0.3 : /temple|fountain|gazebo|portal/.test(name) ? 0.5 : 0.45)), ry = Math.max(1.5, rx * 0.4), gx = Math.round(sx), gy = Math.round(sy);
  if (!name.startsWith('grass') && !flat && tile === undefined) for (let y = -Math.ceil(ry); y <= ry; y++) for (let x = -Math.ceil(rx); x <= rx; x++) {
    if ((x * x) / (rx * rx) + (y * y) / (ry * ry) > 1) continue;
    const X = gx + x, Y = gy + y; if (X < 0 || Y < 0 || X >= rb.w || Y >= rb.h) continue;
    const i = Y * rb.w + X; if (rb.part[i] === -1) rb.col[i] = shadowPack(rb.col[i], 0.3);
  }
  for (let y = 0; y < m[3]; y++) {
    const Y = Y0 + y; if (Y < 0 || Y >= rb.h) continue;
    const d = fd + 0.05 + (tile !== undefined ? (y < tile ? (tile - y) * k : (y - tile) * kG) : (m[3] - y) * k);
    for (let x = 0; x < m[2]; x++) {
      const c = src[(m[1] + y) * aw + m[0] + x]; if (!c) continue;
      const X = X0 + x; if (X < 0 || X >= rb.w) continue;
      const i = Y * rb.w + X;
      if (flat) { if (rb.part[i] === -1) rb.col[i] = c; continue; }
      if (rb.dep[i] > d) continue;
      rb.col[i] = c; rb.dep[i] = d; rb.part[i] = 80000; rb.obj[i] = -1; rb.mat[i] = -1;
    }
  }
  return [Math.max(0, Math.min(X0, gx - Math.ceil(rx))), Math.max(0, Y0), Math.min(rb.w - 1, Math.max(X0 + m[2], gx + Math.ceil(rx))), Math.min(rb.h - 1, Math.max(Y0 + m[3], gy + Math.ceil(ry)))];
}
