'use strict';
/* =====================================================================
   CORE — a tiny software renderer that turns simple 3D shapes into
   isometric pixel art. Every pixel is a ray cast from a 2:1 dimetric
   camera (30° elevation, 45° azimuth); no anti-aliasing, 3 tones per
   material, colored outlines decided from depth and material ids.
   ===================================================================== */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);

/* ---------------------------------------------------------------- color */
function hex2rgb(h) { const s = h.replace('#', ''); return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]; }
function rgb2hex(a) { return '#' + a.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''); }
function mixHex(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A.map((v, i) => v + (B[i] - v) * t)); }
function packRGB(r, g, b) { return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0; }
function packHex(h) { const [r, g, b] = hex2rgb(h); return packRGB(r, g, b); }

/* materials: light / base / shade / line, hue-shifted (warm lights, cool shadows) */
const MATS = [];
const MAT_BY = new Map();
function M(name, base, o = {}) {
  if (MAT_BY.has(name)) return MAT_BY.get(name);
  const l = o.l || mixHex(base, '#fff0c8', o.lt ?? 0.30);
  const s = o.s || mixHex(base, '#1c1730', o.st ?? 0.36);
  const line = o.line || mixHex(base, '#0e0a13', 0.66);
  const id = MATS.length;
  MATS.push({ name, T: [packHex(l), packHex(base), packHex(s)], LINE: packHex(line), emit: !!o.emit, flat: !!o.flat, hex: [l, base, s, line] });
  MAT_BY.set(name, id);
  return id;
}
const OUTLINE = packHex('#140f1b');

/* ---------------------------------------------------------------- camera
   world: x, y on the ground (one tile = 1 unit), z up.
   screen right  CR = ( 1,-1, 0)/√2
   screen up     CU = (-sinE/√2, -sinE/√2, cosE)
   toward camera CB = ( cosE/√2,  cosE/√2, sinE)
   1 unit along x → (a, a/2) pixels: the classic 2:1 pixel isometric. */
const EL = Math.PI / 6, CE = Math.cos(EL), SE = Math.sin(EL), R2 = Math.SQRT1_2;
const CR = [R2, -R2, 0], CU = [-SE * R2, -SE * R2, CE], CB = [CE * R2, CE * R2, SE];
const RDX = -CB[0], RDY = -CB[1], RDZ = -CB[2];
const D0 = 60;
/* sun (also the key light): from the upper left of the screen */
const LIGHT = (() => { const v = [-0.25, 0.45, 1.0], l = Math.hypot(...v); return v.map(x => x / l); })();

function makeCam(a, ox = 0, oy = 0) { return { a, P: a * Math.SQRT2, ox, oy }; }
/* ---- city street widening: the game keeps its coordinates; the drawing stretches the two avenue bands
   (centre lines x = 14 and y = 8) to twice their width and pushes everything else apart. A camera with
   cam.warp draws through this map; prims are shifted rigidly (one shift per object). */
const WARP = { cx: 14, cy: 8, hw: 1.45, tx: 23.6 };
function warpXY(x, y) {
  const W = WARP, dx = x - W.cx, dy = y - W.cy;
  const X = Math.abs(dx) <= W.hw ? W.cx + dx * 2 : x + Math.sign(dx) * W.hw;
  const t = Math.min(1, Math.max(0, W.tx - x));
  const Y = y + t * (Math.abs(dy) <= W.hw ? dy : Math.sign(dy) * W.hw);
  return [X, Y];
}
function unwarpXY(X, Y) {
  const W = WARP, dX = X - W.cx;
  const x = Math.abs(dX) <= 2 * W.hw ? W.cx + dX / 2 : X - Math.sign(dX) * W.hw;
  const t = Math.min(1, Math.max(0, W.tx - x)), dY = Y - W.cy;
  const y = Math.abs(dY) <= W.hw * (1 + t) ? W.cy + dY / (1 + t) : Y - Math.sign(dY) * W.hw * t;
  return [x, y];
}
function shiftPrim(p, dx, dy) {
  const q = Object.assign({}, p), add = v => [v[0] + dx, v[1] + dy, v[2]];
  switch (p.t) {
    case 0: case 3: case 4: q.c = add(p.c); break;
    case 1: case 2: case 5: q.a = add(p.a); q.b = add(p.b); break;
    case 6: q.planes = p.planes.map(([a, b, c, d]) => [a, b, c, d + a * dx + b * dy]); break;
  }
  if (p.bc) q.bc = add(p.bc);
  return q;
}
function proj(cam, x, y, z) {
  if (cam.warp) { const w = warpXY(x, y); x = w[0]; y = w[1]; }
  return projRaw(cam, x, y, z);
}
function projRaw(cam, x, y, z) {
  const X = x * CR[0] + y * CR[1];
  const Y = -(x * CU[0] + y * CU[1] + z * CU[2]);
  const D = x * CB[0] + y * CB[1] + z * CB[2];
  return [cam.ox + X * cam.P, cam.oy + Y * cam.P, D];
}
/* world point from a pixel and a depth */
function unproj(cam, px, py, D) {
  const X = (px + 0.5 - cam.ox) / cam.P, Y = (py + 0.5 - cam.oy) / cam.P;
  return [X * CR[0] - Y * CU[0] + D * CB[0], X * CR[1] - Y * CU[1] + D * CB[1], -Y * CU[2] + D * CB[2]];
}

