'use strict';
/* =====================================================================
   FORGE UI — pick a look and a loadout, watch the sprite in 8 directions,
   export the whole sheet as a PNG.
   ===================================================================== */
const FG = {
  spec: { skin: 1, hair: 'messy', hairColor: 1, eyes: 2, sig: '#3f8b85', body: 'jacket', weapon: 'machete', head: 'headlamp', back: 'backpack', acc: null },
  anim: 'walk', dir: 0, t0: performance.now(),
};
const DIR_NAMES = ['S', 'SE', 'E', 'NE', 'N', 'NO', 'O', 'SO'];
const faceOf = k => Math.PI / 4 - k * Math.PI / 4;
const T_WALK = 2 * 0.26 / 1.0, T_RUN = 2 * 0.44 / 2.6, T_CARRY = 2 * 0.24 / 1.25;
/* each animation: frame count, fps and how to build frame i */
const ANIMS = {
  idle: { name: 'Parado', n: 6, fps: 5, pose: i => POSES.idle(i * 0.48) },
  walk: { name: 'Andar', n: 8, fps: 12, pose: i => POSES.walk(i * T_WALK / 8, 1.0) },
  run: { name: 'Correr', n: 8, fps: 16, pose: i => POSES.run(i * T_RUN / 8, 2.6) },
  attack: { name: 'Golpe', n: 8, fps: 12, pose: i => POSES.attack(0.06 + i / 8), trail: true },
  spin: { name: 'Giro especial', n: 8, fps: 14, pose: i => POSES.spin(i / 8), trail: true, gold: true },
  carry: { name: 'Carregar', n: 8, fps: 11, pose: i => POSES.carry(i * T_CARRY / 8, 1.25) },
  hammer: { name: 'Martelar', n: 6, fps: 10, pose: i => POSES.hammer(i * 0.104), tool: 'hammer' },
  search: { name: 'Vasculhar', n: 6, fps: 8, pose: i => POSES.search(i * 0.26) },
  sit: { name: 'Sentado', n: 4, fps: 3, pose: i => POSES.sit(i * 0.8) },
  cheer: { name: 'Comemorar', n: 6, fps: 12, pose: i => POSES.cheer(i * 0.0873) },
  hurt: { name: 'Ferido', n: 1, fps: 1, pose: () => POSES.hurt() },
};
const OPTS = {
  hair: HAIR_STYLES.map(([id, n]) => [id, n]),
  body: ITEMS.body.map(it => [it.id, it.name]),
  weapon: [[null, 'Nada']].concat(ITEMS.weapon.map(it => [it.id, it.name])),
  head: ITEMS.head.map(it => [it.id, it.name]),
  back: ITEMS.back.map(it => [it.id, it.name]),
  acc: ITEMS.acc.map(it => [it.id, it.name]),
};
const SW = { hairColor: HAIRC, skin: SKIN, eyes: EYEC, sig: SIGC };
const $ = id => document.getElementById(id);

function specFor(a) { const s = Object.assign({}, FG.spec); if (a.tool) s.weapon = a.tool; return s; }
/* render frame i of animation a facing direction k */
function frame(a, i, k, buf, trail) {
  const pose = a.pose(i);
  const o = { buf, blink: false };
  if (trail) { o.trail = trail; o.trailOn = true; o.gold = a.gold; o.trailMax = a.gold ? 6 : 4; }
  return renderSprite(specFor(a), pose, faceOf(k) + (pose.spinFace || 0), o);
}
function put(ctx, img, sb, dx, dy, x0, y0, w, h) {
  const out = new Uint32Array(img.data.buffer), W = img.width;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = sb.col[(y + y0) * sb.w + x + x0]; if (c) out[(y + dy) * W + x + dx] = c; }
}
const BIG = { buf: new SBuf(), trail: [] }, SMALL = new SBuf();
let lastI = -1;
function draw(now) {
  const a = ANIMS[FG.anim];
  const i = Math.floor((now - FG.t0) / 1000 * a.fps) % a.n;
  if (i !== lastI) {
    lastI = i;
    if (i === 0) BIG.trail.length = 0;
    /* big preview: crop 72×64 around the feet */
    const big = $('big'), bc = big.getContext('2d'), bi = bc.createImageData(72, 64);
    const sb = frame(a, i, FG.dir, BIG.buf, a.trail ? BIG.trail : null);
    put(bc, bi, sb, 0, 0, 0, SPR.AY - 56, 72, 64);
    shadow(bi, 36, 56 + 1, 9);
    bc.putImageData(bi, 0, 0);
    /* the eight directions */
    const dv = $('dirs'), dc = dv.getContext('2d'), di = dc.createImageData(272, 46);
    for (let k = 0; k < 8; k++) { const s2 = frame(a, i, k, SMALL, null); put(dc, di, s2, k * 34, 0, SPR.AX - 17, SPR.AY - 42, 34, 46); }
    dc.putImageData(di, 0, 0);
  }
  requestAnimationFrame(draw);
}
/* a soft pixel shadow under the feet (drawn under the sprite) */
function shadow(img, cx, cy, r) {
  const out = new Uint32Array(img.data.buffer), W = img.width, c = packHex('#10140e');
  for (let y = -2; y <= 2; y++) for (let x = -r; x <= r; x++) {
    if ((x * x) / (r * r) + (y * y) / 5 > 1) continue;
    const i = (cy + y) * W + cx + x; if (!out[i]) out[i] = c;
  }
}

