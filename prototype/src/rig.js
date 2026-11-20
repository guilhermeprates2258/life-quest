'use strict';
/* =====================================================================
   RIG — the hero (and the zombies) as a 3D puppet rendered as pixel art.
   v2: head with jaw and strand hair, big eyes; tapered limbs; hands with
   a thumb; detailed outfits T1–T5; weapons and gear built from cones
   and planar hulls (blades, axe heads).
   Same material colors under different ids ("line groups") force an
   internal line where two pieces meet, like hand-drawn clumps.
   ===================================================================== */
const RIG = { hip: 0.47, thigh: 0.212, shin: 0.2, ankle: 0.055, pelvisW: 0.078, shY: 0.285, shW: 0.152, ua: 0.185, fa: 0.168, headR: 0.19 };
const HERO_SCALE = 1.2;

/* ---------------------------------------------------------------- palettes */
const SKIN = ['#fcdca0', '#e6b993', '#c98f63', '#a06844', '#744a31', '#4e3023'];
const HAIRC = ['#2c2632', '#4b3123', '#7b4e2e', '#7d311a', '#d8b466', '#a8a6b0', '#3f5f8f', '#8f4a7a'];
const EYEC = ['#7a4a2e', '#3f8f5a', '#2e5887', '#7a5ad0', '#6d8292', '#c07a35'];
const SIGC = ['#560b28', '#3f8b85', '#c4553f', '#d6a33e', '#5a74c4', '#8a5bb0', '#4f9a5a'];
const HAIR_STYLES = [['messy', 'Bagunçado'], ['short', 'Curto'], ['long', 'Comprido'], ['tail', 'Rabo de cavalo'], ['buzz', 'Raspado']];

const ITEM_MATS = {};
function itemMats() {
  if (ITEM_MATS.ok) return ITEM_MATS;
  Object.assign(ITEM_MATS, {
    ok: true,
    jeans: M('jeans', '#3f5b87'), jeansB: M('jeansB', '#3f5b87'), jeansCuff: M('jeansCuff', '#5675a3'),
    cargo: M('cargo', '#6c6447'), cargoB: M('cargoB', '#5d5639'), sneaker: M('sneaker', '#e2dccf'), sneakStripe: M('sneakStripe', '#c4553f'), sole: M('sole', '#77716a'),
    boot: M('boot', '#5a3d2b'), bootB: M('bootB', '#4a3223'), lace: M('lace', '#2c2220'), glove: M('glove', '#3a2e28'), gloveB: M('gloveB', '#3a2e28'),
    belt: M('belt', '#4a3426'), buckle: M('buckle', '#d1b25a'),
    hoodie: M('hoodie', '#5f6b4f'), hoodieB: M('hoodieB', '#4d583f'), string: M('string', '#e4dfd2'),
    jacket: M('jacket', '#8d6439'), jacketB: M('jacketB', '#77532d'), jacketCol: M('jacketCol', '#6b4825'), stitch: M('stitch', '#c49a5b'),
    vest: M('vest', '#2f3c50'), vestB: M('vestB', '#263142'), zip: M('zip', '#b9c0c7'),
    cape: M('cape', '#8a7a52'), capeB: M('capeB', '#76683f'), clasp: M('clasp', '#e0bf55'),
    pipe: M('pipe', '#7b828b'), pipeB: M('pipeB', '#646b74'), rust: M('rust', '#93603d'),
    wood: M('wood', '#b07a45'), woodB: M('woodB', '#9a6738'), tape: M('tape', '#2e2a2f'), tapeA: M('tapeA', '#e2574c'), tapeB: M('tapeB', '#f2c14e'), tapeC: M('tapeC', '#4fb3a9'),
    steel: M('steel', '#c3cad1', { lt: 0.45 }), steelEdge: M('steelEdge', '#eef2f5', { lt: 0.5 }), handle: M('handle', '#3b3436'), rivet: M('rivet', '#c9b06a'),
    axeRed: M('axeRed', '#bf3a2c'), axeHandle: M('axeHandle', '#d9b24a'), rubber: M('rubber', '#2a2729'),
    dark: M('darksteel', '#4a4f59'), darkB: M('darksteelB', '#3a3e47'), amber: M('amberGlow', '#ffcc5c', { emit: true }),
    pack: M('pack', '#7b5a3a'), packB: M('packB', '#694b30'), packFlap: M('packFlap', '#5f4430'), roll: M('roll', '#4f6a48'), strap: M('strap', '#3a2d24'),
    lampBand: M('lampBand', '#2c2a30'), lampBody: M('lampBody', '#d4c34a'), lamp: M('lamp', '#f3efd8', { emit: true }),
    helmet: M('helmet', '#2e3d57'), helmetB: M('helmetB', '#25324a'), visor: M('visor', '#a7cbe0', { lt: 0.55 }),
    radio: M('radio', '#33363d'), radioB: M('radioB', '#2a2c32'), led: M('led', '#7dff7a', { emit: true }), ledRed: M('ledRed', '#ff5a4a', { emit: true }),
    crate: M('crate', '#a8784a'), crateDark: M('crateDark', '#7a5432'),
    zskin: M('zskin', '#8ea283'), zskinB: M('zskinB', '#8ea283'), zshirtA: M('zshirtA', '#7a6a5e'), zshirtB: M('zshirtB', '#56606e'),
    zshirtC: M('zshirtC', '#6e5a6a'), zpants: M('zpants', '#4a4a52'), zeye: M('zeye', '#e8f08a', { emit: true }),
    white: M('white', '#f4f1ea'), mouth: M('mouth', '#7a3d36'), print: M('print', '#efe9da'),
  });
  return ITEM_MATS;
}

/* ---------------------------------------------------------------- items (zombie scenario tiers) */
const ITEMS = {
  weapon: [
    { id: 'pipe', name: 'Cano de ferro', tier: 'T1', unlocked: true },
    { id: 'bat', name: 'Taco de beisebol', tier: 'T2', unlocked: true },
    { id: 'machete', name: 'Facão', tier: 'T3', unlocked: true },
    { id: 'axe', name: 'Machado de incêndio', tier: 'T4', lock: 'Etapa 4 · A Rodovia' },
    { id: 'gateaxe', name: 'O Machado do Portão', tier: 'T5', lock: 'Clímax · seu marco real' },
    { id: 'signedbat', name: 'O Taco Assinado', tier: 'Único', lock: 'Vencer as 8 hordas sem recuo' },
  ],
  body: [
    { id: 'tee', name: 'Camiseta e jeans', tier: 'T1', unlocked: true },
    { id: 'hoodie', name: 'Moletom', tier: 'T2', unlocked: true },
    { id: 'jacket', name: 'Jaqueta, luvas e botas', tier: 'T3', unlocked: true },
    { id: 'vest', name: 'Colete acolchoado', tier: 'T4', lock: 'Etapa 4 · A Rodovia' },
    { id: 'cape', name: 'Capa de lona', tier: 'T5', lock: 'Clímax · seu marco real' },
  ],
  head: [
    { id: null, name: 'Nada', tier: '', unlocked: true },
    { id: 'headlamp', name: 'Lanterna de cabeça', tier: 'T3', unlocked: true },
    { id: 'helmet', name: 'Capacete antimotim', tier: 'T5', lock: 'Clímax · seu marco real' },
  ],
  back: [
    { id: null, name: 'Nada', tier: '', unlocked: true },
    { id: 'backpack', name: 'Mochila', tier: 'T2', unlocked: true },
  ],
  acc: [
    { id: null, name: 'Nada', tier: '', unlocked: true },
    { id: 'beltradio', name: 'Rádio de cintura', tier: 'T4', lock: 'Etapa 4 · A Rodovia' },
    { id: 'opradio', name: 'Rádio do Operador', tier: 'Único', lock: 'Segredo · "Alguém do outro lado do rádio quer ouvir você toda semana."' },
  ],
};