/* ---------------------------------------------------------------- vectors */
const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vmul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vlen = a => Math.hypot(a[0], a[1], a[2]);
const vnorm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const vlerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/* orthonormal frame with the given main axis */
function frameFrom(ax, hint = [0, 0, 1]) {
  const z = vnorm(ax);
  let x = vcross(hint, z);
  if (vlen(x) < 1e-4) x = vcross([1, 0, 0], z);
  x = vnorm(x);
  const y = vcross(z, x);
  return [x, y, z];
}

/* ---------------------------------------------------------------- primitives
   sph {c,r} · cap {a,b,r} · cyl {a,b,r} · box {c,h,R} · ell {c,h,R}
   R = [ex,ey,ez] local axes in world space. Optional clip(x,y,z) → keep? */
function P_sph(c, r, m, o) { return Object.assign({ t: 0, c, r, m }, o); }
function P_cap(a, b, r, m, o) { return Object.assign({ t: 1, a, b, r, m }, o); }
function P_cyl(a, b, r, m, o) { return Object.assign({ t: 2, a, b, r, m }, o); }
function P_box(c, h, R, m, o) { return Object.assign({ t: 3, c, h, R: R || [[1, 0, 0], [0, 1, 0], [0, 0, 1]], m }, o); }
function P_ell(c, h, R, m, o) { return Object.assign({ t: 4, c, h, R: R || [[1, 0, 0], [0, 1, 0], [0, 0, 1]], m }, o); }
/* round cone: sphere-swept cone, radius ra at a and rb at b (limbs, hair strands, tapered handles) */
function P_cone(a, b, ra, rb, m, o) { return Object.assign({ t: 5, a, b, ra, rb, m }, o); }
/* convex hull: planes [nx,ny,nz,d] (inside: n·p <= d); needs bc/br */
function P_hull(planes, bc, br, m, o) { return Object.assign({ t: 6, planes, bc, br, m }, o); }
/* hull from a local frame: c, axes [ex,ey,ez] (world unit vectors), local planes [nx,ny,nz,d] in that frame */
function hullLocal(c, axes, lp, m, o) {
  const planes = lp.map(([nx, ny, nz, d]) => {
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; d /= l;
    const n = [axes[0][0] * nx + axes[1][0] * ny + axes[2][0] * nz, axes[0][1] * nx + axes[1][1] * ny + axes[2][1] * nz, axes[0][2] * nx + axes[1][2] * ny + axes[2][2] * nz];
    return [n[0], n[1], n[2], d + n[0] * c[0] + n[1] * c[1] + n[2] * c[2]];
  });
  let br = 0; for (const q of lp) br = Math.max(br, Math.abs(q[3]) / Math.hypot(q[0], q[1], q[2]));
  return P_hull(planes, c, br * 1.75, m, o);
}
/* a box with optional extra local planes (bevels, points) */
function hullBox(c, axes, h, extra, m, o) {
  const lp = [[1, 0, 0, h[0]], [-1, 0, 0, h[0]], [0, 1, 0, h[1]], [0, -1, 0, h[1]], [0, 0, 1, h[2]], [0, 0, -1, h[2]]].concat(extra || []);
  const p = hullLocal(c, axes, lp, m, o);
  p.br = Math.hypot(h[0], h[1], h[2]) * 1.02;
  return p;
}
/* axis-aligned box from min/max corners */
function P_aabb(x0, y0, z0, x1, y1, z1, m, o) { return P_box([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], null, m, o); }
/* rotation about z */
function Rz(a) { const c = Math.cos(a), s = Math.sin(a); return [[c, s, 0], [-s, c, 0], [0, 0, 1]]; }
/* rotation about a local x axis after z rotation (tilt) */
function Rzx(az, ax) { const c = Math.cos(az), s = Math.sin(az), cx = Math.cos(ax), sx = Math.sin(ax); const ex = [c, s, 0]; const ey0 = [-s, c, 0]; const ey = [ey0[0] * cx, ey0[1] * cx, sx]; const ez = [-ey0[0] * sx, -ey0[1] * sx, cx]; return [ex, ey, ez]; }

