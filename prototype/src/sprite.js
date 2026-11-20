'use strict';
/* =====================================================================
   SPRITE FORGE — 2D pixel-art characters.
   The 3D pose skeleton (POSES + IK) still drives every animation, but
   nothing is ray-traced any more: joints are projected with a flatter
   "character camera" (15° instead of 30°, the usual sprite cheat) and
   each body part is painted from hand-drawn pixel templates (head,
   hair, torso, outfit details, feet, gear) or short pixel strokes
   (arms, legs). Parts are layered back-to-front by joint depth, then
   a selective inner line and a dark silhouette outline are added.
   ===================================================================== */
const SPR = { K: 25, W: 72, H: 84, AX: 36, AY: 72 };
const SPR_E = 15 * Math.PI / 180;
const SPR_R = [R2, -R2, 0];
const SPR_U = [-Math.sin(SPR_E) * R2, -Math.sin(SPR_E) * R2, Math.cos(SPR_E)];
const SPR_B = [Math.cos(SPR_E) * R2, Math.cos(SPR_E) * R2, Math.sin(SPR_E)];
function sproj(p) {
  return [(p[0] * SPR_R[0] + p[1] * SPR_R[1]) * SPR.K, -(p[0] * SPR_U[0] + p[1] * SPR_U[1] + p[2] * SPR_U[2]) * SPR.K, p[0] * SPR_B[0] + p[1] * SPR_B[1] + p[2] * SPR_B[2]];
}
/* world facing angle → 0 S, 1 SE, 2 E, 3 NE, 4 N, 5 NW, 6 W, 7 SW */
function dir8(a) { let k = Math.round(-(a - Math.PI / 4) / (Math.PI / 4)); return ((k % 8) + 8) % 8; }
const VIEW_OF = [[0, false], [1, false], [2, false], [3, false], [4, false], [3, true], [2, true], [1, true]];

/* ---------------------------------------------------------------- color ramps */
const pk = h => packHex(h);
function ramp(base, o = {}) {
  return {
    L: pk(mixHex(base, o.lt || '#fff1d6', o.l ?? 0.3)), B: pk(base),
    S: pk(mixHex(base, o.st || '#2a1e44', o.s ?? 0.3)), D: pk(mixHex(base, '#140c20', o.d ?? 0.56)),
  };
}
const SPR_LINE = pk('#1a1220');
const darken = (c, k) => { const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255; return packRGB(r * k | 0, g * k | 0, b * k | 0); };
const mixPk = (c, d, t) => { const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255, R = d & 255, G = (d >> 8) & 255, B = (d >> 16) & 255; return packRGB(r + (R - r) * t | 0, g + (G - g) * t | 0, b + (B - b) * t | 0); };