/* ---------------------------------------------------------------- math in the puppet frame (x fwd, y left, z up) */
function rotY(v, a) { const c = Math.cos(a), s = Math.sin(a); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; }
function rotZ(v, a) { const c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; }
function rotX(v, a) { const c = Math.cos(a), s = Math.sin(a); return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]; }
function ik2(root, target, L1, L2, pole) {
  let d = vsub(target, root); let dist = vlen(d);
  const maxd = L1 + L2 - 1e-3;
  if (dist > maxd) { d = vmul(d, maxd / dist); dist = maxd; }
  if (dist < 1e-3) dist = 1e-3;
  const n = vmul(d, 1 / dist);
  const a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist);
  const hh = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  let pp = vsub(pole, vmul(n, vdot(pole, n)));
  if (vlen(pp) < 1e-5) pp = [0, 0, 1];
  pp = vnorm(pp);
  return [vadd(vadd(root, vmul(n, a)), vmul(pp, hh)), vadd(root, d)];
}
const perpTo = (v, axis, fallback) => { let p = vsub(v, vmul(axis, vdot(v, axis))); if (vlen(p) < 1e-3) p = vsub(fallback, vmul(axis, vdot(fallback, axis))); return vnorm(p); };

/* ---------------------------------------------------------------- build
   spec: look + loadout; pose: from POSES; at: {x,y,z,face}; o: {obj, scale} */
