'use strict';
/* =====================================================================
   APP — draws the living map every frame (static scenery + dynamic
   puppets), lights it by the clock, follows the hero, and runs the
   close-up equip view.
   ===================================================================== */
const A = { a: 16, scale: 2, vw: 320, vh: 240, vx: 0, vy: 0, dirty: [], heroBB: null, open: false, last: 0, ready: false };
const FX = {};
function fxMats() {
  if (FX.ok) return FX;
  Object.assign(FX, {
    ok: true, flash: M('flash', '#f6f1e6', { flat: true }), fireY: M('fireY', '#ffd35a', { emit: true }), fireO: M('fireO', '#ff8a3d', { emit: true }), fireR: M('fireR', '#d9452f', { emit: true }),
    ember: M('ember', '#b8341f', { emit: true }), emitAny: M('emitAny', '#ffffff', { emit: true }), trail: M('trail', '#fff6dc', { emit: true }),
    plankDk: M('plankDk', '#86643f'), crate: M('crate', '#a8784a'), crateDark: M('crateDark', '#7a5432'), gold: M('gold', '#ffd76a', { emit: true }),
  });
  return FX;
}

/* ---------------------------------------------------------------- per-frame scene */
/* sprite timing: walk cycles step through 8 fixed frames like hand-made animation */
const qT = (t, T, n) => Math.floor(t / (T / n)) * (T / n);
function heroPose(h) {
  const t = h.t;
  switch (h.anim) {
    case 'walk': return POSES.walk(qT(t, 0.52 / SPEED.walk, 8), SPEED.walk);
    case 'run': return POSES.run(qT(t, 0.88 / SPEED.run, 8), SPEED.run);
    case 'carry': return POSES.carry(qT(t, 0.48 / SPEED.carry, 8), SPEED.carry);
    case 'attack': return POSES.attack(h.atk ? h.atk.s : 0);
    case 'spin': return POSES.spin(h.atk ? h.atk.s : 0);
    default: return (POSES[h.anim] || POSES.idle)(t);
  }
}
function zPose(z) {
  switch (z.state) {
    case 'walk': case 'bangGo': return POSES.zwalk(z.t, z.speed);
    case 'engage': case 'bang': return POSES.pound(z.t);
    case 'hit': { const p = POSES.zwalk(0.2, 0); p.lean = -0.25; p.head = { nod: -0.3 }; return p; }
    case 'fall': return POSES.zfall(Math.min(1, z.fs));
    default: { const p = POSES.zwalk(z.t * 0.4, 0); p.footL = [0.03, 0.11, RIG.ankle]; p.footR = [-0.05, -0.11, RIG.ankle]; return p; }
  }
}
/* the forest preview has its own wandering hero; he wears whatever the player picked */
const FH = { x: FS(18.9, 16.9)[0], y: FS(18.9, 16.9)[1], face: -2.3, anim: 'idle', t: 0, hidden: false, tool: null, atk: null, wp: 0, wait: 1.2, left: true };
function curHero() { if (SCENE === 'smithy') { SH.spec = G.hero.spec; return SH; } if (SCENE !== 'forest') return G.hero; FH.spec = G.hero.spec; return FH; }
const FROUTE = [[15.6, 13.6, 0], [15.8, 10.2, 0], [13.6, 8.25, 0], [10.9, 8.9, 0], [9.75, 7.75, 3.2, 'search'], [10.9, 8.9, 0], [10.3, 11.8, 0], [9.7, 14.1, 2.6], [12.2, 13.75, 0], [15.6, 13.6, 0], [17.6, 9.0, 0], [17.9, 7.5, 2.4], [15.8, 10.2, 0], [15.6, 13.6, 0], [18.9, 16.9, 3.0]].map(w => [...FS(w[0], w[1]), w[2], w[3]]);
function heroSpec() {
  const h = curHero(), s = lookSpec(h.spec);
  if (h.tool) s.weapon = h.tool;
  return s;
}
function unionBB(a, b) { return !a ? b : !b ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; }