const OUTFITS = {
  tee: { cloth: null, collar: 'shade', pants: 'jeans', feet: 'sneaker', sleeve: 'short', hands: 'skin', print: '#efe9da' },
  hoodie: { cloth: '#5f6b4f', collar: '#4f5a41', pants: 'jeans', feet: 'sneaker', sleeve: 'long', hands: 'skin', print: '#ece6d6' },
  jacket: { cloth: '#8d6439', collar: '#5f4122', inner: 'sig', pants: 'cargo', feet: 'boot', sleeve: 'long', hands: 'glove', zip: '#d6dbe0' },
  vest: { cloth: '#33425a', collar: '#273347', pants: 'cargo', feet: 'boot', sleeve: 'long', sleeveCol: '#5f6b4f', hands: 'glove', zip: '#c9cfd6' },
  cape: { cloth: '#33425a', collar: '#273347', pants: 'cargo', feet: 'boot', sleeve: 'long', sleeveCol: '#5f6b4f', hands: 'glove', zip: '#c9cfd6', mantle: '#8f7d50' },
};
const PANTS = { jeans: '#3f5b87', cargo: '#6a6246' };
const LOOKS = new Map();
function lookOfSpec(spec) {
  const key = [spec.skin, spec.hairColor, spec.eyes, spec.sig, spec.body].join('|');
  if (LOOKS.has(key)) return LOOKS.get(key);
  const skinHex = SKIN[spec.skin] || SKIN[1];
  const sk = ramp(skinHex, { lt: '#fff6ec', l: 0.32, st: '#6a2c48', s: 0.22, d: 0.5 });
  const blush = pk(mixHex(skinHex, '#e46a6a', 0.32));
  const mouth = pk(mixHex(skinHex, '#5a2030', 0.5));
  const hairHex = HAIRC[spec.hairColor] || HAIRC[1];
  const hr = ramp(hairHex, { lt: '#ffe6b8', l: 0.26, st: '#160e2a', s: 0.32, d: 0.6 });
  const eyeHex = EYEC[spec.eyes] || EYEC[2];
  const of = OUTFITS[spec.body] || OUTFITS.tee;
  const sigHex = spec.sig || SIGC[0];
  const cl = ramp(of.cloth || sigHex);
  const col = of.collar === 'shade' ? ramp(mixHex(sigHex, '#1c1730', 0.3)) : ramp(of.collar);
  const inner = ramp(of.inner === 'sig' ? sigHex : (of.cloth || sigHex));
  const pa = ramp(PANTS[of.pants]);
  const sleeve = ramp(of.sleeveCol || of.cloth || sigHex);
  const L = {
    skin: sk, hair: hr, outfit: of, cloth: cl, sleeve, pants: pa,
    hands: of.hands === 'glove' ? ramp('#6b5140', { l: 0.22 }) : sk,
    head: { S: sk.B, s: sk.S, L: sk.L, k: sk.D, r: blush, m: mouth, o: SPR_LINE, w: pk('#ffffff'), E: pk(eyeHex), e: pk(mixHex(eyeHex, '#120a1e', 0.5)) },
    hairMap: { H: hr.B, h: hr.S, G: hr.L, d: hr.D, t: pk(mixHex(sigHex, '#1c1730', 0.15)) },
    hairBack: { B: hr.B, b: hr.S, D: hr.D },
    torso: {
      C: cl.B, c: cl.S, Q: cl.L, q: cl.D, N: col.B, n: col.S, Z: inner.B, z: pk(of.zip || '#c9cfd6'), U: cl.D, Y: pk(of.print || '#efe9da'), y: pk(mixHex(of.print || '#efe9da', '#5a4a60', 0.35)),
      T: pk('#4a3426'), t: pk('#e0bf55'), P: pa.B, p: pa.S, K: pk(of.mantle || '#8f7d50'), k: pk(mixHex(of.mantle || '#8f7d50', '#2a1e44', 0.3)),
    },
    foot: of.feet === 'boot'
      ? { F: pk('#5c3e2b'), f: pk('#432c20'), R: pk('#2a201c'), O: pk('#262022') }
      : { F: pk('#e8e2d4'), f: pk('#b9b2a6'), R: pk('#cf5640'), O: pk('#77716a') },
    cuff: of.sleeve === 'long' ? pk(mixHex(of.sleeveCol || of.cloth || sigHex, '#140c20', 0.35)) : 0,
    jeansCuff: of.pants === 'jeans' ? pk('#5f7fb0') : 0,
    bootTop: of.feet === 'boot' ? ramp('#5c3e2b') : null,
  };
  LOOKS.set(key, L);
  return L;
}
const GEAR = {
  pack: { K: pk('#b0563a'), k: pk('#86392a'), J: pk('#8e4130'), j: pk('#6a2f24'), I: pk('#3a2d24'), u: pk('#e8c860'), o: pk('#5f7346') },
  helmet: { M: pk('#34466a'), m: pk('#243149'), G: pk('#6d86b0'), V: pk('#bfe0f0'), v: pk('#86b2cc') },
  lamp: { b: pk('#2c2a30'), Y: pk('#e0cc4a'), y: pk('#b39f2e'), l: pk('#fffbe6') },
  crate: { W: pk('#c8925a'), w: pk('#a8784a'), v: pk('#7a5432'), n: pk('#5a3c24'), m: pk('#d8d2c4') },
};
const WEAPON_COL = {
  pipe: { G: pk('#c9cfd6'), M: pk('#868e98'), m: pk('#5d636c'), r: pk('#9a6440'), t: pk('#2e2a2f'), T: pk('#e2574c') },
  bat: { W: pk('#d9a46a'), w: pk('#b07a45'), v: pk('#86592f'), t: pk('#2e2a2f'), T: pk('#4fb3a9') },
  machete: { E: pk('#f4f7f9'), G: pk('#d0d6dc'), M: pk('#a3abb4'), m: pk('#737b85'), k: pk('#3b3436'), Y: pk('#d6b45e') },
  axe: { E: pk('#eef2f5'), R: pk('#cc3b2c'), r: pk('#962a20'), k: pk('#2a2729'), Y: pk('#e2b84a'), y: pk('#b48d2c') },
  gateaxe: { E: pk('#f1f4f7'), K: pk('#5a606c'), k: pk('#363a43'), A: pk('#ffcc5c'), t: pk('#2e2a2f'), T: pk('#d6a33e'), Y: pk('#8a5d3a') },
  hammer: { k: pk('#3a3e47'), M: pk('#8f97a1'), G: pk('#d0d6dc'), m: pk('#5d636c'), w: pk('#b07a45'), t: pk('#2e2a2f') },
  signedbat: { W: pk('#e2b37a'), w: pk('#bf8a52'), v: pk('#8f6236'), t: pk('#2e2a2f'), T: pk('#d6a33e'), A: pk('#2a2440') },
};
const EMIT_CODES = { l: 1, A: 1 };