function buildFigure(spec, pose, at, o = {}) {
  const IM = itemMats();
  const S = (o.scale || 1) * (spec.scale || 1);
  const bulk = spec.bulk || 1;
  const prims = [], decals = [];
  const obj = o.obj ?? 1000;
  const cf = Math.cos(at.face), sf = Math.sin(at.face);
  const Gl = pose.global || {};
  const gp = Gl.pitch || 0, gz = Gl.z || 0;
  /* puppet local → world */
  const W = v => {
    let x = v[0] * S, y = v[1] * S, z = v[2] * S;
    if (gp) { const c = Math.cos(gp), s = Math.sin(gp); const x2 = x * c + z * s; z = -x * s + z * c; x = x2; }
    z += gz;
    return [at.x + x * cf - y * sf, at.y + x * sf + y * cf, (at.z || 0) + z];
  };
  const O0 = W([0, 0, 0]);
  const Wd = v => vnorm(vsub(W(v), O0));
  const part = () => newPart();
  let TAG = 'body';
  const add = (p, pid) => { p.obj = obj; p.part = pid; p.tag = TAG; prims.push(p); return p; };
  /* all helpers take puppet-local points and local radii */
  const cap = (a, b, r, m, pid, x) => add(P_cap(W(a), W(b), r * S, m, x), pid ?? part());
  const cone = (a, b, ra, rb, m, pid, x) => add(P_cone(W(a), W(b), ra * S, rb * S, m, x), pid ?? part());
  const sph = (c, r, m, pid, x) => add(P_sph(W(c), r * S, m, x), pid ?? part());
  const cyl = (a, b, r, m, pid, x) => add(P_cyl(W(a), W(b), r * S, m, x), pid ?? part());
  const ell = (c, h, ax, m, pid, x) => add(P_ell(W(c), h.map(v => v * S), ax.map(Wd), m, x), pid ?? part());
  /* hull box with local axes (puppet frame), half sizes and extra local planes [nx,ny,nz,d] (in half-size units of the box frame) */
  const hbox = (c, h, ax, m, extra, pid, x) => add(hullBox(W(c), ax.map(Wd), h.map(v => v * S), (extra || []).map(q => [q[0], q[1], q[2], q[3] * S]), m, x), pid ?? part());

  const skinBase = spec.zombie ? '#8ea283' : (SKIN[spec.skin] || SKIN[1]);
  const skinM = spec.zombie ? IM.zskin : M('skin' + spec.skin, skinBase);
  const skinM2 = spec.zombie ? IM.zskinB : M('skinB' + spec.skin, skinBase); /* same color, separate line group */
  const hairBase = HAIRC[spec.hairColor] || HAIRC[1];
  const hairM = M('hair' + spec.hairColor, hairBase, { lt: 0.22 });
  const hairM2 = M('hairB' + spec.hairColor, hairBase, { lt: 0.22 });
  const sigBase = spec.sig || SIGC[0];
  const sigM = M('sig' + sigBase, sigBase), sigDk = M('sigDk' + sigBase, mixHex(sigBase, '#1c1730', 0.28));
  const outfit = spec.zombie ? 'zombie' : (spec.body || 'tee');
  const layered = outfit === 'vest' || outfit === 'cape';
  const heavy = !spec.zombie && (outfit === 'jacket' || layered);
  const shirtM = spec.zombie ? [IM.zshirtA, IM.zshirtB, IM.zshirtC][spec.variant % 3] : (outfit === 'hoodie' || layered) ? IM.hoodie : sigM;
  const pantsM = spec.zombie ? IM.zpants : (outfit === 'tee' || outfit === 'hoodie') ? IM.jeans : IM.cargo;
  const pantsM2 = spec.zombie ? IM.zpants : (outfit === 'tee' || outfit === 'hoodie') ? IM.jeansB : IM.cargoB;
  const sleeveM = spec.zombie ? shirtM : outfit === 'tee' ? null : outfit === 'jacket' ? IM.jacket : IM.hoodie;
  const handM = heavy ? IM.glove : skinM, handM2 = heavy ? IM.gloveB : skinM2;

  /* ---- pelvis and upper-body frame */
  const pel = pose.pelvis || [0, 0, RIG.hip];
  const lean = pose.lean || 0, twist = pose.twist || 0, sway = pose.sway || 0;
  const UBd = v => rotX(rotY(rotZ(v, twist), lean), sway);
  const UB = v => vadd(pel, UBd(v));
  const AX = [UBd([1, 0, 0]), UBd([0, 1, 0]), UBd([0, 0, 1])];
  const FWD = AX[0];

  /* ---- legs: IK to the ankle targets, tapered thigh and calf */
  for (const side of [1, -1]) {
    const hip = vadd(pel, rotZ([0, side * RIG.pelvisW * bulk, -0.03], twist * 0.3));
    const tgt = side > 0 ? (pose.footL || [0.02, 0.09, RIG.ankle]) : (pose.footR || [0.02, -0.09, RIG.ankle]);
    const [knee, ankle] = ik2(hip, tgt, RIG.thigh, RIG.shin, vnorm([1, side * 0.12, 0.05]));
    const fp = side > 0 ? (pose.footPitchL || 0) : (pose.footPitchR || 0);
    const pT = part();
    cone(hip, knee, 0.085 * bulk, 0.064 * bulk, pantsM, pT);
    const pS = part();
    cone(knee, ankle, 0.064 * bulk, 0.05 * bulk, pantsM2, pS);
    /* cargo side pocket / jeans cuff */
    const kd = vnorm(vsub(knee, hip));
    if (!spec.zombie && (outfit === 'tee' || outfit === 'hoodie')) cone(vadd(ankle, vmul(vnorm(vsub(knee, ankle)), 0.05)), vadd(ankle, vmul(vnorm(vsub(knee, ankle)), 0.075)), 0.06, 0.059, IM.jeansCuff);
    if (heavy) {
      const zA = vmul(kd, -1), xA = perpTo([1, 0, 0], zA, [0, 1, 0]), yA = vcross(zA, xA);
      hbox(vadd(vlerp(hip, knee, 0.55), vmul(yA, side * 0.066)), [0.042, 0.018, 0.048], [xA, yA, zA], IM.cargoB, [[0, 0, 1, 0.04]]);
    }
    /* shoe or boot: rounded foot + sole */
    const fwd = rotY([1, 0, 0], fp), up = rotY([0, 0, 1], fp);
    const fc = vadd(ankle, vadd(vmul(fwd, 0.045), vmul(up, -0.024)));
    if (heavy || spec.zombie) {
      const bM = spec.zombie ? IM.zpants : IM.boot;
      cone(vadd(ankle, [0, 0, 0.12]), vadd(ankle, [0, 0, -0.01]), 0.066, 0.06, bM);
      if (!spec.zombie) { cyl(vadd(ankle, [0, 0, 0.112]), vadd(ankle, [0, 0, 0.13]), 0.07, IM.bootB, null, { noShadow: true }); }
      ell(fc, [0.1, 0.058, 0.048], [fwd, [0, 1, 0], up], bM);
      if (!spec.zombie) hbox(vadd(fc, vmul(up, -0.038)), [0.1, 0.056, 0.012], [fwd, [0, 1, 0], up], IM.sole, [[1, 0, 0.6, 0.11]]);
    } else {
      ell(fc, [0.098, 0.055, 0.044], [fwd, [0, 1, 0], up], IM.sneaker);
      cone(vadd(fc, vadd(vmul(fwd, -0.06), vmul(up, 0.0))), vadd(fc, vadd(vmul(fwd, 0.04), vmul(up, 0.018))), 0.012, 0.01, IM.sneakStripe, null, { noShadow: true });
      hbox(vadd(fc, vmul(up, -0.036)), [0.1, 0.057, 0.013], [fwd, [0, 1, 0], up], IM.sole, [[1, 0, 0.6, 0.11]]);
    }
  }
  /* hips + belt */
  ell(UB([0, 0, 0.0]), [0.108 * bulk, 0.138 * bulk, 0.09], AX, pantsM);
  if (!spec.zombie && outfit !== 'hoodie') {
    ell(UB([0, 0, 0.065]), [0.116 * bulk, 0.146 * bulk, 0.026], AX, IM.belt, null, { noShadow: true });
    hbox(UB([0.115 * bulk, 0, 0.065]), [0.012, 0.024, 0.02], AX, IM.buckle);
  }

  /* ---- torso */
  const torsoM = shirtM;
  const pTor = part();
  ell(UB([0, 0, 0.13]), [0.104 * bulk, 0.132 * bulk, 0.12], AX, torsoM, pTor);
  ell(UB([0.005, 0, 0.215]), [0.118 * bulk, 0.156 * bulk, 0.105], AX, torsoM, pTor);
  if (!spec.zombie && outfit === 'tee') {
    /* collar + chest print */
    ell(UB([0.0, 0, 0.3]), [0.07, 0.085, 0.022], AX, sigDk, null, { noShadow: true });
    hbox(UB([0.116 * bulk, 0.035, 0.215]), [0.006, 0.034, 0.03], AX, IM.print, [[0, 1, 1, 0.035], [0, -1, 1, 0.035]]);
  }
  if (outfit === 'hoodie') {
    /* kangaroo pocket, ribbed hem and strings */
    hbox(UB([0.104 * bulk, 0, 0.1]), [0.012, 0.085, 0.045], AX, IM.hoodieB, [[0, 1, 0.8, 0.09], [0, -1, 0.8, 0.09]]);
    ell(UB([0, 0, 0.02]), [0.112 * bulk, 0.142 * bulk, 0.03], AX, IM.hoodieB, null, { noShadow: true });
    for (const sg of [1, -1]) cap(UB([0.11, sg * 0.03, 0.28]), UB([0.122, sg * 0.032, 0.18]), 0.009, IM.string);
  }
  if (outfit === 'jacket') {
    /* open work jacket: front strip cut so the tee shows, collar, chest pockets, stitching */
    const fwW = Wd(FWD), sdW = Wd(AX[1]), cU = W(UB([0, 0, 0.17]));
    const clipJ = (x, y, z) => { const q = [x - cU[0], y - cU[1], z - cU[2]]; return !(vdot(q, fwW) > 0.045 * S && Math.abs(vdot(q, sdW)) < 0.04 * S); };
    const pJ = part();
    ell(UB([0, 0, 0.12]), [0.117 * bulk, 0.146 * bulk, 0.135], AX, IM.jacket, pJ, { clip: clipJ });
    ell(UB([0.004, 0, 0.215]), [0.13 * bulk, 0.17 * bulk, 0.112], AX, IM.jacket, pJ, { clip: clipJ });
    ell(UB([0, 0, 0.0]), [0.118 * bulk, 0.15 * bulk, 0.04], AX, IM.jacketB, null, { clip: clipJ, noShadow: true });
    for (const sg of [1, -1]) {
      cone(UB([-0.03, sg * 0.07, 0.31]), UB([0.075, sg * 0.05, 0.255]), 0.042, 0.022, IM.jacketCol);
      hbox(UB([0.122 * bulk, sg * 0.085, 0.215]), [0.01, 0.034, 0.03], AX, IM.jacketB, [[0, 0, -1, 0.026]]);
      hbox(UB([0.128 * bulk, sg * 0.085, 0.243]), [0.008, 0.037, 0.008], AX, IM.jacketCol);
    }
  }
  if (layered) {
    const pV = part();
    ell(UB([0, 0, 0.125]), [0.123 * bulk, 0.15 * bulk, 0.14], AX, IM.vest, pV);
    ell(UB([0.004, 0, 0.215]), [0.135 * bulk, 0.172 * bulk, 0.11], AX, IM.vest, pV);
    for (const hz of [0.06, 0.135, 0.21]) ell(UB([0, 0, hz]), [0.131 * bulk, 0.163 * bulk, 0.008], AX, IM.vestB, null, { noShadow: true });
    cyl(UB([0, 0, 0.285]), UB([0.0, 0, 0.33]), 0.085, IM.vest, null);
    hbox(UB([0.128 * bulk, 0, 0.16]), [0.006, 0.006, 0.15], AX, IM.zip);
    for (const sg of [1, -1]) hbox(UB([0.12 * bulk, sg * 0.085, 0.09]), [0.012, 0.038, 0.032], AX, IM.vestB);
  }
  if (outfit === 'hoodie' || layered) {
    /* hood resting behind the neck */
    ell(UB([-0.1, 0, 0.3]), [0.07, 0.13, 0.068], AX, outfit === 'cape' ? IM.cape : IM.hoodie, null);
  }
  if (outfit === 'cape') {
    const sw = pose.capeSway || 0;
    const fwW = Wd(FWD), upW = Wd(AX[2]);
    const top = W(UB([0, 0, 0.29]));
    const clipC = (x, y, z) => { const q = [x - top[0], y - top[1], z - top[2]]; return vdot(q, fwW) < -0.05 * S && vdot(q, upW) < 0.01 * S; };
    const back = vnorm(UBd([-0.14 - sw, 0, 1]));
    const bx = vnorm(vcross(AX[1], back));
    ell(UB([-0.04 - sw * 0.1, 0, 0.02]), [0.17, 0.205, 0.37], [bx, AX[1], back], IM.cape, null, { clip: clipC });
    /* two folds */
    for (const sg of [1, -1]) ell(UB([-0.05 - sw * 0.1, sg * 0.07, -0.02]), [0.17, 0.06, 0.33], [bx, AX[1], back], IM.capeB, null, { clip: clipC });
    ell(UB([-0.005, 0, 0.27]), [0.14, 0.19, 0.06], AX, IM.cape, null);
    sph(UB([0.13, 0.0, 0.27]), 0.022, IM.clasp);
  }
  if (spec.zombie) {
    /* torn hem: a darker ragged band */
    ell(UB([0, 0, 0.03]), [0.108 * bulk, 0.138 * bulk, 0.03], AX, IM.zpants, null, { noShadow: true });
  }

  /* ---- arms */
  const hands = {};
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
    hands[side] = { sh, elbow, hand };
    const ab = bulk * (spec.zombie && spec.variant === 1 ? 0.85 : 1);
    sph(sh, 0.066 * ab, sleeveM || shirtM);
    if (sleeveM) {
      cone(sh, elbow, 0.064 * ab, 0.055 * ab, sleeveM);
      cone(elbow, hand, 0.055 * ab, 0.046 * ab, sleeveM === IM.jacket ? IM.jacketB : sleeveM === IM.hoodie ? IM.hoodieB : sleeveM);
      /* cuff */
      const fd = vnorm(vsub(hand, elbow));
      cone(vadd(hand, vmul(fd, -0.045)), vadd(hand, vmul(fd, -0.012)), 0.05 * ab, 0.049 * ab, sleeveM === IM.jacket ? IM.jacketCol : sleeveM === IM.hoodie ? IM.hoodieB : sleeveM, null, { noShadow: true });
    } else {
      cone(sh, elbow, 0.052 * ab, 0.046 * ab, skinM);
      cone(sh, vlerp(sh, elbow, 0.52), 0.07 * ab, 0.062 * ab, shirtM);
      cone(elbow, hand, 0.046 * ab, 0.038 * ab, skinM2);
    }
  }
  /* weapon direction (needed for the right hand's thumb) */
  const elR = hands[-1].elbow, hR = hands[-1].hand;
  let wdir = pose.weaponDir ? vnorm(UBd(pose.weaponDir)) : vnorm(vadd(vnorm(vsub(hR, elR)), vadd(vmul(FWD, 0.7), [0, 0, 0.25])));
  const holding = !!(spec.weapon && !spec.zombie && !pose.noWeapon);
  /* hands: palm + knuckles + thumb */
  for (const side of [1, -1]) {
    const { elbow, hand } = hands[side];
    const ax = vnorm(vsub(hand, elbow));
    const th = side < 0 && holding ? perpTo(wdir, ax, FWD) : perpTo(vadd(FWD, vmul(AX[1], side * 0.25)), ax, AX[2]);
    const pn = vnorm(vcross(ax, th));
    const H = hand;
    const P = (a, t, n) => vadd(H, vadd(vadd(vmul(ax, a), vmul(th, t)), vmul(pn, n * side)));
    const ph = part();
    ell(P(0.042, 0, 0), [0.05, 0.044, 0.032], [ax, th, pn], handM, ph);
    if (spec.zombie) { cap(P(0.08, 0.025, -0.01), P(0.105, 0.03, -0.02), 0.018, handM2); cap(P(0.08, -0.02, -0.01), P(0.105, -0.025, -0.02), 0.018, handM2); }
    else cap(P(0.075, 0.03, -0.012), P(0.075, -0.03, -0.012), 0.025, handM2);
    cone(P(0.028, 0.03, 0.018), P(0.062, 0.062, 0.022), 0.019, 0.016, handM2);
    hands[side].grip = P(0.06, 0, 0);
    if (heavy) cone(P(-0.005, 0, 0), P(0.012, 0, 0), 0.05, 0.049, IM.gloveB, null, { noShadow: true });
  }

  /* ---- head */
  const neckTop = UB([0.012, 0, 0.32]);
  const Hp = pose.head || {};
  const nod = (Hp.nod || 0) - (spec.zombie ? -0.05 : 0.14);
  const hfL = rotZ(rotY([1, 0, 0], nod), Hp.turn || 0);
  const huL = rotZ(rotY([0, 0, 1], nod), Hp.turn || 0);
  const hfu = UBd(hfL), huu = UBd(huL);
  cone(UB([0, 0, 0.26]), neckTop, 0.05, 0.045, skinM);
  const hcLocal = vadd(neckTop, vadd(vmul(huu, 0.165 * (spec.zombie ? 1 : 1.12)), vmul(hfu, 0.012)));
  const hc = W(hcLocal), hf = Wd(hfu), hu = Wd(huu);
  const hs = vcross(hu, hf);
  const R = RIG.headR * S * (spec.headScale || (spec.zombie ? 1.02 : 1.14));
  const HP = (f, s, u) => vadd(hc, vadd(vadd(vmul(hf, f * R), vmul(hs, s * R)), vmul(hu, u * R)));
  const pHead = part();
  /* cranium + jaw: the jaw is narrower and sits forward-low, giving a chin */
  add(P_ell(hc, [R * 0.88, R * 0.88, R * 0.96], [hf, hs, hu], skinM), pHead);
  add(P_ell(HP(0.2, 0, -0.42), [R * 0.66, R * 0.62, R * 0.6], [hf, hs, hu], skinM), pHead);
  for (const sg of [1, -1]) add(P_ell(HP(-0.08, sg * 0.9, -0.08), [R * 0.12, R * 0.08, R * 0.2], [hf, hs, hu], skinM2), part());
  /* hair */
  const style = spec.zombie ? (spec.variant === 2 ? 'none' : 'zombie') : (spec.hair || 'messy');
  const helmet = spec.head === 'helmet' && !spec.zombie;
  if (style !== 'none') {
    const rel = (x, y, z) => { const q = [x - hc[0], y - hc[1], z - hc[2]]; return [vdot(q, hf) / R, vdot(q, hs) / R, vdot(q, hu) / R]; };
    const lowCut = style === 'long' ? -1.2 : style === 'tail' ? -0.6 : -0.55;
    const shellR = style === 'buzz' ? 1.03 : 1.1;
    const clipHair = (x, y, z) => {
      const [f, s, u] = rel(x, y, z);
      if (u < lowCut) return false;
      if (f > -0.12 && u < 0.3 && Math.abs(s) < 0.8) return false;
      if (f > 0.15 && u < 0.05) return false;
      if (style === 'buzz' && u < 0.0 && f > -0.5) return false;
      return true;
    };
    add(P_ell(HP(-0.08, 0, 0.1), [R * shellR, R * (shellR + 0.02), R * (shellR - 0.03)], [hf, hs, hu], hairM, { clip: clipHair }), part());
    const strand = (a, b, ra, rb, alt) => add(P_cone(HP(...a), HP(...b), ra * R, rb * R, alt ? hairM2 : hairM), part());
    if (style !== 'buzz' && !helmet) {
      /* fringe: pointed locks of uneven length */
      const fr = style === 'short' ? [[0.55, 0.42], [0.18, 0.36], [-0.2, 0.44], [-0.55, 0.4]] : [[0.62, 0.3], [0.3, 0.18], [-0.02, 0.28], [-0.34, 0.16], [-0.62, 0.32]];
      fr.forEach(([s, u], k) => strand([0.5, s * 0.8, 0.86], [1.02, s, u], 0.26, 0.04, k % 2));
      /* side locks framing the face */
      for (const sg of [1, -1]) {
        strand([0.25, sg * 0.86, 0.55], [0.5, sg * 0.92, style === 'short' ? -0.05 : -0.42], 0.22, 0.04, sg > 0);
        if (style !== 'short') strand([0.0, sg * 0.98, 0.45], [0.1, sg * 1.02, -0.5], 0.22, 0.05, sg < 0);
      }
    }
    if (helmet) { /* nothing pokes through the helmet */ }
    else if (style === 'messy' || style === 'zombie') {
      /* crown tufts */
      const sp = style === 'zombie' ? [[-0.3, 0.3, 1.18], [-0.6, -0.4, 1.05], [0.1, -0.5, 1.12]] : [[0.25, 0.3, 1.2], [-0.3, -0.25, 1.22], [-0.8, 0.4, 1.0], [-0.95, -0.45, 0.78], [-1.13, 0.05, 0.4], [0.15, -0.6, 1.1], [-0.45, 0.8, 0.9]];
      sp.forEach(([f, s, u], k) => strand([f * 0.4, s * 0.4, 0.6], [f, s, u], 0.4, 0.09, k % 2));
    } else if (style === 'short' && !helmet) {
      strand([0, 0, 0.6], [-0.3, 0.2, 1.22], 0.32, 0.06, 0); strand([0, 0, 0.6], [-0.6, -0.3, 1.1], 0.32, 0.06, 1);
    } else if (style === 'long') {
      for (const s of [-0.7, -0.25, 0.25, 0.7]) strand([-0.7, s * 0.8, 0.4], [-0.95, s, -1.6], 0.3, 0.08, s > 0);
      strand([0, 0, 0.7], [-0.4, 0.1, 1.2], 0.32, 0.06, 0);
    } else if (style === 'tail') {
      add(P_sph(HP(-0.95, 0, 0.35), R * 0.2, hairM2), part());
      add(P_cone(HP(-1.0, 0, 0.35), HP(-1.25, 0, -1.2), R * 0.24, R * 0.06, hairM), part());
      strand([0, 0, 0.7], [-0.4, 0.1, 1.2], 0.32, 0.06, 1);
    }
  }
  /* head gear */
  TAG = 'head';
  if (spec.head === 'headlamp' && !spec.zombie) {
    add(P_ell(HP(-0.06, 0, 0.6), [R * 1.08, R * 1.1, R * 0.08], [hf, hs, hu], IM.lampBand, { noShadow: true }), part());
    const lp = HP(0.98, 0, 0.66);
    add(hullBox(lp, [hf, hs, hu], [R * 0.13, R * 0.22, R * 0.14], [[1, 0, 1, R * 0.2], [1, 0, -1, R * 0.2]], IM.lampBody), part());
    add(P_cyl(HP(1.08, 0, 0.66), HP(1.14, 0, 0.66), R * 0.095, IM.lamp), part());
    decals.push({ kind: 'lampGlow', p: HP(1.25, 0, 0.66), dir: hf });
  }
  if (helmet) {
    const rel = (x, y, z) => { const q = [x - hc[0], y - hc[1], z - hc[2]]; return [vdot(q, hf) / R, vdot(q, hs) / R, vdot(q, hu) / R]; };
    const cutH = (x, y, z) => { const [f, s, u] = rel(x, y, z); return u > 0.3 || (f < -0.25 && u > -0.5); };
    add(P_ell(HP(-0.04, 0, 0.14), [R * 1.12, R * 1.12, R * 1.08], [hf, hs, hu], IM.helmet, { clip: cutH }), part());
    add(P_cone(HP(0.7, 0, 0.95), HP(-0.85, 0, 0.92), R * 0.1, R * 0.1, IM.helmetB), part());
    for (const sg of [1, -1]) add(P_cyl(HP(0, sg * 1.05, 0.1), HP(0, sg * 1.2, 0.1), R * 0.2, IM.helmetB), part());
    const cutV = (x, y, z) => { const [f, s, u] = rel(x, y, z); return f > 0.2 && u > 0.18 && u < 0.62; };
    add(P_ell(HP(0.02, 0, 0.15), [R * 1.2, R * 1.16, R * 1.12], [hf, hs, hu], IM.visor, { clip: cutV }), part());
  }

  TAG = 'body';
  /* ---- eyes / mouth: painted after the outline pass */
  decals.push({ kind: 'face', hc, hf, hu, hs, R, part: pHead, eye: spec.zombie ? null : M('eye' + (spec.eyes || 0), EYEC[spec.eyes || 0]), zombie: !!spec.zombie, closed: !!pose.eyesClosed, mouth: pose.mouth || 0, skin: skinBase });

  /* ---- back: backpack with pocket, flap, bedroll and straps */
  TAG = 'back';
  if (spec.back === 'backpack' && !spec.zombie) {
    const bev = [[1, 1, 0, 0.11], [1, -1, 0, 0.11], [-1, 1, 0, 0.11], [-1, -1, 0, 0.11]];
    hbox(UB([-0.175, 0, 0.17]), [0.062, 0.112, 0.125], AX, IM.pack, bev);
    hbox(UB([-0.243, 0, 0.11]), [0.02, 0.085, 0.06], AX, IM.packB, [[-1, 1, 0, 0.07], [-1, -1, 0, 0.07]]);
    hbox(UB([-0.2, 0, 0.27]), [0.07, 0.11, 0.022], AX, IM.packFlap, [[-1, 0, -0.6, 0.06]]);
    hbox(UB([-0.268, 0, 0.215]), [0.006, 0.015, 0.026], AX, IM.buckle);
    cyl(UB([-0.18, 0.15, 0.34]), UB([-0.18, -0.15, 0.34]), 0.05, IM.roll);
    for (const sg of [1, -1]) cyl(UB([-0.18, sg * 0.085, 0.34]), UB([-0.18, sg * 0.1, 0.34]), 0.053, IM.strap, null, { noShadow: true });
    for (const sg of [1, -1]) {
      cap(UB([-0.09, sg * 0.095, 0.29]), UB([0.11, sg * 0.09, 0.25]), 0.02, IM.strap);
      cap(UB([0.11, sg * 0.09, 0.25]), UB([0.11, sg * 0.1, 0.07]), 0.018, IM.strap);
    }
    cap(UB([0.125, 0.09, 0.19]), UB([0.125, -0.09, 0.19]), 0.012, IM.strap);
  }
  /* ---- accessory */
  TAG = 'acc';
  if (spec.acc === 'beltradio' && !spec.zombie) {
    hbox(UB([0.03, -0.155, 0.02]), [0.032, 0.026, 0.055], AX, IM.radio, [[1, 0, 1, 0.07], [-1, 0, 1, 0.07]]);
    cone(UB([0.0, -0.165, 0.07]), UB([-0.02, -0.17, 0.2]), 0.013, 0.006, IM.radioB);
    decals.push({ kind: 'led', p: W(UB([0.063, -0.15, 0.05])), m: IM.ledRed });
  }
  if (spec.acc === 'opradio' && !spec.zombie) {
    hbox(UB([0.118, 0.085, 0.2]), [0.022, 0.04, 0.052], AX, IM.radio, [[1, 1, 0, 0.05], [1, -1, 0, 0.05]]);
    cone(UB([0.1, 0.11, 0.25]), UB([0.09, 0.12, 0.36]), 0.012, 0.006, IM.radioB);
    for (let k = 0; k < 4; k++) sph(UB([0.12, 0.05 - k * 0.025, 0.25 + k * 0.012]), 0.009, IM.radioB);
    decals.push({ kind: 'led', p: W(UB([0.142, 0.07, 0.22])), m: IM.led });
  }

  /* ---- weapon in the right hand */
  TAG = 'weapon';
  let weaponTip = null;
  if (holding) {
    const res = weaponPrims(spec.weapon, W(hands[-1].grip), Wd(wdir), Wd(perpTo(FWD, wdir, AX[2])), S);
    for (const q of res.prims) add(q, part());
    weaponTip = res.tip;
  }
  TAG = 'body';
  /* carried crate */
  if (pose.carry) {
    const c = vlerp(hands[1].hand, hands[-1].hand, 0.5);
    hbox(vadd(c, UBd([0.02, 0, 0.02])), [0.12, 0.14, 0.1], AX, IM.crate, null);
    hbox(vadd(c, UBd([0.02, 0, 0.02])), [0.125, 0.145, 0.022], AX, IM.crateDark, null);
  }
  return { prims, decals, weaponTip, hand: W(hR), head: hc, feet: O0 };
}