function blobShadow(rb, cam, x, y, r) {
  const [cx, cy] = proj(cam, x, y, 0);
  const rx = r * cam.P, ry = rx * 0.5;
  const x0 = Math.floor(cx - rx), x1 = Math.ceil(cx + rx), y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
  for (let py = Math.max(0, y0); py <= Math.min(rb.h - 1, y1); py++) for (let px = Math.max(0, x0); px <= Math.min(rb.w - 1, x1); px++) {
    const dx = (px + 0.5 - cx) / rx, dy = (py + 0.5 - cy) / ry;
    if (dx * dx + dy * dy > 1) continue;
    const i = py * rb.w + px;
    if (rb.part[i] === -1) rb.col[i] = shadowPack(rb.col[i], 0.38);
  }
  return [x0, y0, x1, y1];
}
function drawPrims(rb, cam, prims, flashM) {
  let bb = null;
  if (cam.warp && prims.length) {
    let x = 0, y = 0; for (const p of prims) { if (p.br === undefined) bound(p); x += p.bc[0]; y += p.bc[1]; }
    x /= prims.length; y /= prims.length; const w = warpXY(x, y), dx = w[0] - x, dy = w[1] - y;
    prims = prims.map(p => shiftPrim(p, dx, dy));
  }
  for (const p of prims) { if (flashM !== undefined) p.m = flashM; bb = unionBB(bb, rasterPrim(rb, cam, p)); }
  return bb;
}
function pset(rb, x, y, d, c, emit) {
  if (x < 0 || y < 0 || x >= rb.w || y >= rb.h) return false;
  const i = y * rb.w + x;
  if (rb.dep[i] > d + 0.03) return false;
  rb.col[i] = c; if (emit) rb.mat[i] = FX.emitAny;
  return true;
}
function line(rb, cam, a, b, c) {
  const [x0, y0, d0] = proj(cam, a[0], a[1], a[2]), [x1, y1, d1] = proj(cam, b[0], b[1], b[2]);
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let k = 0; k <= n; k++) { const t = k / n; pset(rb, Math.round(lerp(x0, x1, t)), Math.round(lerp(y0, y1, t)), lerp(d0, d1, t) + 0.3, c, true); }
  return [Math.floor(Math.min(x0, x1)) - 1, Math.floor(Math.min(y0, y1)) - 1, Math.ceil(Math.max(x0, x1)) + 1, Math.ceil(Math.max(y0, y1)) + 1];
}