/* ---------------------------------------------------------------- skeleton (same math as the 3D puppet) */
function rigJoints(spec, pose, face) {
  const bulk = spec.bulk || 1;
  const cf = Math.cos(face), sf = Math.sin(face);
  const Gl = pose.global || {}, gp = Gl.pitch || 0, gz = Gl.z || 0;
  const W = v => {
    let x = v[0], y = v[1], z = v[2];
    if (gp) { const c = Math.cos(gp), s = Math.sin(gp); const x2 = x * c + z * s; z = -x * s + z * c; x = x2; }
    z += gz;
    return [x * cf - y * sf, x * sf + y * cf, z];
  };
  const O = W([0, 0, 0]);
  const Wd = v => vnorm(vsub(W(v), O));
  const pel = pose.pelvis || [0, 0, RIG.hip];
  const lean = pose.lean || 0, twist = pose.twist || 0, sway = pose.sway || 0;
  const UBd = v => rotX(rotY(rotZ(v, twist), lean), sway);
  const UB = v => vadd(pel, UBd(v));
  const AX = [UBd([1, 0, 0]), UBd([0, 1, 0]), UBd([0, 0, 1])];
  const FWD = AX[0];
  const J = { pel: W(pel), hips: W(UB([0, 0, -0.01])), chest: W(UB([0, 0, 0.2])), neck: W(UB([0, 0, 0.27])), fwd: Wd(FWD), side: Wd(AX[1]), up: Wd(AX[2]), back: W(UB([-0.17, 0, 0.17])), legs: {}, arms: {} };
  for (const side of [1, -1]) {
    const hip = vadd(pel, rotZ([0, side * RIG.pelvisW * bulk, -0.03], twist * 0.3));
    const tgt = side > 0 ? (pose.footL || [0.02, 0.09, RIG.ankle]) : (pose.footR || [0.02, -0.09, RIG.ankle]);
    const [knee, ankle] = ik2(hip, tgt, RIG.thigh, RIG.shin, vnorm([1, side * 0.12, 0.05]));
    J.legs[side] = { hip: W(hip), knee: W(knee), ankle: W(ankle) };
  }
  for (const side of [1, -1]) {
    const sh = UB([0, side * RIG.shW * bulk, 0.255]);
    let elbow, hand;
    const tgt = side > 0 ? pose.handL : pose.handR;
    if (tgt) {
      const pole = side > 0 ? (pose.elbowL || [-0.4, 0.8, -0.3]) : (pose.elbowR || [-0.4, -0.8, -0.3]);
      [elbow, hand] = ik2(sh, tgt, RIG.ua, RIG.fa, vnorm(pole));
    } else {
      const A = side > 0 ? (pose.armL || {}) : (pose.armR || {});
      const a = A.a || 0, ab = (A.ab ?? 0.14), e = A.e ?? 0.3;
      const d1 = UBd([Math.sin(a) * Math.cos(ab), side * Math.sin(ab), -Math.cos(a) * Math.cos(ab)]);
      const d2 = UBd([Math.sin(a + e) * Math.cos(ab), side * Math.sin(ab) * 0.7, -Math.cos(a + e) * Math.cos(ab)]);
      elbow = vadd(sh, vmul(d1, RIG.ua)); hand = vadd(elbow, vmul(d2, RIG.fa));
    }
    J.arms[side] = { shL: sh, elL: elbow, hdL: hand };
  }
  const elR = J.arms[-1].elL, hR = J.arms[-1].hdL;
  const wdir = pose.weaponDir ? vnorm(UBd(pose.weaponDir)) : vnorm(vadd(vnorm(vsub(hR, elR)), vadd(vmul(FWD, 0.7), [0, 0, 0.25])));
  const holding = !!(spec.weapon && !pose.noWeapon);
  for (const side of [1, -1]) {
    const a = J.arms[side];
    const ax = vnorm(vsub(a.hdL, a.elL));
    const th = side < 0 && holding ? perpTo(wdir, ax, FWD) : perpTo(vadd(FWD, vmul(AX[1], side * 0.25)), ax, AX[2]);
    const fist = vadd(a.hdL, vmul(ax, 0.035));
    J.arms[side] = { sh: W(a.shL), el: W(a.elL), hd: W(fist), th: Wd(th), grip: W(vadd(a.hdL, vmul(ax, 0.045))) };
  }
  J.wdir = Wd(wdir); J.edge = Wd(perpTo(FWD, wdir, AX[2])); J.holding = holding;
  const neckTop = UB([0.012, 0, 0.32]);
  const Hp = pose.head || {};
  const nod = (Hp.nod || 0) - 0.14;
  const hfu = UBd(rotZ(rotY([1, 0, 0], nod), Hp.turn || 0)), huu = UBd(rotZ(rotY([0, 0, 1], nod), Hp.turn || 0));
  J.hc = W(vadd(neckTop, vadd(vmul(huu, 0.185), vmul(hfu, 0.012))));
  J.hf = Wd(hfu); J.nod = Hp.nod || 0;
  return J;
}