/* ---------------------------------------------------------------- weapons, in world space
   g: grip point, w: along the weapon, e: the edge / striking side, S: scale */
function weaponPrims(kind, g, w, e, S) {
  const IM = itemMats();
  const out = [];
  const tn = vnorm(vcross(w, e));
  const BX = [w, e, tn];
  const at_ = d => vadd(g, vmul(w, d * S));
  const off = (p, v, d) => vadd(p, vmul(v, d * S));
  const cyl = (a, b, r, m, x) => out.push(P_cyl(a, b, r * S, m, x));
  const cone = (a, b, ra, rb, m, x) => out.push(P_cone(a, b, ra * S, rb * S, m, x));
  const sph = (c, r, m) => out.push(P_sph(c, r * S, m));
  const hb = (c, h, ex, m) => out.push(hullBox(c, BX, h.map(v => v * S), (ex || []).map(q => [q[0], q[1], q[2], q[3] * S]), m));
  let tip = at_(0.6);
  switch (kind) {
    case 'pipe':
      cyl(at_(-0.09), at_(0.6), 0.025, IM.pipe);
      cyl(at_(-0.06), at_(0.09), 0.029, IM.tape, { noShadow: true });
      cyl(at_(0.52), at_(0.6), 0.034, IM.pipeB);
      cyl(at_(0.3), at_(0.34), 0.0262, IM.rust, { noShadow: true });
      cyl(at_(0.6), at_(0.615), 0.022, IM.pipeB);
      break;
    case 'bat': case 'signedbat':
      cyl(at_(-0.115), at_(-0.09), 0.034, IM.woodB);
      cone(at_(-0.09), at_(0.2), 0.02, 0.025, IM.wood);
      cyl(at_(-0.07), at_(0.1), 0.0235, IM.tape, { noShadow: true });
      cone(at_(0.2), at_(0.62), 0.025, 0.048, IM.wood);
      if (kind === 'signedbat') {
        [[0.3, IM.tapeA], [0.39, IM.tapeB], [0.48, IM.tapeC]].forEach(([d, m]) => cyl(at_(d - 0.02), at_(d + 0.02), 0.043, m, { noShadow: true }));
        cone(at_(0.22), off(at_(0.12), e, -0.13), 0.013, 0.004, IM.tapeA);
        cone(at_(0.22), off(at_(0.16), e, -0.1), 0.011, 0.004, IM.tapeC);
      }
      tip = at_(0.64); break;
    case 'machete': {
      cone(at_(-0.09), at_(0.08), 0.022, 0.026, IM.handle);
      cyl(at_(-0.1), at_(-0.085), 0.027, IM.dark);
      for (const d of [-0.04, 0.03]) sph(off(at_(d), tn, 0.021), 0.008, IM.rivet);
      hb(at_(0.095), [0.012, 0.048, 0.02], null, IM.dark);
      /* blade widening toward a clipped tip, with a bright bevel along the edge */
      const bc = at_(0.36);
      hb(bc, [0.26, 0.08, 0.009], [[0, -1, 0, 0.032], [-0.14, 1, 0, 0.066], [1, -0.85, 0, 0.215]], IM.steel);
      hb(bc, [0.26, 0.08, 0.0099], [[0.14, -1, 0, -0.04], [-0.14, 1, 0, 0.066], [1, -0.85, 0, 0.215]], IM.steelEdge);
      tip = at_(0.6); break;
    }
    case 'axe': case 'gateaxe': {
      const big = kind === 'gateaxe';
      const len = big ? 0.76 : 0.68;
      cone(at_(-0.1), at_(len), 0.024, 0.021, big ? IM.dark : IM.axeHandle);
      cone(at_(-0.1), at_(0.12), 0.029, 0.027, big ? IM.strap : IM.rubber);
      if (big) { for (const d of [0.25, 0.35, 0.45]) cyl(at_(d - 0.012), at_(d + 0.012), 0.026, IM.strap, { noShadow: true }); cone(at_(-0.1), at_(-0.17), 0.03, 0.006, IM.darkB); }
      const hp = at_(len - 0.07);
      const ed = big ? 0.22 : 0.18;
      /* wedge blade flaring toward the edge, steel edge strip, pick on the back, socket */
      hb(off(hp, e, ed / 2 - 0.01), [big ? 0.12 : 0.1, ed / 2, 0.03], [[1, -0.35, 0, big ? 0.09 : 0.075], [-1, -0.35, 0, big ? 0.09 : 0.075], [0, 0.18, 1, 0.025], [0, 0.18, -1, 0.025]], big ? IM.dark : IM.axeRed);
      hb(off(hp, e, ed - 0.02), [big ? 0.13 : 0.11, 0.016, 0.013], [[1, -0.3, 0, 0.1], [-1, -0.3, 0, 0.1]], big ? IM.amber : IM.steelEdge);
      hb(off(hp, e, -0.07), [0.04, 0.07, 0.025], [[1, -0.5, 0, 0.012], [-1, -0.5, 0, 0.012], [0, -0.4, 1, 0.012], [0, -0.4, -1, 0.012]], big ? IM.darkB : IM.axeRed);
      hb(hp, [0.045, 0.03, 0.034], null, big ? IM.darkB : IM.dark);
      if (big) for (const d of [-0.045, 0.045]) hb(off(off(hp, e, 0.09), w, d), [0.014, 0.03, 0.031], null, IM.amber);
      tip = off(hp, e, ed); break;
    }
    case 'hammer': {
      cone(at_(-0.06), at_(0.3), 0.022, 0.02, IM.wood);
      const h = at_(0.31);
      hb(h, [0.032, 0.03, 0.03], null, IM.dark);
      hb(off(h, e, 0.055), [0.028, 0.032, 0.028], null, IM.dark);
      cone(off(h, e, -0.03), off(at_(0.27), e, -0.09), 0.016, 0.006, IM.darkB);
      tip = off(h, e, 0.08); break;
    }
  }
  return { prims: out, tip };
}