function renderWorld(now, dt) {
  const S = A.S, rb = A.rb, cam = S.cam;
  fxMats();
  updateFades(dt || 0.033);
  for (const r of A.dirty) rb.copyFrom(S.rb, Math.max(0, r[0]), Math.max(0, r[1]), Math.min(rb.w - 1, r[2]), Math.min(rb.h - 1, r[3]));
  A.dirty = [];
  PART_SEQ = 100000;
  const h = curHero(), city = SCENE === 'city';
  const figs = [];
  let dyn = null;
  /* blob shadows */
  if (!h.hidden && !h.arriving) A.dirty.push(blobShadow(rb, cam, h.x, h.y, 0.27));
  if (city) for (const z of G.zombies) if (z.state !== 'fall' || z.fs < 0.6) A.dirty.push(blobShadow(rb, cam, z.x, z.y, 0.27 * (z.spec.bulk || 1)));
  /* gate */
  if (city) {
    const ang = Math.PI / 2 + 1.35 * G.gate, dx = Math.cos(ang), dy = Math.sin(ang), hx = GATE.x, hy = GATE.y0 + 0.06, L = GATE.y1 - GATE.y0 - 0.12;
    const c = [hx + dx * L / 2, hy + dy * L / 2, 0.5];
    const k = 0.42 / Math.hypot(L / 2, 0.42);
    const prims = [P_box(c, [L / 2, 0.03, 0.42], Rz(ang), FX.plankDk), P_box([c[0], c[1], 0.5], [Math.hypot(L / 2, 0.42) - 0.04, 0.045, 0.045], [[dx * (1 - k * k) ** 0.5, dy * (1 - k * k) ** 0.5, k], [-dy, dx, 0], [-dx * k, -dy * k, (1 - k * k) ** 0.5]], FX.crate)];
    prims.forEach(p => { p.obj = 900; p.part = newPart(); });
    OBJ_LINE.set(900, 'mat');
    dyn = unionBB(dyn, drawPrims(rb, cam, prims));
  }
  /* pantry crates */
  if (city) {
    const prims = [];
    for (let i = 0; i < G.stock; i++) {
      const layer = Math.floor(i / 9), j = i % 9, gx = j % 3, gy = Math.floor(j / 3);
      const c = [27.25 + gx * 0.46, 3.7 + gy * 0.55, 0.1 + 0.2 + layer * 0.41];
      prims.push(P_box(c, [0.2, 0.22, 0.2], null, FX.crate), P_box(c, [0.205, 0.225, 0.04], null, FX.crateDark));
    }
    prims.forEach(p => { p.obj = 901; p.part = newPart(); });
    OBJ_LINE.set(901, 'mat');
    dyn = unionBB(dyn, drawPrims(rb, cam, prims));
  }
  /* fire: ember bed (3D) + hand-drawn flames (sprite sheet) */
  if (city) {
    const t = G.time, prims = [P_sph([FIRE[0], FIRE[1], 0.09], 0.12, FX.ember)];
    if (!FIRE_SPR.ready) for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + t * 1.3, z = 0.3 + 0.08 * Math.sin(t * 9 + k * 2);
      prims.push(P_cap([FIRE[0] + Math.cos(a) * 0.05, FIRE[1] + Math.sin(a) * 0.05, 0.12], [FIRE[0] + Math.cos(a) * 0.03, FIRE[1] + Math.sin(a) * 0.03, z], 0.075 - k * 0.012, [FX.fireR, FX.fireO, FX.fireY][k]));
    }
    prims.forEach(p => { p.obj = 902; p.part = newPart(); });
    dyn = unionBB(dyn, drawPrims(rb, cam, prims));
    if (FIRE_SPR.ready) { const fb = blitFire(rb, cam, FIRE[0], FIRE[1], Math.floor((now || 0) / 95) % FIRE_SPR.n); if (fb) A.dirty.push(fb); }
  }
  /* hero: the Warrior sprite as a billboard */
  A.heroBB = null;
  /* while arriving (title and portal opening) the hero is not in the world yet */
  if (!h.hidden && !h.arriving) {
    const hsp = heroSpec(), hf = heroFrame(h, G.time, hsp.model);
    if (Math.abs(Math.cos(h.face) - Math.sin(h.face)) > 0.05) h.left = faceLeft(h.face);
    if (h.dropY) hf.dy = (hf.dy || 0) - Math.round(h.dropY);
    const bb = blitHero(rb, cam, heroPixels(hsp), hf.f, hf.abs ? false : !!h.left !== hf.flipX, h.x, h.y, hf);
    if (bb) { A.heroBB = bb; A.dirty.push([bb[0] - 1, bb[1] - 1, bb[2] + 1, bb[3] + 1]); }
  }
  /* the arrival portal, in the sky above the hero's landing spot (behind the falling hero) */
  if (G.skyPortal && G.skyPortal.s > 0.02) { const pb = blitSkyPortal(rb, cam, h, G.skyPortal.s, G.time); if (pb) A.dirty.push(pb); }
  { const fb = drawField(rb, cam, now); if (fb) A.dirty.push([fb[0] - 2, fb[1] - 2, fb[2] + 2, fb[3] + 2]); }
  /* zombies */
  if (city) for (const z of G.zombies) {
    const fig = buildFigure(z.spec, zPose(z), { x: z.x, y: z.y, z: 0, face: z.face }, { obj: 2000 + z.id, scale: HERO_SCALE });
    dyn = unionBB(dyn, drawPrims(rb, cam, fig.prims, z.flash > 0 ? FX.flash : undefined));
    figs.push(fig);
  }
  if (dyn) { A.dirty.push(dyn); outlinePass(rb, dyn[0] - 1, dyn[1] - 1, dyn[2] + 1, dyn[3] + 1); }
  /* particles */
  for (const p of G.parts) {
    const [px, py, d] = proj(cam, p.x, p.y, p.z);
    const f = p.life / p.max;
    if (p.puff || p.star) { const bb2 = p.puff ? drawPuff(rb, Math.round(px), Math.round(py), d, f) : drawStar(rb, Math.round(px), Math.round(py), d, f); if (bb2) A.dirty.push(bb2); continue; }
    if ((p.dust || p.smoke) && f > 0.55 && ((Math.round(px) + Math.round(py) + (f > 0.8 ? 1 : 0)) & 1)) continue;
    const X = Math.round(px), Y = Math.round(py);
    if (pset(rb, X, Y, d, p.c, p.emit)) A.dirty.push([X - 1, Y - 1, X + 1, Y + 1]);
    if (p.smoke && f < 0.7) pset(rb, X + 1, Y, d, p.c, false);
  }
  /* faces */
  const blink = (G.time % 3.7) < 0.12;
  for (const f of figs) drawDecals(rb, cam, f, blink);
}