/* ---------------------------------------------------------------- pixel buffer */
class SBuf {
  constructor(w = SPR.W, h = SPR.H) { this.w = w; this.h = h; const n = w * h; this.col = new Uint32Array(n); this.grp = new Int16Array(n); this.ord = new Int16Array(n); this.ln = new Uint8Array(n); this.em = new Uint8Array(n); this.clear(); }
  clear() { this.col.fill(0); this.grp.fill(-1); this.ord.fill(-1); this.ln.fill(0); this.em.fill(0); }
}
let SPR_ORD = 0;
function sset(b, x, y, c, g, line, emit) {
  if (x < 0 || y < 0 || x >= b.w || y >= b.h || !c) return;
  const i = y * b.w + x;
  b.col[i] = c; b.grp[i] = g; b.ord[i] = SPR_ORD; b.ln[i] = line ? 1 : 0; b.em[i] = emit ? 1 : 0;
}
/* paint a template; map: code → packed color; fx: flip */
function paintT(b, rows, ox, oy, map, flip, g, line, rowOf) {
  const h = rows.length;
  for (let r = 0; r < h; r++) {
    const s = rows[r]; if (!s) continue;
    const w = s.length, dx = rowOf ? rowOf(r) : 0;
    for (let c = 0; c < w; c++) {
      const ch = s[c]; if (ch === '.' || ch === ' ') continue;
      const col = map[ch]; if (!col) continue;
      sset(b, ox + dx + (flip ? w - 1 - c : c), oy + r, col, g, line, EMIT_CODES[ch] && map === GEAR.lamp || (ch === 'A' && map === WEAPON_COL.gateaxe));
    }
  }
}
/* a limb: pixel spans along the segment, width w, light on the left/top, shade on the right/bottom */
function stroke(b, a, c, w, R, g, line, shadeOnly) {
  const ax = a[0], ay = a[1], dx = c[0] - ax, dy = c[1] - ay;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
  const vert = Math.abs(dy) >= Math.abs(dx);
  for (let k = 0; k <= n; k++) {
    const t = k / n, cx = ax + dx * t, cy = ay + dy * t;
    if (vert) {
      const y = Math.round(cy), x0 = Math.floor(cx - w / 2 + 0.5);
      for (let i = 0; i < w; i++) sset(b, x0 + i, y, i === w - 1 && w > 1 ? R.S : (i === 0 && w > 2 && !shadeOnly ? R.B : R.B), g, line);
    } else {
      const x = Math.round(cx), y0 = Math.floor(cy - w / 2 + 0.5);
      for (let i = 0; i < w; i++) sset(b, x, y0 + i, i === w - 1 && w > 1 ? R.S : R.B, g, line);
    }
  }
}

/* ---------------------------------------------------------------- weapons: rotated with an 8× EPX upscale (RotSprite-lite) */
const W8 = {};
function epx(src, w, h) {
  const out = new Array(w * 2 * h * 2), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? '.' : src[y * w + x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const P = at(x, y), A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1);
    let p1 = P, p2 = P, p3 = P, p4 = P;
    if (C === A && C !== D && A !== B) p1 = A;
    if (A === B && A !== C && B !== D) p2 = B;
    if (D === C && D !== B && C !== A) p3 = C;
    if (B === D && B !== A && D !== C) p4 = D;
    const o = (y * 2) * w * 2 + x * 2;
    out[o] = p1; out[o + 1] = p2; out[o + w * 2] = p3; out[o + w * 2 + 1] = p4;
  }
  return out;
}
function weapon8(kind) {
  if (W8[kind]) return W8[kind];
  const d = SPD.weapon[kind]; const h = d.t.length, w = Math.max(...d.t.map(r => r.length));
  let a = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a.push(d.t[y][x] || '.');
  let cw = w, ch = h;
  for (let k = 0; k < 3; k++) { a = epx(a, cw, ch); cw *= 2; ch *= 2; }
  return (W8[kind] = { a, w: cw, h: ch, tw: w, th: h, g: d.g });
}
/* draw a weapon whose grip is at G (px) pointing along V (px vector to the tip); E = screen edge direction */
function drawWeapon(b, kind, G, V, E, gID, ord) {
  const T = weapon8(kind), map = WEAPON_COL[kind];
  const len = Math.hypot(V[0], V[1]);
  const L = Math.max(len, 3.5);
  const vn = len > 1e-3 ? [V[0] / len, V[1] / len] : [0, -1];
  const pn = [-vn[1], vn[0]];
  const up = (E[0] * pn[0] + E[1] * pn[1]) > 0 ? 1 : -1;
  const su = (T.tw - T.g[0] - 0.5) / L;
  const R = L + T.th + 2;
  const x0 = Math.floor(G[0] - R), x1 = Math.ceil(G[0] + R), y0 = Math.floor(G[1] - R), y1 = Math.ceil(G[1] + R);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const rx = x + 0.5 - G[0], ry = y + 0.5 - G[1];
    const u = T.g[0] + 0.5 + (rx * vn[0] + ry * vn[1]) * su;
    const v = T.g[1] + 0.5 - up * (rx * pn[0] + ry * pn[1]);
    const U = Math.floor(u * 8), V8 = Math.floor(v * 8);
    if (U < 0 || V8 < 0 || U >= T.w || V8 >= T.h) continue;
    const ch = T.a[V8 * T.w + U]; if (ch === '.') continue;
    sset(b, x, y, map[ch], gID, true, EMIT_CODES[ch] && kind === 'gateaxe');
  }
}