/* ---------------------------------------------------------------- poses */
const POSES = {
  idle(t) {
    const b = Math.sin(t * 2.2) * 0.007;
    return { pelvis: [0, 0, RIG.hip - 0.012 + b], footL: [0.03, 0.095, RIG.ankle], footR: [-0.04, -0.095, RIG.ankle], footPitchL: 0, lean: 0.03, armL: { a: 0.08, ab: 0.16, e: 0.3 }, armR: { a: 0.2, ab: 0.18, e: 0.6 }, head: { nod: 0.03 + Math.sin(t * 0.7) * 0.03, turn: Math.sin(t * 0.35) * 0.18 } };
  },
  walk(t, speed = 1) { return gait(t, speed, 0.26, 0.065, 0.03, 0.42, 0.06); },
  run(t, speed = 2.3) { return gait(t, speed, 0.44, 0.13, 0.05, 0.95, 0.28); },
  zwalk(t, speed = 0.4) {
    const g = gait(t, speed, 0.19, 0.03, 0.02, 0.1, 0.3, true);
    const s = Math.sin(t * 3);
    g.handL = [0.37, 0.11, 0.86 + s * 0.04]; g.handR = [0.39, -0.12, 0.83 - s * 0.04];
    g.elbowL = [0, 0.6, -0.8]; g.elbowR = [0, -0.6, -0.8];
    g.head = { nod: 0.3 + s * 0.05, turn: 0.15 }; g.sway = 0.08 * Math.sin(t * 1.4);
    return g;
  },
  pound(t) {
    const s = Math.max(0, Math.sin(t * 7)), s2 = Math.max(0, Math.sin(t * 7 + Math.PI));
    return { pelvis: [-0.04, 0, RIG.hip - 0.03], footL: [0.09, 0.1, RIG.ankle], footR: [-0.1, -0.1, RIG.ankle], lean: 0.25, handL: [(0.37 + s * 0.1) * 0.92, 0.12, (1.0 - s * 0.22) * 0.88], handR: [(0.37 + s2 * 0.1) * 0.92, -0.12, (1.0 - s2 * 0.22) * 0.88], elbowL: [0, 0.6, -0.8], elbowR: [0, -0.6, -0.8], head: { nod: 0.28 } };
  },
  search(t) {
    const s = Math.sin(t * 4);
    return { pelvis: [-0.07, 0, RIG.hip - 0.17], footL: [0.1, 0.12, RIG.ankle], footR: [-0.05, -0.12, RIG.ankle], lean: 0.75, handL: [(0.37 + s * 0.05) * 0.92, 0.11, (0.3) * 0.88], handR: [(0.35 - s * 0.05) * 0.92, -0.13, (0.28 + s * 0.035) * 0.88], elbowL: [0, 1, -0.4], elbowR: [0, -1, -0.4], head: { nod: 0.45 }, noWeapon: true };
  },
  carry(t, speed = 1) {
    const g = gait(t, speed, 0.24, 0.055, 0.03, 0, 0.0);
    g.handL = [0.24, 0.135, 0.8]; g.handR = [0.24, -0.135, 0.8]; g.elbowL = [-0.2, 1, -0.5]; g.elbowR = [-0.2, -1, -0.5];
    g.carry = true; g.noWeapon = true; g.lean = -0.04;
    return g;
  },
  carryIdle() { const g = POSES.carry(0, 0); g.footL = [0.03, 0.095, RIG.ankle]; g.footR = [-0.03, -0.095, RIG.ankle]; return g; },
  hammer(t) {
    const ph = (t * 1.6) % 1;
    const up = ph < 0.6 ? smooth(ph / 0.6) : 1 - smooth((ph - 0.6) / 0.4);
    return { pelvis: [-0.02, 0, RIG.hip - 0.05], footL: [0.1, 0.12, RIG.ankle], footR: [-0.09, -0.11, RIG.ankle], lean: 0.32, twist: -0.15, handL: [(0.37) * 0.92, 0.05, (0.54) * 0.88], handR: [(0.28 + up * 0.02) * 0.92, -0.1, (0.54 + up * 0.33) * 0.88], elbowR: [-0.5, -0.8, 0.1], weaponDir: [0.2 + up * 0.5, 0.1, -1 + up * 1.6], head: { nod: 0.3 } };
  },
  sit(t) {
    const b = Math.sin(t * 2) * 0.005;
    return { pelvis: [-0.04, 0, 0.3 + b], footL: [0.28, 0.1, RIG.ankle], footR: [0.25, -0.1, RIG.ankle], lean: 0.18, handL: [(0.26) * 0.92, 0.11, (0.46) * 0.88], handR: [(0.26) * 0.92, -0.11, (0.46) * 0.88], elbowL: [0, 1, -0.3], elbowR: [0, -1, -0.3], head: { nod: 0.1 + Math.sin(t * 0.5) * 0.05 }, noWeapon: true };
  },
  stretch(t) {
    const s = smooth(0.5 + 0.5 * Math.sin(t * 1.5));
    return { pelvis: [0, 0, RIG.hip], footL: [0.02, 0.11, RIG.ankle], footR: [0.02, -0.11, RIG.ankle], lean: -0.1 * s, handL: [(0.05) * 0.92, 0.18, (1.2 + 0.08 * s) * 0.88], handR: [(0.05) * 0.92, -0.18, (1.2 + 0.08 * s) * 0.88], elbowL: [0, 1, 0.3], elbowR: [0, -1, 0.3], head: { nod: -0.25 * s }, eyesClosed: s > 0.6, noWeapon: true };
  },
  cheer(t) {
    const s = Math.abs(Math.sin(t * 6));
    return { pelvis: [0, 0, RIG.hip + s * 0.045], footL: [0.02, 0.11, RIG.ankle + s * 0.045], footR: [0.02, -0.11, RIG.ankle + s * 0.045], lean: -0.05, handL: [(0.05) * 0.92, 0.22, (0.98) * 0.88], armR: { a: -2.7, ab: 0.2, e: 0.2 }, elbowL: [0, 1, -0.3], weaponDir: [0.1, 0, 1], head: { nod: -0.2 }, mouth: 1 };
  },
  hurt() { return { pelvis: [-0.05, 0, RIG.hip - 0.04], footL: [0.1, 0.11, RIG.ankle], footR: [-0.1, -0.11, RIG.ankle], lean: -0.22, armL: { a: 0.5, ab: 0.3, e: 0.6 }, armR: { a: 0.4, ab: 0.3, e: 0.6 }, head: { nod: -0.15 }, eyesClosed: true }; },
  /* overhead swing; s in [0,1] */
  attack(s) {
    const wind = s < 0.38 ? smooth(s / 0.38) : 0;
    const strike = s >= 0.38 && s < 0.56 ? (s - 0.38) / 0.18 : s >= 0.56 ? 1 : 0;
    const rec = s >= 0.56 ? smooth((s - 0.56) / 0.44) : 0;
    const a = s < 0.38 ? lerp(0.2, -2.55, wind) : s < 0.56 ? lerp(-2.55, 1.15, smooth(strike)) : lerp(1.15, 0.25, rec);
    const lean = s < 0.38 ? -0.12 * wind : s < 0.56 ? lerp(-0.12, 0.38, strike) : lerp(0.38, 0.05, rec);
    const twist = s < 0.38 ? 0.35 * wind : s < 0.56 ? lerp(0.35, -0.3, strike) : lerp(-0.3, 0, rec);
    return {
      pelvis: [0, 0, RIG.hip - 0.05 - 0.035 * strike * (1 - rec)], footL: [0.16, 0.11, RIG.ankle], footR: [-0.14, -0.12, RIG.ankle], lean, twist,
      armR: { a, ab: 0.22, e: 0.15 }, armL: { a: a * 0.6 - 0.2, ab: 0.25, e: 0.5 },
      weaponDir: [Math.sin(a) * 0.95 + 0.15, 0.05, -Math.cos(a) * 0.95 + 0.25], head: { nod: 0.06 + strike * 0.1 }, mouth: strike > 0 && rec < 0.5 ? 1 : 0,
    };
  },
  spin(s) {
    return { pelvis: [0, 0, RIG.hip - 0.07], footL: [0.13, 0.14, RIG.ankle], footR: [-0.13, -0.14, RIG.ankle], lean: 0.18, armR: { a: 1.45, ab: 1.2, e: 0.05 }, armL: { a: 1.3, ab: 0.9, e: 0.3 }, weaponDir: [0.2, -1, 0.05], head: { nod: 0.1 }, mouth: 1, spinFace: s * TAU };
  },
  lie(t) { const b = Math.sin(t * 1.2) * 0.004; return { pelvis: [0, 0, RIG.hip], footL: [0, 0.09, RIG.ankle], footR: [0, -0.09, RIG.ankle], armL: { a: 0.1, ab: 0.25, e: 0.3 }, armR: { a: 0.05, ab: 0.2, e: 0.2 }, global: { pitch: -Math.PI / 2 + b, z: 0.11 }, eyesClosed: true, noWeapon: true }; },
  zfall(s) { const p = POSES.zwalk(0, 0); p.global = { pitch: s * s * Math.PI / 2 * 0.95, z: 0.09 * s }; p.head = { nod: -0.2 }; return p; },
};
/* walk / run cycle with feet planted by IK */
function gait(t, speed, stride, lift, bob, armAmp, lean, drag) {
  const T = speed > 0 ? 2 * stride / speed : 1;
  const ph = speed > 0 ? (t / T) % 1 : 0;
  const foot = (p, side) => {
    let x, z;
    if (p < 0.5) { x = lerp(stride / 2, -stride / 2, p / 0.5); z = 0; }
    else { const q = (p - 0.5) / 0.5; x = lerp(-stride / 2, stride / 2, smooth(q)); z = Math.sin(q * Math.PI) * lift * (drag && side < 0 ? 0.35 : 1); }
    return [x, side * 0.088, RIG.ankle + z];
  };
  const pl = ph, pr = (ph + 0.5) % 1;
  const sw = Math.sin(ph * TAU);
  return {
    pelvis: [0, 0, RIG.hip - bob * (0.5 + 0.5 * Math.cos(ph * TAU * 2))],
    footL: foot(pl, 1), footR: foot(pr, -1), footPitchL: pl > 0.5 ? -0.3 * Math.sin((pl - 0.5) * TAU) : 0, footPitchR: pr > 0.5 ? -0.3 * Math.sin((pr - 0.5) * TAU) : 0,
    lean, twist: sw * 0.12,
    armL: { a: -sw * armAmp, ab: 0.14, e: 0.3 + armAmp * 0.9 }, armR: { a: sw * armAmp, ab: 0.16, e: 0.35 + armAmp * 0.9 },
    head: { nod: 0.03 + lean * 0.3 },
  };
}