function chips(id, list, key, onPick) {
  const el = $(id); el.innerHTML = '';
  for (const [v, n] of list) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = n;
    b.setAttribute('aria-pressed', String((key ? FG.spec[key] : FG.anim) === v));
    b.addEventListener('click', () => { onPick(v); [...el.children].forEach(c => c.setAttribute('aria-pressed', String(c === b))); lastI = -1; });
    el.appendChild(b);
  }
}
function swatches(id, cols, key) {
  const el = $(id); el.innerHTML = '';
  cols.forEach((c, idx) => {
    const v = key === 'sig' ? c : idx;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sw'; b.style.background = c; b.setAttribute('aria-label', key + ' ' + (idx + 1));
    b.setAttribute('aria-pressed', String(FG.spec[key] === v));
    b.addEventListener('click', () => { FG.spec[key] = v; [...el.children].forEach(x => x.setAttribute('aria-pressed', String(x === b))); lastI = -1; });
    el.appendChild(b);
  });
}
async function exportSheet() {
  if (!DL) return;
  const CW = 48, CH = 64, names = Object.keys(ANIMS), rows = names.length * 8, cols = 8;
  const cv = document.createElement('canvas'); cv.width = CW * cols; cv.height = CH * rows;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(cv.width, cv.height);
  const buf = new SBuf();
  names.forEach((nm, r) => {
    const a = ANIMS[nm];
    for (let k = 0; k < 8; k++) {
      const tr = a.trail ? [] : null;
      for (let i = 0; i < a.n; i++) { const sb = frame(a, i, k, buf, tr); put(ctx, img, sb, i * CW, (r * 8 + k) * CH, SPR.AX - 24, SPR.AY - 58, CW, CH); }
    }
  });
  ctx.putImageData(img, 0, 0);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const btn = $('export');
  try { await DL.save({ filename: 'heroi-life-quest.png', data: blob }); btn.textContent = 'Folha salva'; }
  catch (e) { btn.textContent = e && e.code === 'declined' ? 'Baixar folha PNG' : 'Não deu para salvar'; }
  setTimeout(() => { btn.textContent = 'Baixar folha PNG'; }, 2500);
}
let DL = null;
function bootForge() {
  chips('c-hair', OPTS.hair, 'hair', v => FG.spec.hair = v);
  swatches('c-hairColor', SW.hairColor, 'hairColor');
  swatches('c-skin', SW.skin, 'skin');
  swatches('c-eyes', SW.eyes, 'eyes');
  swatches('c-sig', SW.sig, 'sig');
  for (const k of ['body', 'weapon', 'head', 'back', 'acc']) chips('c-' + k, OPTS[k], k, v => FG.spec[k] = v);
  chips('c-anim', Object.entries(ANIMS).map(([k, a]) => [k, a.name]), null, v => { FG.anim = v; FG.t0 = performance.now(); BIG.trail.length = 0; });
  const setDir = d => { FG.dir = (d + 8) % 8; $('dl').textContent = DIR_NAMES[FG.dir]; lastI = -1; };
  $('rl').addEventListener('click', () => setDir(FG.dir + 1));
  $('rr').addEventListener('click', () => setDir(FG.dir - 1));
  const ex = $('export'); ex.hidden = true;
  ex.addEventListener('click', exportSheet);
  if (window.claude && claude.use) claude.use('downloads').then(d => { DL = d; ex.hidden = !d; }).catch(() => {});
  requestAnimationFrame(draw);
}
bootForge();