/* ---------------------------------------------------------------- one frame */
const G_TORSO = 1, G_HEAD = 2, G_HAIRB = 3, G_ARM = 4, G_LEG = 6, G_PACK = 8, G_WPN = 9, G_CAPE = 10, G_FX = 11;
function renderSprite(spec, pose, face, o = {}) {
  const b = o.buf || new SBuf();
  b.clear();
  const L = lookOfSpec(spec);
  const J = rigJoints(spec, pose, face);
  const AX = SPR.AX, AY = SPR.AY;
  const P = p => { const q = sproj(p); return [q[0] + AX, q[1] + AY, q[2]]; };
  const R = p => { const q = P(p); return [Math.round(q[0]), Math.round(q[1]), q[2]]; };
  const bodyDir = dir8(Math.atan2(J.fwd[1], J.fwd[0]));
  const [view, flip] = VIEW_OF[bodyDir];
  const headDir = dir8(Math.atan2(J.hf[1], J.hf[0]));
  const [hview, hflip] = VIEW_OF[headDir];
  const outfit = spec.body || 'tee';
  const parts = [];
  const add = (d, fn) => parts.push({ d, fn });
  o.grip = null; o.tip = null;

  /* torso placement: row 7 sits on the pelvis, the top leans with the spine */
  const pelP = P(J.hips), nkP = P(J.neck);
  const tox = Math.round(pelP[0]) - 6, toy = Math.round(pelP[1]) - 7;
  const lean = nkP[0] - pelP[0];
  const rowOf = r => Math.round((7 - r) / 7 * lean);
  const dT = P(J.chest)[2];
  const torsoMap = L.torso;
  const ofs = SPD.outfit[outfit] || [];
  const under = ofs.under ? SPD.outfit[ofs.under] : null;
  add(dT, () => {
    paintT(b, SPD.torso[view], tox, toy, torsoMap, flip, G_TORSO, false, rowOf);
    if (under && under[view]) paintT(b, under[view], tox, toy, torsoMap, flip, G_TORSO, false, rowOf);
    if (ofs[view]) paintT(b, ofs[view], tox, toy, torsoMap, flip, G_TORSO, false, rowOf);
    if (spec.back === 'backpack' && SPD.pack[view].front) paintT(b, SPD.pack[view].front, tox, toy, GEAR.pack, flip, G_TORSO, false, rowOf);
    /* accessories on the belt / chest */
    if (spec.acc === 'beltradio' && view !== 4) { const sx = flip ? tox + 3 : tox + 8; sset(b, sx, toy + 6, pk('#33363d'), G_TORSO, false); sset(b, sx, toy + 7, pk('#2a2c32'), G_TORSO, false); sset(b, sx, toy + 5, pk('#7dff7a'), G_TORSO, false, true); }
    if (spec.acc === 'opradio' && view <= 2) { const sx = flip ? tox + 7 - (view === 2 ? 2 : 0) : tox + 4 + (view === 2 ? 2 : 0); sset(b, sx, toy + 2, pk('#33363d'), G_TORSO, false); sset(b, sx, toy + 3, pk('#2a2c32'), G_TORSO, false); sset(b, sx, toy + 1, pk('#ff5a4a'), G_TORSO, false, true); sset(b, sx, toy + 0, pk('#2a2c32'), G_TORSO, false); }
  });
  /* backpack behind (or over, seen from the back) */
  if (spec.back === 'backpack') {
    const pv = SPD.pack[view];
    const py = toy + (pv.dy || 0);
    if (pv.back) add(dT - 0.2, () => paintT(b, pv.back, tox, py, GEAR.pack, flip, G_PACK, true, rowOf));
    if (pv.over) add(dT + 0.001, () => paintT(b, pv.over, tox, py, GEAR.pack, flip, G_PACK, true, rowOf));
  }
  /* cape behind the body */
  if (outfit === 'cape') {
    const cp = P(J.back);
    add(dT - 0.25, () => drawCape(b, view, flip, tox, toy, rowOf, L));
  }

  /* legs: always behind the torso so the hips cover the thigh tops */
  const legOrder = [1, -1].map(s => ({ s, d: (P(J.legs[s].hip)[2] + P(J.legs[s].knee)[2] + P(J.legs[s].ankle)[2]) / 3 })).sort((a, c) => a.d - c.d);
  legOrder.forEach((lg, i) => {
    add(dT - 0.1 + i * 0.01, () => {
      const g = G_LEG + (lg.s > 0 ? 0 : 1);
      const Lg = J.legs[lg.s];
      const h = R(Lg.hip), k = R(Lg.knee), a = R(Lg.ankle);
      stroke(b, [h[0], h[1]], [k[0], k[1]], 3, L.pants, g, true);
      stroke(b, [k[0], k[1]], [a[0], a[1] - 1], 3, L.pants, g, true);
      if (L.bootTop) stroke(b, [a[0] + (k[0] - a[0]) * 0.28, a[1] - 3], [a[0], a[1] - 1], 3, L.bootTop, g, true);
      else if (L.jeansCuff) { const x0 = Math.floor(a[0] - 1.5 + 0.5); for (let i2 = 0; i2 < 3; i2++) sset(b, x0 + i2, a[1] - 1, L.jeansCuff, g, true); }
      const ft = SPD.foot[L.outfit.feet][view];
      const fw = ft.t[0].length;
      const fx = flip ? a[0] - (fw - 1 - ft.a) : a[0] - ft.a;
      paintT(b, ft.t, fx, a[1], L.foot, flip, g, true);
    });
  });

  /* arms + hands (+ weapon in the right hand) */
  for (const side of [1, -1]) {
    const A = J.arms[side];
    const sh = P(A.sh), el = P(A.el), hd = P(A.hd);
    const dA = (sh[2] + el[2] + hd[2]) / 3;
    const front = dA > dT;
    const dd = front ? dT + 0.02 + (dA - dT) : dT - 0.02 - (dT - dA);
    const g = G_ARM + (side > 0 ? 0 : 1);
    add(dd, () => {
      const S = [Math.round(sh[0]), Math.round(sh[1])], E = [Math.round(el[0]), Math.round(el[1])], H = [Math.round(hd[0]), Math.round(hd[1])];
      if (L.outfit.sleeve === 'short') {
        const mid = [S[0] + (E[0] - S[0]) * 0.5, S[1] + (E[1] - S[1]) * 0.5];
        stroke(b, S, E, 2, L.skin, g, true);
        stroke(b, S, mid, 3, L.cloth, g, true);
        stroke(b, E, H, 2, L.skin, g, true);
      } else {
        stroke(b, S, E, 3, L.sleeve, g, true);
        stroke(b, E, H, 2, L.sleeve, g, true);
        if (L.cuff) { const c = [Math.round(lerp(E[0], H[0], 0.8)), Math.round(lerp(E[1], H[1], 0.8))]; stroke(b, c, c, 3, { B: L.cuff, S: L.cuff }, g, true); }
      }
    });
    /* weapon before the hand that holds it */
    let dH = dd + 0.0005;
    if (side < 0 && J.holding && o.weapon !== false) {
      const kind = spec.weapon;
      const tl = SPD.weapon[kind];
      const Lw = (tl.t[0].length - tl.g[0]) / SPR.K;
      const g0 = P(A.grip), t0 = P(vadd(A.grip, vmul(J.wdir, Lw))), e0 = P(vadd(A.grip, vmul(J.edge, 0.1)));
      const V = [t0[0] - g0[0], t0[1] - g0[1]], Ed = [e0[0] - g0[0], e0[1] - g0[1]];
      const dW = (g0[2] + t0[2]) / 2;
      dH = Math.max(dH, dW + 0.0005);
      add(dW, () => drawWeapon(b, kind, [g0[0], g0[1]], V, Ed, G_WPN));
      o.grip = [g0[0] - AX, g0[1] - AY]; o.tip = [t0[0] - AX, t0[1] - AY];
    }
    add(dH, () => drawHand(b, P(A.hd), P(vadd(A.hd, vmul(A.th, 0.07))), side, L, g, J.holding && side < 0));
  }

  /* head, hair, gear */
  const hc = P(J.hc);
  const hox = Math.round(hc[0]) - 8, hoy = Math.round(hc[1]) - 8 + (J.nod > 0.25 ? 1 : 0);
  const dHd = hc[2];
  const hair = SPD.hair[spec.hair] || SPD.hair.messy;
  add(dHd, () => {
    let rows = SPD.head[hview];
    const blink = o.blink || pose.eyesClosed;
    if (blink && SPD.blink[hview]) { rows = rows.slice(); rows.splice(8, 3, ...SPD.blink[hview]); }
    paintT(b, rows, hox, hoy, L.head, hflip, G_HEAD, true);
    paintT(b, hair[hview], hox, hoy, L.hairMap, hflip, G_HEAD, true);
    if (spec.head === 'helmet') paintT(b, SPD.helmet[hview], hox, hoy, GEAR.helmet, hflip, G_HEAD, true);
    if (spec.head === 'headlamp') paintT(b, SPD.headlamp[hview], hox, hoy, GEAR.lamp, hflip, G_HEAD, true);
  });
  /* long hair / pony tail behind the shoulders */
  add(dT - 0.3, () => paintT(b, hair[hview], hox, hoy, L.hairBack, hflip, G_HAIRB, true));
  /* a carried crate rides in front of the chest between both hands */
  if (pose.carry || o.crate) {
    const hl = P(J.arms[1].hd), hr = P(J.arms[-1].hd);
    const cx = Math.round((hl[0] + hr[0]) / 2), cy = Math.round((hl[1] + hr[1]) / 2);
    const dC = Math.max(hl[2], hr[2]) + 0.0002;
    add(dC, () => paintT(b, SPD.crate, cx - 5, cy - 1, GEAR.crate, false, G_PACK, true));
  }

  parts.sort((p, q) => p.d - q.d);
  SPR_ORD = 0;
  for (const p of parts) { SPR_ORD++; p.fn(); }
  innerLines(b);
  outline(b);
  if (o.trail) {
    if (o.grip && o.trailOn) { o.trail.push({ g: o.grip, t: o.tip }); if (o.trail.length > (o.trailMax || 5)) o.trail.shift(); }
    drawTrail(b, o.trail, AX, AY, o.gold);
  }
  o.view = view; o.flip = flip; o.dir = bodyDir;
  return b;
}