/* ---------------------------------------------------------------- draw */
function drawFigure(rb, cam, fig, rect) {
  let bb = null;
  for (const p of fig.prims) {
    const r = rasterPrim(rb, cam, p, rect);
    if (r) bb = bb ? [Math.min(bb[0], r[0]), Math.min(bb[1], r[1]), Math.max(bb[2], r[2]), Math.max(bb[3], r[3])] : r;
  }
  return bb;
}
/* eyes (size class by zoom), mouth, LEDs — painted after the outline pass */
function drawDecals(rb, cam, fig, blink) {
  const IM = itemMats();
  for (const d of fig.decals) {
    if (d.kind === 'face') {
      const P = cam.P;
      const facing = vdot(d.hf, CB);
      const px = d.R * P; /* head radius in pixels */
      const cls = px < 7 ? 0 : px < 12 ? 1 : px < 17 ? 2 : 3;
      const eyeM = d.eye !== null ? MATS[d.eye] : null;
      for (const sgn of [1, -1]) {
        const a = 0.4 * sgn, e = -0.17;
        const dir = vnorm(vadd(vadd(vmul(d.hf, Math.cos(e) * Math.cos(a)), vmul(d.hs, Math.cos(e) * Math.sin(a))), vmul(d.hu, Math.sin(e))));
        if (vdot(dir, CB) < 0.1) continue;
        const pt = vadd(d.hc, vmul(dir, d.R * 0.93));
        const [sx, sy, sd] = proj(cam, pt[0], pt[1], pt[2]);
        /* templates: L lash, I iris dark, i iris, h highlight, w white */
        let T;
        if (d.zombie) T = cls === 0 ? ['z'] : ['zz', 'zz'];
        else if (d.closed || blink) T = cls === 0 ? ['L'] : cls === 1 ? ['LL'] : cls === 2 ? ['LLL'] : ['LLLL'];
        else T = cls === 0 ? ['L', 'I'] : cls === 1 ? ['LL', 'hI', 'Ii'] : cls === 2 ? ['LLL', 'IhI', 'Iii'] : ['LLLL', 'IhhI', 'IhiI', 'Iiii', ' ii '];
        const tw = T[0].length, th = T.length;
        /* mirror the template for the other eye so the highlight sits on the inner side */
        const x0 = Math.round(sx - tw / 2), y0 = Math.round(sy - th / 2) + (d.closed || blink ? Math.floor(th / 2) : 0);
        for (let yy = 0; yy < th; yy++) for (let xx = 0; xx < tw; xx++) {
          const ch = T[yy][sgn > 0 ? xx : tw - 1 - xx]; if (ch === ' ') continue;
          const X = x0 + xx, Y = y0 + yy; if (X < 0 || Y < 0 || X >= rb.w || Y >= rb.h) continue;
          const i = Y * rb.w + X; if (rb.part[i] !== d.part) continue;
          if (Math.abs(rb.dep[i] - sd) > 0.14) continue;
          let c;
          switch (ch) {
            case 'L': c = OUTLINE; break;
            case 'I': c = eyeM.LINE; break;
            case 'i': c = eyeM.T[1]; break;
            case 'h': c = MATS[IM.white].T[1]; break;
            case 'z': c = MATS[IM.zeye].T[1]; rb.mat[i] = IM.zeye; break;
          }
          rb.col[i] = c;
        }
      }
      /* mouth and a hint of cheek */
      if (cls >= 1 && facing > 0.1) {
        const dir = vnorm(vadd(vmul(d.hf, Math.cos(-0.62)), vmul(d.hu, Math.sin(-0.62))));
        const pt = vadd(d.hc, vmul(vadd(dir, vmul(d.hf, 0.15)), d.R));
        const [sx, sy] = proj(cam, pt[0], pt[1], pt[2]);
        const mw = d.mouth ? 2 : (cls === 2 ? 2 : 1), mh = d.mouth ? 2 : 1;
        for (let yy = 0; yy < mh; yy++) for (let xx = 0; xx < mw; xx++) {
          const X = Math.round(sx - mw / 2) + xx, Y = Math.round(sy) + yy, i = Y * rb.w + X;
          if (X < 0 || Y < 0 || X >= rb.w || Y >= rb.h || rb.part[i] !== d.part) continue;
          rb.col[i] = MATS[IM.mouth].T[d.mouth ? 2 : 1];
        }
      }
    } else if (d.kind === 'led') {
      const [sx, sy, sd] = proj(cam, d.p[0], d.p[1], d.p[2]);
      const X = Math.round(sx), Y = Math.round(sy); if (X < 0 || Y < 0 || X >= rb.w || Y >= rb.h) continue;
      const i = Y * rb.w + X; if (rb.dep[i] - sd < 0.08) { rb.col[i] = MATS[d.m].T[1]; rb.mat[i] = d.m; }
    }
  }
}