/* ---------------------------------------------------------------- light by the clock */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16);
function ambientAt(c) {
  c = ((c % 24) + 24) % 24;
  const K = [[0, [0.34, 0.41, 0.64]], [5, [0.36, 0.42, 0.64]], [6.2, [0.95, 0.82, 0.8]], [8, [1, 1, 1]], [16, [1, 1, 1]], [17.6, [1.05, 0.9, 0.76]], [19.2, [0.62, 0.5, 0.62]], [20.3, [0.34, 0.41, 0.64]], [24, [0.34, 0.41, 0.64]]];
  for (let i = 0; i < K.length - 1; i++) if (c >= K[i][0] && c <= K[i + 1][0]) { const t = (c - K[i][0]) / (K[i + 1][0] - K[i][0]); return K[i][1].map((v, k) => lerp(v, K[i + 1][1][k], smooth(t))); }
  return [1, 1, 1];
}
function lights(amb) {
  const dark = clamp((1 - amb[0]) / 0.66 * 1.3 - 0.15, 0, 1);
  if (dark < 0.05) return [];
  const t = G.time, L = [];
  if (SCENE === 'forest') { L.push({ x: CAMP.fire[0], y: CAMP.fire[1], z: 0.35, r: 3.2, k: 1.1 * dark, c: [1.0, 0.62, 0.3] }); const fh = curHero(); if (fh.spec.head === 'headlamp') L.push({ x: fh.x + Math.cos(fh.face) * 1.1, y: fh.y + Math.sin(fh.face) * 1.1, z: 0.1, r: 1.25, k: 0.95 * dark, c: [0.85, 0.92, 1.0] }); return L; }
  const fl = 0.92 + 0.08 * Math.sin(t * 13) * Math.sin(t * 7.3);
  L.push({ x: FIRE[0], y: FIRE[1], z: 0.35, r: 2.9, k: 1.15 * fl * dark, c: [1.0, 0.62, 0.3] });
  L.push({ x: 31.95, y: 7.05, z: 0.9, r: 1.3, k: 0.75 * dark, c: [1.0, 0.8, 0.5] });
  const h = G.hero;
  if (!h.hidden && h.spec.head === 'headlamp') L.push({ x: h.x + Math.cos(h.face) * 1.1, y: h.y + Math.sin(h.face) * 1.1, z: 0.1, r: 1.25, k: 0.95 * dark, c: [0.85, 0.92, 1.0] });
  return SCENE === 'city' ? L.map(l => { const w = warpXY(l.x, l.y); return Object.assign({}, l, { x: w[0], y: w[1] }); }) : L;
}
function blit(now) {
  const S = A.S, rb = A.rb, cam = S.cam, out = A.out32, W = A.vw, H = A.vh;
  const sh = G.shake > 0 ? Math.round(Math.sin(now * 0.09) * 1) : 0;
  const vx = clamp(Math.round(A.vx) + sh, 0, rb.w - W), vy = clamp(Math.round(A.vy), 0, rb.h - H);
  const amb = SCENE === 'smithy' ? [1, 1, 1] : ambientAt(G.clock);
  const Ls = SCENE === 'smithy' ? [] : lights(amb);
  const day = amb[0] > 0.995 && amb[1] > 0.995 && amb[2] > 0.995 && !Ls.length;
  if (day) { blitPlain(rb, out, vx, vy, W, H, W); }
  else {
    const nightK = clamp((1 - amb[0]) / 0.66, 0, 1);
    for (let y = 0; y < H; y++) {
      const by = y + vy;
      for (let x = 0; x < W; x++) {
        const bx = x + vx, i = by * rb.w + bx;
        let c = rb.col[i];
        const m = rb.mat[i];
        const mm = m >= 0 ? MATS[m] : null;
        if (mm && mm.emit) { out[y * W + x] = c; continue; }
        if (mm && mm.night && nightK > 0.4 && (c === mm.T[0] || c === mm.T[1] || c === mm.T[2])) { out[y * W + x] = mm.night; continue; }
        let lr = amb[0], lg = amb[1], lb = amb[2];
        if (Ls.length) {
          const p = unproj(cam, bx, by, rb.dep[i]);
          let f = 0, cr = 0, cg = 0, cb = 0;
          for (const L of Ls) {
            const dx = p[0] - L.x, dy = p[1] - L.y, dz = (p[2] - L.z) * 1.3;
            const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (d >= L.r) continue;
            const k = Math.pow(1 - d / L.r, 1.4) * L.k;
            f += k; cr += k * L.c[0]; cg += k * L.c[1]; cb += k * L.c[2];
          }
          if (f > 0) {
            const q = Math.floor(f * 4 + BAYER[(by & 3) * 4 + (bx & 3)]) / 4;
            const s = q / f;
            lr += cr * s; lg += cg * s; lb += cb * s;
          }
        }
        const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255;
        out[y * W + x] = packRGB(Math.min(255, r * lr) | 0, Math.min(255, g * lg) | 0, Math.min(255, b * lb) | 0);
      }
    }
  }
  A.ctx.putImageData(A.img, 0, 0);
  A.vxR = vx; A.vyR = vy;
}