function drawHand(b, h, t, side, L, g, grip) {
  const R = L.hands;
  const cx = Math.round(h[0]), cy = Math.round(h[1]);
  /* a 3×3 fist, rounded at the outer bottom corner, lit from the top left */
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
    if (x === 1 && y === 1) continue;
    sset(b, cx + x, cy + y, (x === 1 || y === 1) ? R.S : R.B, g, true);
  }
  sset(b, cx - 1, cy - 1, R.L, g, true);
  /* the thumb: a lighter knob on the side the thumb points to */
  let dx = t[0] - h[0], dy = t[1] - h[1];
  const l = Math.hypot(dx, dy);
  if (l < 0.3) { dx = side > 0 ? -1 : 1; dy = -0.4; } else { dx /= l; dy /= l; }
  let tx, ty;
  if (Math.abs(dx) >= Math.abs(dy)) { tx = cx + 2 * Math.sign(dx); ty = cy + (Math.abs(dy) > 0.42 ? Math.sign(dy) : 0) - 1 * (Math.abs(dy) <= 0.42 ? 1 : 0); }
  else { ty = cy + 2 * Math.sign(dy); tx = cx + (Math.abs(dx) > 0.42 ? Math.sign(dx) : 0); }
  sset(b, tx, ty, R.L, g, true);
}