function bound(p) {
  switch (p.t) {
    case 0: p.bc = p.c; p.br = p.r; break;
    case 1: case 2: p.bc = vlerp(p.a, p.b, 0.5); p.br = vlen(vsub(p.b, p.a)) / 2 + p.r * (p.t === 2 ? 1.42 : 1); break;
    case 3: case 4: p.bc = p.c; p.br = Math.hypot(p.h[0], p.h[1], p.h[2]); break;
    case 5: p.bc = vlerp(p.a, p.b, 0.5); p.br = vlen(vsub(p.b, p.a)) / 2 + Math.max(p.ra, p.rb); break;
    case 6: break;
  }
  return p;
}

/* hit output (module scratch to avoid allocations) */
let HT = 0, HNX = 0, HNY = 0, HNZ = 1, HIN = false;

function hitSphere(cx, cy, cz, r, ox, oy, oz, dx, dy, dz, clip) {
  const qx = ox - cx, qy = oy - cy, qz = oz - cz;
  const b = qx * dx + qy * dy + qz * dz, c = qx * qx + qy * qy + qz * qz - r * r;
  const h = b * b - c; if (h < 0) return false;
  const sh = Math.sqrt(h);
  let t = -b - sh, inner = false;
  if (clip) {
    if (!clip(ox + t * dx, oy + t * dy, oz + t * dz)) { t = -b + sh; inner = true; if (!clip(ox + t * dx, oy + t * dy, oz + t * dz)) return false; }
  }
  if (t < 0) return false;
  const s = inner ? -1 / r : 1 / r;
  HT = t; HNX = (qx + t * dx) * s; HNY = (qy + t * dy) * s; HNZ = (qz + t * dz) * s; HIN = inner;
  return true;
}
function hitCapsule(p, ox, oy, oz, dx, dy, dz) {
  const ax = p.a[0], ay = p.a[1], az = p.a[2];
  const bax = p.b[0] - ax, bay = p.b[1] - ay, baz = p.b[2] - az;
  const oax = ox - ax, oay = oy - ay, oaz = oz - az, r = p.r;
  const baba = bax * bax + bay * bay + baz * baz;
  const bard = bax * dx + bay * dy + baz * dz;
  const baoa = bax * oax + bay * oay + baz * oaz;
  const rdoa = dx * oax + dy * oay + dz * oaz;
  const oaoa = oax * oax + oay * oay + oaz * oaz;
  const A = baba - bard * bard;
  if (A > 1e-9) {
    const B = baba * rdoa - baoa * bard, C = baba * oaoa - baoa * baoa - r * r * baba;
    const h = B * B - A * C;
    if (h < 0) return false;
    const t = (-B - Math.sqrt(h)) / A;
    const y = baoa + t * bard;
    if (y > 0 && y < baba) {
      const k = y / baba;
      HT = t; HNX = (oax + t * dx - bax * k) / r; HNY = (oay + t * dy - bay * k) / r; HNZ = (oaz + t * dz - baz * k) / r; HIN = false;
      return t > 0;
    }
    return y <= 0 ? hitSphere(ax, ay, az, r, ox, oy, oz, dx, dy, dz) : hitSphere(p.b[0], p.b[1], p.b[2], r, ox, oy, oz, dx, dy, dz);
  }
  return hitSphere(ax, ay, az, r, ox, oy, oz, dx, dy, dz);
}
function hitCylinder(p, ox, oy, oz, dx, dy, dz) {
  const ax = p.a[0], ay = p.a[1], az = p.a[2];
  const bax = p.b[0] - ax, bay = p.b[1] - ay, baz = p.b[2] - az;
  const ocx = ox - ax, ocy = oy - ay, ocz = oz - az, r = p.r;
  const baba = bax * bax + bay * bay + baz * baz;
  const bard = bax * dx + bay * dy + baz * dz;
  const baoc = bax * ocx + bay * ocy + baz * ocz;
  const k2 = baba - bard * bard;
  if (Math.abs(k2) < 1e-9) return false;
  const k1 = baba * (ocx * dx + ocy * dy + ocz * dz) - baoc * bard;
  const k0 = baba * (ocx * ocx + ocy * ocy + ocz * ocz) - baoc * baoc - r * r * baba;
  let h = k1 * k1 - k2 * k0; if (h < 0) return false;
  h = Math.sqrt(h);
  let t = (-k1 - h) / k2;
  const y = baoc + t * bard;
  if (y > 0 && y < baba) {
    const k = y / baba;
    HT = t; HNX = (ocx + t * dx - bax * k) / r; HNY = (ocy + t * dy - bay * k) / r; HNZ = (ocz + t * dz - baz * k) / r; HIN = false;
    return t > 0;
  }
  if (Math.abs(bard) < 1e-9) return false;
  t = ((y < 0 ? 0 : baba) - baoc) / bard;
  if (Math.abs(k1 + k2 * t) < h) {
    const s = (y < 0 ? -1 : 1) / Math.sqrt(baba);
    HT = t; HNX = bax * s; HNY = bay * s; HNZ = baz * s; HIN = false;
    return t > 0;
  }
  return false;
}
function hitBox(p, ox, oy, oz, dx, dy, dz) {
  const R = p.R, h = p.h;
  const qx = ox - p.c[0], qy = oy - p.c[1], qz = oz - p.c[2];
  let tN = -1e30, tF = 1e30, ax = 0, sg = 1;
  for (let i = 0; i < 3; i++) {
    const e = R[i];
    const lo = qx * e[0] + qy * e[1] + qz * e[2];
    const ld = dx * e[0] + dy * e[1] + dz * e[2];
    if (Math.abs(ld) < 1e-12) { if (lo < -h[i] || lo > h[i]) return false; continue; }
    let t1 = (-h[i] - lo) / ld, t2 = (h[i] - lo) / ld, s = -1;
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
    if (t1 > tN) { tN = t1; ax = i; sg = s; }
    if (t2 < tF) tF = t2;
    if (tN > tF) return false;
  }
  if (tN < 0) return false;
  const e = R[ax];
  HT = tN; HNX = e[0] * sg; HNY = e[1] * sg; HNZ = e[2] * sg; HIN = false;
  return true;
}
function hitEll(p, ox, oy, oz, dx, dy, dz) {
  const R = p.R, h = p.h;
  const qx = ox - p.c[0], qy = oy - p.c[1], qz = oz - p.c[2];
  const lo = [0, 0, 0], ld = [0, 0, 0];
  for (let i = 0; i < 3; i++) { const e = R[i]; lo[i] = (qx * e[0] + qy * e[1] + qz * e[2]) / h[i]; ld[i] = (dx * e[0] + dy * e[1] + dz * e[2]) / h[i]; }
  const A = ld[0] * ld[0] + ld[1] * ld[1] + ld[2] * ld[2];
  const B = lo[0] * ld[0] + lo[1] * ld[1] + lo[2] * ld[2];
  const C = lo[0] * lo[0] + lo[1] * lo[1] + lo[2] * lo[2] - 1;
  const H = B * B - A * C; if (H < 0) return false;
  const sh = Math.sqrt(H);
  let t = (-B - sh) / A, inner = false;
  if (p.clip) {
    if (!p.clip(ox + t * dx, oy + t * dy, oz + t * dz)) { t = (-B + sh) / A; inner = true; if (!p.clip(ox + t * dx, oy + t * dy, oz + t * dz)) return false; }
  }
  if (t < 0) return false;
  let nx = 0, ny = 0, nz = 0;
  for (let i = 0; i < 3; i++) { const v = (lo[i] + t * ld[i]) / h[i]; const e = R[i]; nx += e[0] * v; ny += e[1] * v; nz += e[2] * v; }
  const l = (inner ? -1 : 1) / (Math.hypot(nx, ny, nz) || 1);
  HT = t; HNX = nx * l; HNY = ny * l; HNZ = nz * l; HIN = inner;
  return true;
}
function hitCone(p, ox, oy, oz, dx, dy, dz) {
  const pa = p.a, pb = p.b, ra = p.ra, rb = p.rb;
  const bax = pb[0] - pa[0], bay = pb[1] - pa[1], baz = pb[2] - pa[2];
  const oax = ox - pa[0], oay = oy - pa[1], oaz = oz - pa[2];
  const obx = ox - pb[0], oby = oy - pb[1], obz = oz - pb[2];
  const rr = ra - rb;
  const m0 = bax * bax + bay * bay + baz * baz;
  const m1 = bax * oax + bay * oay + baz * oaz;
  const m2 = bax * dx + bay * dy + baz * dz;
  const m3 = dx * oax + dy * oay + dz * oaz;
  const m5 = oax * oax + oay * oay + oaz * oaz;
  const m6 = obx * dx + oby * dy + obz * dz;
  const m7 = obx * obx + oby * oby + obz * obz;
  const d2 = m0 - rr * rr;
  const k2 = d2 - m2 * m2;
  const k1 = d2 * m3 - m1 * m2 + m2 * rr * ra;
  const k0 = d2 * m5 - m1 * m1 + m1 * rr * ra * 2 - m0 * ra * ra;
  const h = k1 * k1 - k0 * k2;
  if (h < 0) return false;
  if (Math.abs(k2) > 1e-12) {
    const t = (-Math.sqrt(h) - k1) / k2;
    const y = m1 - ra * rr + t * m2;
    if (y > 0 && y < d2) {
      let nx = d2 * (oax + t * dx) - bax * y, ny = d2 * (oay + t * dy) - bay * y, nz = d2 * (oaz + t * dz) - baz * y;
      const l = 1 / (Math.hypot(nx, ny, nz) || 1);
      HT = t; HNX = nx * l; HNY = ny * l; HNZ = nz * l; HIN = false;
      return t > 0;
    }
  }
  const h1 = m3 * m3 - m5 + ra * ra, h2 = m6 * m6 - m7 + rb * rb;
  if (h1 < 0 && h2 < 0) return false;
  let best = 1e30, nx = 0, ny = 0, nz = 0;
  if (h1 > 0) { const t = -m3 - Math.sqrt(h1); if (t < best) { best = t; nx = (oax + t * dx) / ra; ny = (oay + t * dy) / ra; nz = (oaz + t * dz) / ra; } }
  if (h2 > 0) { const t = -m6 - Math.sqrt(h2); if (t < best) { best = t; nx = (obx + t * dx) / rb; ny = (oby + t * dy) / rb; nz = (obz + t * dz) / rb; } }
  if (best <= 0 || best > 1e29) return false;
  HT = best; HNX = nx; HNY = ny; HNZ = nz; HIN = false;
  return true;
}
function hitHull(p, ox, oy, oz, dx, dy, dz) {
  let tN = -1e30, tF = 1e30, k = -1;
  const P = p.planes;
  for (let i = 0; i < P.length; i++) {
    const q = P[i];
    const den = q[0] * dx + q[1] * dy + q[2] * dz;
    const num = q[3] - (q[0] * ox + q[1] * oy + q[2] * oz);
    if (Math.abs(den) < 1e-12) { if (num < 0) return false; continue; }
    const t = num / den;
    if (den < 0) { if (t > tN) { tN = t; k = i; } }
    else if (t < tF) tF = t;
    if (tN > tF) return false;
  }
  if (k < 0 || tN < 0) return false;
  const q = P[k];
  HT = tN; HNX = q[0]; HNY = q[1]; HNZ = q[2]; HIN = false;
  return true;
}
function hit(p, ox, oy, oz, dx, dy, dz) {
  switch (p.t) {
    case 0: return hitSphere(p.c[0], p.c[1], p.c[2], p.r, ox, oy, oz, dx, dy, dz, p.clip);
    case 1: return hitCapsule(p, ox, oy, oz, dx, dy, dz);
    case 2: return hitCylinder(p, ox, oy, oz, dx, dy, dz);
    case 3: return hitBox(p, ox, oy, oz, dx, dy, dz);
    case 4: return hitEll(p, ox, oy, oz, dx, dy, dz);
    case 5: return hitCone(p, ox, oy, oz, dx, dy, dz);
    case 6: return hitHull(p, ox, oy, oz, dx, dy, dz);
  }
  return false;
}

