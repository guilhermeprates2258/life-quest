'use strict';
/* =====================================================================
   PAD — landscape mode with manual control (owner, 2026-12-08, item 7:
   "pode aplicar o modo paisagem"). A switch in the corner turns it on:
   the world takes the whole screen (lying down where the browser lets
   it), a virtual stick on the left walks the hero through the Kingdom,
   and one action button on the right attacks, talks, opens or challenges
   whatever is next to the hero. Arrows/WASD and Space work on a keyboard.
   The hero still defends himself when a creature comes close.
   ===================================================================== */
const PAD = { on: false, sx: 0, sy: 0, mag: 0, pid: null, keys: new Set(), near: null, nearT: 0 };
/* footprints and walls the hero cannot cross, recorded while the Kingdom is built */
const PAD_SOLID = [], PAD_WALLS = [], PAD_ROUND = [];
let PAD_SPR = null, PAD_GRID = null;
const PAD_TREE = /^(ftree|gtree|foak|ltree|pine|fpine|ppine|poak|spines)/, PAD_BIG = /^(phouse|tmonast|schapel|swatch|shouse|ghouse|tbarracks|ttower|tarchery|stent|temple|gazebo|obelisk|fountain|fwell|swell|statue|pillar|column|spire)/;
function padGrid() {
  if (PAD_GRID || !PAD_SPR) return PAD_GRID;
  PAD_GRID = new Map();
  for (const s of PAD_SPR) {
    const r = PAD_TREE.test(s.name) ? 0.32 : PAD_BIG.test(s.name) ? 0.85 : 0; if (!r) continue;
    const k = (Math.floor(s.x) + 1000) * 4000 + Math.floor(s.y) + 1000;
    (PAD_GRID.get(k) || PAD_GRID.set(k, []).get(k)).push([s.x, s.y, r]);
  }
  return PAD_GRID;
}
function padBlocked(x, y) {
  const Mp = MAPS.forest;
  if (x < Mp.x0 + 0.8 || x > Mp.x1 - 0.8 || y < Mp.y0 + 0.8 || y > Mp.y1 - 0.8) return true;
  /* the wharf and the piers carry the hero over the beach and the sea */
  if (inBox(x, y, { x0: -28.8, y0: 35.3, x1: -17.0, y1: 38.9 }) || ([-27.0, -23.4, -19.8].some(px => Math.abs(x - px) < 0.55) && y > 38.8 && y < 44.5)) return false;
  if (y > KG.seaY - 0.5) return true;
  if (y > -12.6 && Math.abs(x - riverX(y)) < 1.15 && Math.abs(y - KG.bridgeY) > 0.5 && Math.abs(y - KG.streetY) > 0.5) return true;
  for (const L of [KG.lake, KG.slake]) if (Math.hypot((x - L.c[0]) / L.rx, (y - L.c[1]) / L.ry) < 1) return true;
  /* the range: only the pass goes through */
  if (y < -12.9 && y > -25.9 && kpathD(x, y) > 1.0) return true;
  /* cliffs of the plateau and the school: in and out by the stairs */
  for (const [B, stairs] of [[KG.plat, [[KG.stS.x0, KG.stS.x1], [KG.stN.x0, KG.stN.x1]]], [KG.school, [[KG.school.gate[0] - 0.6, KG.school.gate[0] + 0.6]]]]) {
    if (x > B.x0 - 0.25 && x < B.x1 + 0.25 && y > B.y0 - 0.25 && y < B.y1 + 0.25 && !(x > B.x0 + 0.25 && x < B.x1 - 0.25 && y > B.y0 + 0.25 && y < B.y1 - 0.25) && !stairs.some(([a, b]) => x > a && x < b)) return true;
  }
  for (const b of PAD_SOLID) if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) return true;
  for (const w of PAD_WALLS) {
    if (distSeg2(x, y, w[0], w[1], w[2], w[3]) > 0.42) continue;
    if (!w[4].some(([gx, gy]) => Math.hypot(x - gx, y - gy) < 0.95)) return true;
  }
  for (const V of GOB_VILLAGES) { const d = Math.hypot(x - V.c[0], y - V.c[1]); if (Math.abs(d - V.r) < 0.38) { const a = Math.atan2(y - V.c[1], x - V.c[0]); if (Math.abs(((a - V.gateA) % TAU + TAU + Math.PI) % TAU - Math.PI) > 0.2) return true; } }
  for (const [cx, cy, r] of PAD_ROUND) if (Math.hypot(x - cx, y - cy) < r) return true;
  const G_ = padGrid();
  if (G_) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const L = G_.get((Math.floor(x) + i + 1000) * 4000 + Math.floor(y) + j + 1000); if (L) for (const [sx, sy, r] of L) if (Math.hypot(x - sx, y - sy) < r) return true; }
  return false;
}
/* the stick in screen space turned into a step on the map: a world step of x is (+16, +8) px, of y (-16, +8) px */
function padDir() {
  let sx = PAD.sx, sy = PAD.sy, mag = PAD.mag;
  const k = PAD.keys; if (k.size) { sx = (k.has('r') ? 1 : 0) - (k.has('l') ? 1 : 0); sy = (k.has('d') ? 1 : 0) - (k.has('u') ? 1 : 0); mag = sx || sy ? 1 : 0; }
  if (mag < 0.15) return null;
  const wx = sx / 16 + sy / 8, wy = sy / 8 - sx / 16, L = Math.hypot(wx, wy) || 1;
  return [wx / L, wy / L, Math.min(1, mag)];
}
function padStep(h, dt) {
  const d = padDir(); if (!d) return false;
  h.fight = null; h.atk = null; h.flee = false; h.wait = 0;
  const sp = (d[2] > 0.7 ? SPEED.run * 0.85 : SPEED.walk * 1.3) * dt, nx = h.x + d[0] * sp, ny = h.y + d[1] * sp;
  if (!padBlocked(nx, ny)) { h.x = nx; h.y = ny; }
  else if (!padBlocked(nx, h.y)) h.x = nx;
  else if (!padBlocked(h.x, ny)) h.y = ny;
  h.anim = d[2] > 0.7 ? 'run' : 'walk'; turnTo(h, Math.atan2(d[1], d[0]), dt, 14);
  if (A.manual) { A.manual = false; followBtn(); }
  return true;
}
/* what the action button does right now, from what stands next to the hero */
function padNearest() {
  const h = FH, cand = [];
  for (const f of RU.foes) if (!f.dead) cand.push({ d: Math.hypot(f.x - h.x, f.y - h.y), max: 1.8, label: 'Atacar', go: () => { h.fight = f; } });
  for (const n of RU.npcs) cand.push({ d: Math.hypot(n.x - h.x, n.y - h.y), max: 1.8, label: 'Falar', go: () => clickNpc(n.id) });
  for (const p of KP.people) cand.push({ d: Math.hypot(p.x - h.x, p.y - h.y), max: 1.6, label: 'Falar', go: () => { const line = talkLine(p, G.time) || (p.lines && p.lines[0]); if (line) G.onToast && G.onToast(p.name + ': “' + line + '”'); } });
  { const F = KG.forge; cand.push({ d: Math.hypot(F.door[0] + 0.4 - h.x, F.door[1] - h.y), max: 1.6, label: 'Entrar', go: () => clickNpc('forge') }); }
  for (const c of STASHES) if (c.scene === 'forest') cand.push({ d: Math.hypot(c.x - h.x, c.y - h.y), max: 1.6, label: 'Abrir', go: () => clickNpc('stash') });
  for (const V of GOB_VILLAGES) if (V.tint) { const gx = V.c[0] + Math.cos(V.gateA) * V.r, gy = V.c[1] + Math.sin(V.gateA) * V.r; cand.push({ d: Math.hypot(gx - h.x, gy - h.y), max: 2.6, label: 'Desafiar', go: () => challengeVillage(V.id) }); }
  let best = null; for (const c of cand) if (c.d < c.max && (!best || c.d < best.d)) best = c;
  return best;
}
function padAction() { if (!PAD.on || SCENE !== 'forest') return; const n = padNearest(); if (n) n.go(); else G.onToast && G.onToast('Nada por perto. Ande até alguém, um baú ou uma vila.'); }
function padTick() {
  if (!PAD.on) return;
  PAD.nearT -= 1; if (PAD.nearT > 0) return; PAD.nearT = 12;
  const n = SCENE === 'forest' ? padNearest() : null, b = $('padA');
  /* the button is a sword; what it will do shows in a small tag above it */
  if (b) { b.setAttribute('aria-label', n ? n.label : 'Ação'); b.dataset.idle = n ? '' : '1'; }
  const tg = $('padTag'); if (tg) { tg.hidden = !n; tg.textContent = n ? n.label : ''; }
}
function padSet(on) {
  PAD.on = on; document.body.classList.toggle('land', on);
  $('landBtn').setAttribute('aria-pressed', on); $('landBtn').textContent = on ? 'Sair do controle' : 'Controle';
  $('pad').hidden = !on;
  try { parent !== window && parent.postMessage({ lq: 'landscape', on }, '*'); } catch (e) { /* sem acesso à janela de fora */ }
  if (on) {
    const el = document.documentElement;
    if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {});
    if (SCENE === 'city') { META.loadArrive = { intro: false, title: true, portal: true }; setScene('forest'); }
    else if (SCENE === 'smithy') setScene('forest');
    A.manual = false; followBtn();
    G.onToast && G.onToast('Controle manual: arraste a alavanca para andar e toque na espada perto de alguém. Para voltar, toque em Sair.');
  } else {
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    try { screen.orientation && screen.orientation.unlock && screen.orientation.unlock(); } catch (e) { /* não suportado */ }
    PAD.sx = PAD.sy = PAD.mag = 0; PAD.keys.clear(); FH.wait = 1;
  }
  setTimeout(resize, 60); setTimeout(resize, 400);
}
function padBoot() {
  const base = $('padBase'), knob = $('padKnob'), R = 46;
  const move = e => { const r = base.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = e.clientX - cx, dy = e.clientY - cy; const L = Math.hypot(dx, dy); if (L > R) { dx *= R / L; dy *= R / L; } PAD.sx = dx / R; PAD.sy = dy / R; PAD.mag = Math.min(1, L / R); knob.style.transform = `translate(${dx}px, ${dy}px)`; };
  const end = () => { PAD.pid = null; PAD.sx = PAD.sy = PAD.mag = 0; knob.style.transform = ''; };
  base.addEventListener('pointerdown', e => { e.preventDefault(); PAD.pid = e.pointerId; base.setPointerCapture(e.pointerId); move(e); });
  base.addEventListener('pointermove', e => { if (PAD.pid === e.pointerId) move(e); });
  base.addEventListener('pointerup', end); base.addEventListener('pointercancel', end);
  $('padA').addEventListener('click', padAction);
  $('landBtn').addEventListener('click', () => padSet(!PAD.on));
  $('padX').addEventListener('click', () => padSet(false));
  /* the button shows only once the world is ready: before that a tap would do nothing */
  $('landBtn').hidden = false;
  const KEYS = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
  document.addEventListener('keydown', e => { if (!PAD.on || e.target.closest('input, textarea')) return; if (e.code === 'Escape') { padSet(false); e.preventDefault(); return; } if (KEYS[e.code]) { PAD.keys.add(KEYS[e.code]); e.preventDefault(); } else if (e.code === 'Space' || e.code === 'KeyE') { e.preventDefault(); padAction(); } });
  document.addEventListener('keyup', e => { if (KEYS[e.code]) PAD.keys.delete(KEYS[e.code]); });
  /* leaving full screen (the phone's back gesture) keeps the control on; "Sair do controle" turns it off */
  document.addEventListener('fullscreenchange', () => { setTimeout(resize, 60); setTimeout(resize, 400); });
}