/* ---------------------------------------------------------------- camera */
function followCam(dt) {
  const h = curHero(), cam = A.S.cam;
  if (A.manual) { A.vx = clamp(A.vx, 0, A.rb.w - A.vw); A.vy = clamp(A.vy, 0, A.rb.h - A.vh); return; }
  let tx = h.x, ty = h.y;
  if (h.hidden) { tx = NODES.DOOR[0] - 1.5; ty = NODES.DOOR[1] + 1; }
  if (SCENE === 'forest' && WAR.phase !== 'none') { const us = WAR.units.filter(u => u.hp > 0); if (us.length) { tx = us.reduce((a, u) => a + u.x, 0) / us.length; ty = us.reduce((a, u) => a + u.y, 0) / us.length; } }
  if (SCENE === 'smithy') { tx = 3.6; ty = 3.4; }
  if (SCENE === 'city' && (G.threat.phase === 'battle' || G.threat.phase === 'incoming' || G.threat.phase === 'held')) { tx = 24.2; ty = 8.4; }
  const [cx, cy] = proj(cam, tx, ty, 0.6);
  /* a dead-zone box in whole pixels: the view stays still while the target moves inside the box and then moves pixel for pixel with it,
     so the hero and the ground never slide against each other by a sub-pixel (that slide is what read as the screen shaking) */
  const gx = Math.round(clamp(cx - A.vw / 2, 0, A.rb.w - A.vw)), gy = Math.round(clamp(cy - A.vh * 0.52, 0, A.rb.h - A.vh));
  if (A.snap) { A.vx = gx; A.vy = gy; A.snap = false; return; }
  const bx = Math.round(A.vw * 0.1), by = Math.round(A.vh * 0.1), far = 90;
  const step = (v, g, b) => {
    const d = g - v;
    if (Math.abs(d) <= b) return Math.round(v);
    const over = d - Math.sign(d) * b;
    /* a long way off (war starts, horde arrives): glide there, still in whole pixels */
    if (Math.abs(over) > far) return Math.round(v + over * Math.min(1, dt * 3));
    return Math.round(v + over);
  };
  A.vx = step(A.vx, gx, bx); A.vy = step(A.vy, gy, by);
}
/* tall buildings turn see-through while they hide the hero */
let fadeT = 0;
function updateFades(dt) {
  const S = A.S, h = curHero();
  fadeT -= dt;
  /* sample points on the hero: a layer in front of any of them goes see-through */
  const pts = [];
  if (!h.hidden) for (const z of [0.15, 0.75, 1.35]) pts.push(proj(S.cam, h.x, h.y, z));
  for (const L of S.layers) {
    let target = 0;
    for (const [sx, sy, d] of pts) {
      const X = Math.round(sx), Y = Math.round(sy);
      if (X < L.x0 || X > L.x1 || Y < L.y0 || Y > L.y1) continue;
      const li = (Y - L.y0) * L.rb.w + (X - L.x0);
      if (L.rb.part[li] !== -2 && L.rb.dep[li] > d + 0.03) { target = 2; break; }
    }
    L.target = target;
  }
  if (fadeT > 0) return;
  fadeT = 0.07;
  for (const L of S.layers) {
    if (L.fade === L.target) continue;
    L.fade += Math.sign(L.target - L.fade);
    recompose(S, L.x0, L.y0, L.x1, L.y1);
    A.rb.copyFrom(S.rb, L.x0, L.y0, L.x1, L.y1);
  }
}