/* ---------------------------------------------------------------- raster buffer */
class RB {
  constructor(w, h) {
    this.w = w; this.h = h; const n = w * h;
    this.col = new Uint32Array(n); this.dep = new Float32Array(n);
    this.part = new Int32Array(n); this.mat = new Int16Array(n); this.obj = new Int32Array(n);
    this.clear();
  }
  clear(bg = 0) { this.col.fill(bg); this.dep.fill(-1e9); this.part.fill(-2); this.mat.fill(-1); this.obj.fill(-2); }
  copyFrom(o, x0 = 0, y0 = 0, x1 = this.w - 1, y1 = this.h - 1) {
    for (let y = y0; y <= y1; y++) {
      const a = y * this.w + x0, b = y * this.w + x1 + 1;
      this.col.set(o.col.subarray(a, b), a); this.dep.set(o.dep.subarray(a, b), a);
      this.part.set(o.part.subarray(a, b), a); this.mat.set(o.mat.subarray(a, b), a); this.obj.set(o.obj.subarray(a, b), a);
    }
  }
}

/* tone from a normal: 0 light, 1 base, 2 shade */
function toneOf(nx, ny, nz, bias = 0) {
  const l = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2] + bias;
  return l > 0.62 ? 0 : l > 0.1 ? 1 : 2;
}