function drawCape(b, view, flip, tox, toy, rowOf, L) {
  const K = L.torso.K, k = L.torso.k, D = darken(K, 0.62);
  /* a canvas cape hanging from the shoulders to the calves */
  const rows = [
    ['..kKKKKKKk..', '.kKKKKKKKKk.', '.kKKKKKKKKk.', 'kKKKKKKKKKKk', 'kKKKKKKKKKKk', 'kKKKKKKKKKKk', 'kKKKKKKKKKKk', 'kKKKKKKKKKKk', 'kKKKKKKKKKKk', 'kKKKKKKKKKkk', '.kKkKKkKKkk.', '..k..k..k...'],
    ['.kKKKK......', 'kKKKKK......', 'kKKKKK......', 'kKKKKKK.....', 'kKKKKKK.....', 'kKKKKKKK....', 'kKKKKKKK....', 'kKKKKKKK....', 'kKKKKKKk....', '.kKKkKk.....', '..k..k......'],
    ['..kKKK......', '.kKKKK......', 'kKKKKK......', 'kKKKKKK.....', 'kKKKKKK.....', 'kKKKKKKK....', 'kKKKKKKKK...', 'kKKKKKKKK...', 'kKKKKKKKk...', 'kKKkKKkk....', '.k..k.......'],
    ['..kKKKKKk...', '.kKKKKKKKk..', 'kKKKKKKKKKk.', 'kKKKKKKKKKk.', 'kKKKKKKKKKk.', 'kKKKKKKKKKk.', 'kKKKKKKKKKk.', 'kKKKKKKKKKk.', 'kKKKKKKKKKk.', 'kKKKKKKKKKk.', '.kKkKKkKkk..', '..k..k..k...'],
    ['..kKKKKKKk..', '.kKKKKKKKKk.', 'kKKKKKKKKKKk', 'kKKKKKKKKKKk', 'kKKKKKKKKKKk', 'kKKKKKKKKKKk', 'kKKKKKKKKKKk', 'kKKKKKKKKKKk', 'kKKKKKKKKKKk', 'kKKKKKKKKKKk', '.kKKkKKkKKk.', '..k..k..k...'],
  ][view];
  const map = { K, k, D };
  paintT(b, rows, tox, toy + 1, map, flip, G_CAPE, true, r => rowOf(Math.min(8, r)));
}

/* front parts draw a soft line over the parts they overlap */
function innerLines(b) {
  const w = b.w, h = b.h, src = b.col.slice();
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (!src[i]) continue;
    const g = b.grp[i], o = b.ord[i];
    for (const j of [i - 1, i + 1, i - w, i + w]) {
      if (!src[j] || b.grp[j] === g || b.ord[j] <= o || !b.ln[j]) continue;
      b.col[i] = mixPk(src[i], SPR_LINE, 0.72); break;
    }
  }
}
function outline(b) {
  const w = b.w, h = b.h, src = b.col.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (src[i]) continue;
    if ((x > 0 && src[i - 1]) || (x < w - 1 && src[i + 1]) || (y > 0 && src[i - w]) || (y < h - 1 && src[i + w])) { b.col[i] = SPR_LINE; b.grp[i] = 0; }
  }
}