/* ---------------------------------------------------------------- close-up */
const E = { a: 62, w: 170, h: 176, face: Math.PI / 4, auto: true, t: 0, rb: null, preview: null, drag: null };
function renderCloseup(dt) {
  if (!E.rb) { E.rb = new RB(E.w, E.h); }
  const rb = E.rb; rb.clear(0);
  E.t += dt;
  if (E.auto) E.face += dt * 0.55;
  const cam = makeCam(E.a, E.w / 2, E.h * 0.86);
  const h = G.hero;
  /* ground disc from the real ground under the hero */
  const R = 0.72;
  const [cx, cy] = proj(cam, 0, 0, 0);
  for (let py = Math.floor(cy - R * cam.P * 0.6); py <= Math.min(E.h - 1, cy + R * cam.P * 0.6); py++) for (let px = Math.max(0, Math.floor(cx - R * cam.P)); px <= Math.min(E.w - 1, cx + R * cam.P); px++) {
    if (py < 0) continue;
    const X = (px + 0.5 - cam.ox) / cam.P, Y = (py + 0.5 - cam.oy) / cam.P;
    const ox = X * CR[0] - Y * CU[0] + D0 * CB[0], oy = X * CR[1] - Y * CU[1] + D0 * CB[1], oz = -Y * CU[2] + D0 * CB[2];
    const t = -oz / RDZ, x = ox + t * RDX, y = oy + t * RDY;
    const d = Math.hypot(x, y); if (d > R) continue;
    const i = py * E.w + px;
    let c = groundAt(NODES.YARD[0] + x * 0.35, NODES.YARD[1] + y * 0.35);
    if (d > R - 0.05) c = OUTLINE; else if (d > R - 0.13) c = shadowPack(c, 0.3);
    rb.col[i] = c; rb.dep[i] = D0 - t; rb.part[i] = -1; rb.obj[i] = -1; rb.mat[i] = -1;
  }
  PART_SEQ = 500000;
  let pose;
  if (E.preview) {
    E.preview.s += dt / 0.7;
    pose = POSES.attack(Math.min(1, E.preview.s));
    if (E.preview.s >= 1.25) E.preview = null;
  } else pose = POSES.idle(E.t);
  const spec = lookSpec(h.spec);
  blobShadow(rb, cam, 0, 0, 0.3);
  const [fx, fy] = proj(cam, 0, 0, 0);
  const st = { anim: E.preview ? 'attack' : 'idle', atk: E.preview ? { s: Math.min(0.999, E.preview.s) } : null };
  st.face = E.face;
  const hf = heroFrame(st, E.t, spec.model);
  drawHeroScaled(rb.col, E.w, E.h, heroPixels(spec), hf.f, hf.abs ? false : faceLeft(E.face), Math.round(fx), Math.round(fy) + 2, 3);
  const ctx = E.ctx; const id = E.img; new Uint32Array(id.data.buffer).set(rb.col); ctx.putImageData(id, 0, 0);
}