let PART_SEQ = 1;
const newPart = () => PART_SEQ++;

/* rasterize one primitive into rb; optional rect clamp [x0,y0,x1,y1]; shadowFn(x,y,z) → bool */
function rasterPrim(rb, cam, p, rect, shadowFn) {
  if (p.br === undefined) bound(p);
  const [cx, cy] = projRaw(cam, p.bc[0], p.bc[1], p.bc[2]);
  const rr = p.br * cam.P + 1;
  let x0 = Math.floor(cx - rr), x1 = Math.ceil(cx + rr), y0 = Math.floor(cy - rr), y1 = Math.ceil(cy + rr);
  if (rect) { x0 = Math.max(x0, rect[0]); y0 = Math.max(y0, rect[1]); x1 = Math.min(x1, rect[2]); y1 = Math.min(y1, rect[3]); }
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(rb.w - 1, x1); y1 = Math.min(rb.h - 1, y1);
  if (x0 > x1 || y0 > y1) return null;
  const mat = MATS[p.m];
  const P = cam.P, w = rb.w;
  const bias = p.bias || 0;
  for (let py = y0; py <= y1; py++) {
    const Y = (py + 0.5 - cam.oy) / P;
    for (let px = x0; px <= x1; px++) {
      const X = (px + 0.5 - cam.ox) / P;
      const ox = X * CR[0] - Y * CU[0] + D0 * CB[0];
      const oy = X * CR[1] - Y * CU[1] + D0 * CB[1];
      const oz = -Y * CU[2] + D0 * CB[2];
      if (!hit(p, ox, oy, oz, RDX, RDY, RDZ)) continue;
      const d = D0 - HT;
      const i = py * w + px;
      if (d <= rb.dep[i]) continue;
      let tone;
      if (p.tone !== undefined) tone = p.tone;
      else if (mat.emit || mat.flat) tone = 1;
      else if (HIN) tone = 2;
      else {
        tone = toneOf(HNX, HNY, HNZ, bias);
        if (shadowFn && tone < 2) { const hx = ox + HT * RDX, hy = oy + HT * RDY, hz = oz + HT * RDZ; if (shadowFn(hx + HNX * 0.02, hy + HNY * 0.02, hz + HNZ * 0.02, p)) tone = Math.min(2, tone + 1); }
      }
      rb.col[i] = mat.T[tone]; rb.dep[i] = d; rb.part[i] = p.part; rb.mat[i] = p.m; rb.obj[i] = p.obj;
    }
  }
  return [x0, y0, x1, y1];
}