/* swing smear: a crescent between the last weapon positions (sprite coords) */
const SMEAR = [pk('#fffdf6'), pk('#e4defa'), pk('#b9b0e6'), pk('#8f86c4')];
const SMEAR_GOLD = [pk('#fffbe0'), pk('#ffe08a'), pk('#f2b64a'), pk('#c97a2c')];
function drawTrail(b, tr, AX, AY, gold) {
  const PAL = gold ? SMEAR_GOLD : SMEAR;
  const n = tr.length; if (n < 2) return;
  for (let k = n - 1; k >= 1; k--) {
    const A = tr[k - 1], B = tr[k];
    const age = (n - 1 - k) / Math.max(1, n - 2);
    const c = PAL[Math.min(3, Math.floor(age * 3.2))];
    const pts = [
      [A.g[0] + (A.t[0] - A.g[0]) * 0.55, A.g[1] + (A.t[1] - A.g[1]) * 0.55], [A.g[0] + (A.t[0] - A.g[0]) * 1.12, A.g[1] + (A.t[1] - A.g[1]) * 1.12],
      [B.g[0] + (B.t[0] - B.g[0]) * 1.12, B.g[1] + (B.t[1] - B.g[1]) * 1.12], [B.g[0] + (B.t[0] - B.g[0]) * 0.55, B.g[1] + (B.t[1] - B.g[1]) * 0.55],
    ].map(p => [p[0] + AX, p[1] + AY]);
    fillQuad(b, pts, c, age > 0.6);
  }
}
function fillQuad(b, q, c, dither) {
  const xs = q.map(p => p[0]), ys = q.map(p => p[1]);
  const x0 = Math.floor(Math.min(...xs)), x1 = Math.ceil(Math.max(...xs)), y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (dither && ((x + y) & 1)) continue;
    const px = x + 0.5, py = y + 0.5;
    let inside = true, sgn = 0;
    for (let k = 0; k < 4; k++) {
      const a = q[k], c2 = q[(k + 1) % 4];
      const cr = (c2[0] - a[0]) * (py - a[1]) - (c2[1] - a[1]) * (px - a[0]);
      if (Math.abs(cr) < 1e-6) continue;
      const s = Math.sign(cr);
      if (!sgn) sgn = s; else if (s !== sgn) { inside = false; break; }
    }
    if (!inside || x < 0 || y < 0 || x >= b.w || y >= b.h) continue;
    const i = y * b.w + x;
    b.col[i] = c; b.grp[i] = G_FX; b.em[i] = 1;
  }
}

/* ---------------------------------------------------------------- put a sprite into the world buffer (billboard depth) */
function blitSprite(rb, cam, sb, wx, wy) {
  const [fx, fy, fd] = proj(cam, wx, wy, 0);
  const ox = Math.round(fx) - SPR.AX, oy = Math.round(fy) - SPR.AY;
  const k = Math.tan(EL) / cam.P;
  let bb = null;
  for (let y = 0; y < sb.h; y++) {
    const Y = oy + y; if (Y < 0 || Y >= rb.h) continue;
    const d = fd + 0.12 + (SPR.AY - y) * k;
    for (let x = 0; x < sb.w; x++) {
      const c = sb.col[y * sb.w + x]; if (!c) continue;
      const X = ox + x; if (X < 0 || X >= rb.w) continue;
      const i = Y * rb.w + X;
      if (rb.dep[i] > d) continue;
      rb.col[i] = c; rb.dep[i] = d; rb.part[i] = 90000; rb.obj[i] = -1; rb.mat[i] = sb.em[y * sb.w + x] ? FX_EMIT() : -1;
      if (!bb) bb = [X, Y, X, Y]; else { if (X < bb[0]) bb[0] = X; if (X > bb[2]) bb[2] = X; if (Y < bb[1]) bb[1] = Y; if (Y > bb[3]) bb[3] = Y; }
    }
  }
  return bb;
}
let FX_EMIT_ID = -1;
function FX_EMIT() { if (FX_EMIT_ID < 0) FX_EMIT_ID = M('sprEmit', '#ffffff', { emit: true }); return FX_EMIT_ID; }
/* integer upscale of a sprite into an RB (close-up) */
function blitSpriteScaled(rb, sb, ox, oy, s) {
  for (let y = 0; y < sb.h; y++) for (let x = 0; x < sb.w; x++) {
    const c = sb.col[y * sb.w + x]; if (!c) continue;
    for (let v = 0; v < s; v++) { const Y = oy + y * s + v; if (Y < 0 || Y >= rb.h) continue; for (let u = 0; u < s; u++) { const X = ox + x * s + u; if (X < 0 || X >= rb.w) continue; rb.col[Y * rb.w + X] = c; } }
  }
}