/* the portal: one frame of its strip, standing like any prop */
function blitPortal(rb, cam, wx, wy, f) {
  const W = PORTAL.w, H = PORTAL.h, src = ATLAS.portal.px, aw = ATLAS.portal.w;
  const [px, py, pd] = proj(cam, wx, wy, 0);
  const ox = Math.round(px) - (W >> 1), oy = Math.round(py) - H + 6, k = Math.tan(EL) / cam.P;
  for (let y = 0; y < H; y++) {
    const Y = oy + y; if (Y < 0 || Y >= rb.h) continue;
    const d = pd + 0.05 + (H - y) * k;
    for (let x = 0; x < W; x++) {
      const c = src[y * aw + f * W + x]; if (!c) continue;
      const X = ox + x; if (X < 0 || X >= rb.w) continue;
      const i = Y * rb.w + X; if (rb.dep[i] > d) continue;
      rb.col[i] = c; rb.dep[i] = d; rb.part[i] = 90002; rb.obj[i] = -1; rb.mat[i] = -1;
    }
  }
  return [ox - 1, oy - 1, ox + W + 1, oy + H + 1];
}

/* the arrival portal: a glowing ring seen slightly from below, with a swirl inside, opening (s 0..1) in the sky where
   the hero starts its fall; drawn over the world but never over the hero (part 90000) */
const SKY_RING = ['#63e6ff', '#b98cff', '#e9f6ff', '#8f6bff'], SKY_IN = ['#0b0718', '#1a0f3a', '#2c1a66', '#5a3aa8'];
let SKY_PC = null;
function blitSkyPortal(rb, cam, h, s, t) {
  if (!SKY_PC) SKY_PC = { ring: SKY_RING.map(pcol), inner: SKY_IN.map(pcol) };
  const rx = Math.max(2, 30 * s), ry = Math.max(1, 11 * s);
  const [px, py] = proj(cam, h.x, h.y, zAt(h.x, h.y));
  const cx = Math.round(px), cy = Math.round(py) - DROP_FROM - 18;
  const x0 = Math.floor(cx - rx * 1.2), x1 = Math.ceil(cx + rx * 1.2), y0 = Math.floor(cy - ry * 1.2), y1 = Math.ceil(cy + ry * 1.2);
  for (let Y = y0; Y <= y1; Y++) {
    if (Y < 0 || Y >= rb.h) continue;
    for (let X = x0; X <= x1; X++) {
      if (X < 0 || X >= rb.w) continue;
      const dx = (X - cx) / rx, dy = (Y - cy) / ry, r = Math.sqrt(dx * dx + dy * dy);
      if (r > 1.18) continue;
      const i = Y * rb.w + X; if (rb.part[i] === 90000) continue;
      const a = Math.atan2(dy, dx);
      let c;
      if (r > 0.82) {
        if (r > 1.08 && ((X + Y) & 1)) continue;
        const v = Math.sin(a * 7 + t * 5);
        c = v > 0.75 ? SKY_PC.ring[2] : v > 0 ? SKY_PC.ring[0] : v > -0.6 ? SKY_PC.ring[1] : SKY_PC.ring[3];
      } else {
        const v = Math.sin(a * 3 + r * 9 - t * 6);
        c = r < 0.22 ? SKY_PC.inner[0] : v > 0.55 ? SKY_PC.inner[3] : v > 0 ? SKY_PC.inner[2] : SKY_PC.inner[1];
      }
      rb.col[i] = c; rb.dep[i] = 1e9; rb.part[i] = 90003; rb.obj[i] = -1; rb.mat[i] = -1;
    }
  }
  return [x0 - 1, y0 - 1, x1 + 1, y1 + 1];
}