/* shadow ray: any hit along LIGHT from (x,y,z) */
function occluded(prims, x, y, z, self) {
  for (let k = 0; k < prims.length; k++) {
    const p = prims[k]; if (p === self || p.noShadow) continue;
    /* bounding sphere vs ray quick reject */
    const qx = x - p.bc[0], qy = y - p.bc[1], qz = z - p.bc[2];
    const b = qx * LIGHT[0] + qy * LIGHT[1] + qz * LIGHT[2];
    const c = qx * qx + qy * qy + qz * qz - p.br * p.br;
    if (c > 0 && b > 0) continue;
    if (b * b - c < 0) continue;
    if (hit(p, x, y, z, LIGHT[0], LIGHT[1], LIGHT[2]) && HT > 0.015) return true;
  }
  return false;
}

/* ---------------------------------------------------------------- outlines
   For each pixel q, look at its 4 neighbours p. If p is in front of q and
   belongs to another part, q becomes p's line:
   - another object → dark outline (or the material line for scenery)
   - same object, other material → the line color of the front material
   - same object, same material → only on a real depth jump (arm over torso) */
const NB = [1, -1, 0, 0];
const OBJ_LINE = new Map(); /* obj id → 'mat' | packed color */
function outlinePass(rb, x0, y0, x1, y1, src) {
  const w = rb.w, h = rb.h;
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(w - 1, x1); y1 = Math.min(h - 1, y1);
  const S = src || rb; /* read from src (a pre-outline copy), write into rb */
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * w + x;
      const pq = S.part[i], dq = S.dep[i], oq = S.obj[i], mq = S.mat[i];
      let best = -1, bd = -1e30;
      for (let k = 0; k < 4; k++) {
        const nx = x + NB[k], ny = y + NB[3 - k];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        const pp = S.part[j];
        if (pp < 0 || pp === pq) continue;
        const dp = S.dep[j];
        if (S.obj[j] < 0) continue;
        let need;
        if (pq < 0) need = true; /* q is ground or empty */
        else if (S.obj[j] !== oq) need = dp > dq + 0.03;
        else if (S.mat[j] !== mq) need = dp > dq + 0.004 || (Math.abs(dp - dq) <= 0.004 && pp > pq);
        else need = dp > dq + 0.16;
        if (need && dp > bd) { bd = dp; best = j; }
      }
      if (best >= 0) {
        const ob = S.obj[best];
        const sameObj = ob === oq;
        const mode = OBJ_LINE.get(ob);
        const ml = MATS[S.mat[best]];
        if (ml.emit) continue;
        rb.col[i] = (sameObj || mode === 'mat') ? ml.LINE : (mode !== undefined ? mode : OUTLINE);
      }
    }
  }
}