/* the campfire flames: one frame of the sprite sheet, standing on the ember bed */
function blitFire(rb, cam, wx, wy, f) {
  const fr = FIRE_SPR.frames[f], W = FIRE_SPR.w, H = FIRE_SPR.h;
  const [px, py, pd] = proj(cam, wx, wy, 0.05);
  const ox = Math.round(px) - W / 2, oy = Math.round(py) - H + 2;
  const k = Math.tan(EL) / cam.P, em = FX.emitAny;
  let bb = null;
  for (let y = 0; y < H; y++) {
    const Y = oy + y; if (Y < 0 || Y >= rb.h) continue;
    const d = pd + 0.05 + (H - y) * k;
    for (let x = 0; x < W; x++) {
      const c = fr[y * W + x]; if (!c) continue;
      const X = ox + x; if (X < 0 || X >= rb.w) continue;
      const i = Y * rb.w + X; if (rb.dep[i] > d) continue;
      rb.col[i] = c; rb.dep[i] = d; rb.part[i] = 90001; rb.obj[i] = -1; rb.mat[i] = em;
      bb = bb ? [Math.min(bb[0], X), Math.min(bb[1], Y), Math.max(bb[2], X), Math.max(bb[3], Y)] : [X, Y, X, Y];
    }
  }
  return bb;
}

/* pixel puff: a round dust cloud that grows, then breaks up */
const PUFF = [packHex('#d9d2c3'), packHex('#b5ad9e'), packHex('#8f877a')];
function drawPuff(rb, cx, cy, d, f) {
  const r = 1 + f * 2.6;
  const R = Math.ceil(r);
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const q = (x * x) / (r * r) + (y * y) / (r * r * 0.7);
    if (q > 1) continue;
    if (f > 0.55 && ((x + y + cx + cy) & 1)) continue;
    if (f > 0.8 && ((x + cx) & 1)) continue;
    const c = y < -r * 0.3 && x < r * 0.3 ? PUFF[0] : q > 0.6 || y > r * 0.3 ? PUFF[2] : PUFF[1];
    pset(rb, cx + x, cy + y, d + 0.2, c, false);
  }
  return [cx - R - 1, cy - R - 1, cx + R + 1, cy + R + 1];
}
/* impact star: a white four-point flash for a few frames */
const STAR = [
  ['..w..', '..w..', 'wwWww', '..w..', '..w..'],
  ['w...w', '.w.w.', '..W..', '.w.w.', 'w...w'],
];
function drawStar(rb, cx, cy, d, f) {
  const T = STAR[f < 0.5 ? 0 : 1], s = f < 0.5 ? 1 : 1;
  const cw = packHex('#fff6dc'), cW = packHex('#ffffff');
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
    const ch = T[y][x]; if (ch === '.') continue;
    pset(rb, cx - 2 + x, cy - 2 + y, d + 0.6, ch === 'W' ? cW : cw, true);
  }
  return [cx - 3, cy - 3, cx + 3, cy + 3];
}