/* write the RGBA buffer into an ImageData-compatible Uint32 view */
function blitPlain(rb, out32, x0, y0, w, h, outW) {
  for (let y = 0; y < h; y++) {
    const s = (y + y0) * rb.w + x0;
    out32.set(rb.col.subarray(s, s + w), y * outW);
  }
}

/* distance to the nearest of many segments, answered from a 2-unit grid: only segments within `margin` of a cell are
   tested there, so far from every path the answer is 9 at once (exact for any threshold below the margin) */
function segIndex(segs, margin) {
  const G = new Map(), C = 2;
  for (const P of segs) {
    const x0 = Math.floor((Math.min(P[0][0], P[1][0]) - margin) / C), x1 = Math.floor((Math.max(P[0][0], P[1][0]) + margin) / C);
    const y0 = Math.floor((Math.min(P[0][1], P[1][1]) - margin) / C), y1 = Math.floor((Math.max(P[0][1], P[1][1]) + margin) / C);
    for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) { const k = (i + 5000) * 10000 + j + 5000; (G.get(k) || G.set(k, []).get(k)).push(P); }
  }
  return (x, y) => { const L = G.get((Math.floor(x / C) + 5000) * 10000 + Math.floor(y / C) + 5000); if (!L) return 9; let d = 9; for (const P of L) d = Math.min(d, distSeg2(x, y, P[0][0], P[0][1], P[1][0], P[1][1])); return d; };
}
