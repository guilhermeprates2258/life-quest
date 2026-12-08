'use strict';
/* =====================================================================
   GAME — the hero lives on his own: a daily routine driven by the clock,
   a horde that arrives at the gate, and a fight decided by the week's
   real activities (defense) against the threat (70% of the plan).
   ===================================================================== */
const NODES = {
  /* refuge */
  DOOR: [31.5, 6.78], PORCH: [31.5, 7.75], YARD: [29.6, 8.0], SEAT: [28.12, 8.68], PANTRY: [27.7, 5.5], BENCH: [26.05, 4.45], MIDY: [30.3, 8.6],
  GARDEN: [31.6, 9.95], GARDEN2: [32.8, 9.95], FRONT: [30.2, 11.4], REP1: [26.4, 11.55], REP2: [28.4, 11.55], REP3: [32.2, 11.55], REP4: [33.8, 11.55],
  GATE_IN: [25.5, 7.8], HOLD: [25.1, 7.6], GATE: [24.5, 7.85], GATE_OUT: [23.9, 7.95],
  /* city */
  LOT: [22.6, 10.3], WRECK: [21.75, 11.35], A_E: [21.5, 8.0], CROSS: [14.0, 8.0], B_N1: [14.0, 2.5], B_N2: [14.0, -4.4], MARKET: [12.95, -4.4],
  B_S1: [14.0, 12.4], B_S2: [14.0, 15.0], HOSPITAL: [13.25, 15.0], A_W1: [6.0, 8.0], BASE_VIEW: [-0.6, 8.1],
};
const EDGES = [['DOOR', 'PORCH'], ['PORCH', 'YARD'], ['YARD', 'SEAT'], ['YARD', 'PANTRY'], ['PANTRY', 'BENCH'], ['YARD', 'MIDY'], ['MIDY', 'GARDEN'], ['GARDEN', 'GARDEN2'],
  ['MIDY', 'FRONT'], ['FRONT', 'REP2'], ['REP2', 'REP1'], ['FRONT', 'REP3'], ['REP3', 'REP4'], ['YARD', 'GATE_IN'], ['SEAT', 'GATE_IN'], ['BENCH', 'GATE_IN'],
  ['GATE_IN', 'HOLD'], ['HOLD', 'GATE'], ['GATE', 'GATE_OUT'], ['GATE_OUT', 'A_E'], ['GATE_OUT', 'LOT'], ['LOT', 'WRECK'], ['A_E', 'CROSS'],
  ['CROSS', 'B_N1'], ['B_N1', 'B_N2'], ['B_N2', 'MARKET'], ['CROSS', 'B_S1'], ['B_S1', 'B_S2'], ['B_S2', 'HOSPITAL'], ['CROSS', 'A_W1'], ['A_W1', 'BASE_VIEW']];
const OUTSIDE = new Set(['GATE_OUT', 'LOT', 'WRECK', 'A_E', 'CROSS', 'B_N1', 'B_N2', 'MARKET', 'B_S1', 'B_S2', 'HOSPITAL', 'A_W1', 'BASE_VIEW']);
const ADJ = {}; for (const [a, b] of EDGES) { (ADJ[a] = ADJ[a] || []).push(b); (ADJ[b] = ADJ[b] || []).push(a); }
const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function nearestNode(p) { let best = null, bd = 1e9; for (const k in NODES) { const d = dist2(p, NODES[k]); if (d < bd) { bd = d; best = k; } } return best; }
function route(from, to) {
  const s = nearestNode(from);
  const D = { [s]: 0 }, prev = {}, Q = new Set(Object.keys(NODES));
  while (Q.size) {
    let u = null; for (const k of Q) if (D[k] !== undefined && (u === null || D[k] < D[u])) u = k;
    if (u === null || u === to) break; Q.delete(u);
    for (const v of ADJ[u] || []) { const nd = D[u] + dist2(NODES[u], NODES[v]); if (D[v] === undefined || nd < D[v]) { D[v] = nd; prev[v] = u; } }
  }
  const path = []; let c = to; while (c && c !== s) { path.unshift(NODES[c]); c = prev[c]; }
  if (dist2(from, NODES[s]) > 0.15) path.unshift(NODES[s]);
  return path.length ? path : [NODES[to]];
}
const angTo = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const wrapA = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const fmtClock = h => { const hh = Math.floor(((h % 24) + 24) % 24), mm = Math.floor((h % 1) * 60); return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); };

/* ---------------------------------------------------------------- state */
const G = {
  clock: 7.2, speed: 1, time: 0, frag: 12,
  week: { planned: 10, done: 8 },
  stock: 6, gate: 1, gateTarget: 1,
  hero: null, zombies: [], line: [], parts: [], log: [],
  threat: { phase: 'none', total: 16, down: 0, blocked: 0, spun: false, attempt: 0 },
  hitPause: 0, shake: 0, onLog: null, onToast: null, onChange: null,
};
const SPEED = { walk: 1.0, run: 2.6, carry: 1.25 };
/* 70% of the sessions due so far this week (the app sends `due`); without the app, of the whole week */
function need() { return Math.max(1, Math.ceil((typeof G.week.due === 'number' ? G.week.due : G.week.planned) * 0.7)); }
function ratio() { return Math.min(1, G.week.done / need()); }
function budget() { return ratio() >= 1 ? 99 : Math.floor(G.threat.total * ratio()); }
function log(msg, kind) { const e = { t: fmtClock(G.clock), msg, kind }; G.log.unshift(e); if (G.log.length > 40) G.log.pop(); G.onLog && G.onLog(e); }
function toast(msg) { G.onToast && G.onToast(msg); }

function newHero(spec) {
  return { x: NODES.SEAT[0], y: 8.9, face: Math.PI / 2, anim: 'idle', t: 0, q: [], cur: null, hidden: false, tool: null, spec, trail: [], atk: null, hurt: 0, cheer: 0, speed: 0 };
}

/* ---------------------------------------------------------------- routine */
const LOOT = [
  { at: 'MARKET', face: Math.PI, finds: ['2 latas de feijão', 'pilhas', 'um saco de arroz', 'água mineral'], where: 'no mercado' },
  { at: 'HOSPITAL', face: Math.PI, finds: ['gaze e antisséptico', 'um kit de primeiros socorros', 'remédios para febre'], where: 'no hospital' },
  { at: 'WRECK', face: 0.85, finds: ['um galão de água', 'uma caixa de ferramentas', 'fita e pregos'], where: 'no carro do terreno' },
];
let lootN = 0;
function plan() {
  const h = G.hero, c = ((G.clock % 24) + 24) % 24;
  const Q = h.q;
  if (G.threat.phase === 'held') {
    if (!h.hidden) Q.push({ k: 'go', to: 'DOOR', run: true }, { k: 'hide' });
    Q.push({ k: 'wait', dur: 6 });
    return;
  }
  if (c >= 21.5 || c < 5.5) {
    if (!h.hidden) { Q.push({ k: 'go', to: 'DOOR' }, { k: 'call', fn: () => { log('Trancou a porta e foi dormir.'); G.gateTarget = 0; } }, { k: 'hide' }); }
    Q.push({ k: 'until', h: 5.5 });
    return;
  }
  if (h.hidden) { Q.push({ k: 'show' }, { k: 'call', fn: () => { G.gateTarget = 1; } }); }
  if (c < 6.5) { Q.push({ k: 'go', to: 'PORCH' }, { k: 'do', anim: 'stretch', dur: 3.2, face: Math.PI / 2, log: 'Acordou e se alongou na varanda.' }); return; }
  if (c < 10.5) {
    const k = lootN++ % 4;
    if (k === 3) {
      Q.push({ k: 'call', fn: () => log('Saiu para espiar a Zona Segura.') }, { k: 'go', to: 'BASE_VIEW', run: true }, { k: 'do', anim: 'idle', dur: 3, face: Math.PI, log: 'O portão da Zona Segura continua fechado. Um dia ele passa.' });
      const ex = exploreTarget('BASE_VIEW'); if (ex) Q.push({ k: 'go', to: ex }, { k: 'do', anim: 'search', dur: 1.8, log: 'Vasculhou perto da cerca da base.' }, { k: 'call', fn: () => lootRoll('perto da base') });
      Q.push({ k: 'go', to: 'GATE_IN', run: true });
      return;
    }
    const L = LOOT[k === 2 ? 2 : k];
    const f = L.finds[Math.floor(Math.random() * L.finds.length)];
    const ex = exploreTarget(L.at);
    Q.push({ k: 'call', fn: () => log('Saiu para saquear ' + L.where + '.') }, { k: 'go', to: L.at, run: true }, { k: 'do', anim: 'search', dur: 3.2, face: L.face, log: 'Saqueou ' + L.where + ' e achou ' + f + '.' }, { k: 'call', fn: () => lootRoll(L.where) });
    if (ex) Q.push({ k: 'go', to: ex }, { k: 'do', anim: 'search', dur: 1.8, log: 'Vasculhou os arredores.' });
    Q.push(
      { k: 'go', to: 'PANTRY', carry: true }, { k: 'do', anim: 'carryIdle', dur: 0.7, face: -Math.PI / 2, carry: true, fn: () => { G.stock = Math.min(18, G.stock + 1); log('Guardou na despensa (' + G.stock + ' caixas).'); G.onChange && G.onChange(); } });
    return;
  }
  if (c < 12) { Q.push({ k: 'go', to: 'GARDEN' }, { k: 'do', anim: 'search', dur: 3.5, face: Math.PI / 2, log: 'Cuidou da horta.' }, { k: 'go', to: 'GARDEN2' }, { k: 'do', anim: 'search', dur: 2.5, face: Math.PI / 2 }); return; }
  if (c < 13) { Q.push({ k: 'go', to: 'SEAT' }, { k: 'do', anim: 'sit', dur: 6, face: 0.78, log: 'Almoçou perto da fogueira.' }); return; }
  if (c < 16.5) {
    const spots = ['REP1', 'REP2', 'REP3', 'REP4'];
    const s = spots[Math.floor(Math.random() * 4)];
    Q.push({ k: 'go', to: s }, { k: 'do', anim: 'hammer', dur: 4, face: Math.PI / 2, tool: 'hammer', log: 'Reforçou a barricada.' });
    return;
  }
  if (c < 18) { Q.push({ k: 'go', to: 'BENCH' }, { k: 'do', anim: 'hammer', dur: 5, face: -Math.PI / 2, tool: 'hammer', log: 'Afiou a arma na bancada.' }); return; }
  Q.push({ k: 'go', to: 'SEAT' }, { k: 'do', anim: 'sit', dur: 8, face: 0.78 });
  if (c > 19.8 && !G._radio) { G._radio = true; Q.push({ k: 'call', fn: () => { const left = Math.max(0, need() - G.week.done); log(left ? 'Operador, no rádio: “Faltam ' + left + ' atividades para segurar a próxima horda.”' : 'Operador, no rádio: “Semana firme. A horda não passa daí.”', 'sys'); } }); }
  if (c < 19) G._radio = false;
}

function startAction(a) {
  const h = G.hero;
  if (a.k === 'go') { const target = Array.isArray(a.to) ? a.to : NODES[a.to]; a.pts = Array.isArray(a.to) ? [a.to] : route([h.x, h.y], a.to); if (dist2(a.pts[a.pts.length - 1], target) > 0.01) a.pts.push(target); }
  if (a.k === 'do') { a.el = 0; h.t = 0; if (a.log) log(a.log); }
  if (a.k === 'show') { h.hidden = false; h.x = NODES.DOOR[0]; h.y = NODES.DOOR[1]; h.face = Math.PI / 2; }
  if (a.k === 'hide') { h.hidden = true; }
  if (a.k === 'call') a.fn();
}
function turnTo(h, a, dt, rate = 9) { const d = wrapA(a - h.face); h.face += clamp(d, -rate * dt, rate * dt); }

function heroUpdate(dt) {
  const h = G.hero;
  if (h.arriving) return;
  h.t += dt;
  if (G.threat.phase === 'battle' || G.threat.phase === 'incoming') { if (h.cur && h.cur.k === 'guard') return guardUpdate(dt); }
  if (fieldUpdate(h, dt)) return;
  if (!h.cur) {
    h.cur = h.q.shift() || null;
    if (!h.cur) { plan(); h.cur = h.q.shift() || null; }
    if (!h.cur) return;
    startAction(h.cur);
  }
  const a = h.cur;
  h.tool = null; h.carry = false;
  switch (a.k) {
    case 'go': {
      const p = a.pts[0];
      const sp = a.run ? SPEED.run : a.carry ? SPEED.carry : SPEED.walk;
      const dx = p[0] - h.x, dy = p[1] - h.y, d = Math.hypot(dx, dy);
      h.anim = a.run ? 'run' : a.carry ? 'carry' : 'walk'; h.speed = sp; h.carry = !!a.carry;
      if (d < 0.02) { a.pts.shift(); if (!a.pts.length) h.cur = null; break; }
      const st = Math.min(d, sp * dt);
      h.x += dx / d * st; h.y += dy / d * st;
      turnTo(h, Math.atan2(dy, dx), dt);
      break;
    }
    case 'do':
      a.el += dt; h.anim = a.anim; h.tool = a.tool || null; h.carry = !!a.carry;
      if (a.face !== undefined) turnTo(h, a.face, dt, 6);
      if (a.el >= a.dur) { a.fn && a.fn(); h.cur = null; }
      break;
    case 'until': {
      const c = ((G.clock % 24) + 24) % 24;
      h.anim = 'idle';
      if (c >= a.h && c < a.h + 1) h.cur = null;
      break;
    }
    case 'wait':
      a.el = (a.el || 0) + dt; h.anim = 'idle';
      if (a.el >= a.dur) h.cur = null;
      break;
    case 'guard': return guardUpdate(dt);
    default: h.cur = null;
  }
}

/* ---------------------------------------------------------------- horde */
/* the horde comes along street A from the city and lines up to the hero's screen-left, at the same depth */
const HOLD_FACE = Math.PI * 0.75;
const UDIR = [Math.cos(HOLD_FACE), Math.sin(HOLD_FACE)], VDIR = [-UDIR[1], UDIR[0]];
const at2 = (a, b) => [NODES.HOLD[0] + UDIR[0] * (0.95 + a) + VDIR[0] * b, NODES.HOLD[1] + UDIR[1] * (0.95 + a) + VDIR[1] * b];
const SLOT_F = at2(0, 0);
const SLOTS = [[0.5, 0.3], [0.55, -0.25], [1.0, 0.1], [1.05, 0.75], [1.1, -0.6], [1.5, 0.4], [1.55, -0.3], [1.95, 0.15], [2.0, 0.85]].map(([a, b]) => at2(a, b));
const BANG = [[24.15, 7.2], [24.15, 7.75], [24.15, 8.3], [23.7, 7.0], [23.7, 7.55], [23.7, 8.1], [23.7, 8.65], [23.25, 7.8]];
const VIA = [21.6, 7.7];
let ZID = 1;
function spawnHorde() {
  G.zombies = []; G.line = [];
  const n = G.threat.total;
  for (let i = 0; i < n; i++) {
    const runner = i === 3;
    const z = { id: ZID++, x: 8.6 + (i >> 1) * 0.85 + Math.random() * 0.3, y: (i % 2 ? 8.15 : 7.15) + Math.random() * 0.5, via: true, face: Math.PI, t: Math.random() * 3, hp: runner ? 1 : 2, state: 'walk', speed: runner ? 1.4 : 0.72 + Math.random() * 0.14, runner, flash: 0, fs: 0, kb: 0,
      spec: { zombie: true, variant: i % 3, skin: 0, hairColor: [0, 1, 5][i % 3], scale: runner ? 0.95 : 1 + (i % 2) * 0.04, bulk: runner ? 0.82 : 1 + (i % 3 === 2 ? 0.12 : 0) } };
    G.zombies.push(z); G.line.push(z.id);
  }
}
function zById(id) { return G.zombies.find(z => z.id === id); }
function aliveZ() { return G.zombies.filter(z => !z.wild && z.state !== 'fall' && z.state !== 'gone'); }
function startHorde(fresh) {
  const T = G.threat;
  if (fresh) { T.down = 0; T.spun = false; spawnHorde(); }
  else { for (const z of aliveZ()) z.state = 'walk'; G.line = aliveZ().map(z => z.id); }
  T.phase = 'incoming'; T.blocked = 0; T.attempt++;
  G.gateTarget = 1;
  const h = G.hero;
  h.q = []; h.atk = null; h.hurt = 0; h.cheer = 0;
  if (h.hidden) h.q.push({ k: 'show' });
  h.q.push({ k: 'go', to: 'HOLD', run: true }, { k: 'guard' });
  h.cur = null;
  const d = G.week.done, n = need();
  if (fresh) { log('A horda chegou ao portão: ' + T.total + ' zumbis.', 'threat'); toast('A horda chegou ao portão'); }
  else { log('O herói saiu de casa para enfrentar a horda de novo.', 'threat'); toast('A horda ainda está no portão'); }
  log('Defesa ' + d + ' contra ameaça ' + n + ' (' + (d >= n ? 'dá para segurar' : 'faltam ' + (n - d)) + ').', 'sys');
}
function guardUpdate(dt) {
  const h = G.hero, T = G.threat;
  turnTo(h, HOLD_FACE, dt, 7);
  /* attack in progress */
  if (h.atk) {
    const a = h.atk;
    const prev = a.s;
    a.s += dt / a.dur;
    h.anim = a.kind;
    if (prev < a.hitAt && a.s >= a.hitAt) a.kind === 'spin' ? spinHit() : landHit(a.target);
    if (a.s >= 1) { h.atk = null; h.trail = []; }
    return;
  }
  if (h.hurt > 0) {
    h.hurt -= dt; h.anim = 'hurt';
    if (h.hurt <= 0) retreat();
    return;
  }
  if (h.cheer > 0) {
    h.cheer -= dt; h.anim = 'cheer';
    if (h.cheer <= 0) { T.phase = 'none'; h.cur = null; h.q = []; G.onChange && G.onChange(); }
    return;
  }
  const alive = aliveZ();
  if (!alive.length && T.phase === 'battle') {
    T.phase = 'won'; h.cheer = 1.8; G.frag += 3;
    log('Horda vencida! +3 Fragmentos.', 'win'); toast('Horda vencida');
    G.onChange && G.onChange();
    return;
  }
  const front = G.line.length ? zById(G.line[0]) : null;
  h.anim = 'idle';
  if (front && front.state === 'engage' && dist2([h.x, h.y], [front.x, front.y]) < 1.15) {
    T.phase = 'battle';
    if (budget() - T.down <= 0 && T.blocked >= 2) { h.hurt = 0.75; log('O herói levou um golpe e recuou.', 'threat'); return; }
    const near = alive.filter(z => dist2([h.x, h.y], [z.x, z.y]) < 1.9).length;
    if (G.week.planned > 0 && G.week.done >= G.week.planned && !T.spun && near >= 2) { T.spun = true; h.atk = { kind: 'spin', s: 0, dur: 1.0, hitAt: 0.45 }; log('Plano 100% cumprido: golpe especial!', 'win'); return; }
    h.atk = { kind: 'attack', s: 0, dur: 0.56, hitAt: 0.47, target: front.id };
  }
}
function landHit(id) {
  const z = zById(id), T = G.threat;
  if (!z || z.state === 'fall') return;
  G.hitPause = 0.07; G.shake = 0.12;
  z.flash = 0.09; z.kb = 0.22; z.state = 'hit'; z.ht = 0.28;
  sparks(z.x, z.y, 1.0, 7);
  G.parts.push({ x: z.x, y: z.y, z: 0.95, vx: 0, vy: 0, vz: 0, life: 0, max: 0.2, c: 0, g: 0, star: true });
  const canKill = budget() - T.down > 0;
  if (z.hp > 1) z.hp--;
  else if (canKill) { z.hp = 0; killZ(z); }
  else { T.blocked++; }
}
function spinHit() {
  const h = G.hero, T = G.threat;
  G.hitPause = 0.1; G.shake = 0.25;
  ring(h.x, h.y);
  for (const z of aliveZ()) if (dist2([h.x, h.y], [z.x, z.y]) < 2.6) { z.flash = 0.12; killZ(z); }
}
function killZ(z) {
  z.state = 'fall'; z.fs = 0; G.threat.down++;
  G.line = G.line.filter(id => id !== z.id);
}
function retreat() {
  const h = G.hero, T = G.threat;
  T.phase = 'held';
  const left = aliveZ().length;
  log('Derrubou ' + T.down + ' de ' + T.total + ' e recuou para casa. A horda ficou na barricada.', 'threat');
  const miss = Math.max(0, need() - G.week.done);
  toast(miss ? 'Recuou: faltam ' + miss + (miss > 1 ? ' atividades' : ' atividade') : 'Recuou para casa');
  h.q = [{ k: 'go', to: 'DOOR', run: true }, { k: 'call', fn: () => { G.gateTarget = 0; } }, { k: 'hide' }, { k: 'until', h: 5.5 }];
  h.cur = null; h.atk = null;
  aliveZ().forEach((z, i) => { z.state = 'bangGo'; z.bang = BANG[i % BANG.length]; });
  G.line = [];
  G.onChange && G.onChange();
  void left;
}

/* ---------------------------------------------------------------- zombies */
/* whoever is closest to the gate takes the front slot (the front one stays once it is there) */
let lineT = 0;
function orderLine(dt) {
  lineT -= dt; if (lineT > 0 || !G.line.length) return; lineT = 0.4;
  const zs = G.line.map(zById).filter(Boolean);
  const f = zs[0];
  const keep = f && (f.state === 'engage' || f.state === 'hit' || dist2([f.x, f.y], SLOT_F) < 0.35);
  const rest = zs.slice(keep ? 1 : 0).sort((a, b) => dist2([a.x, a.y], SLOT_F) - dist2([b.x, b.y], SLOT_F));
  G.line = (keep ? [f.id] : []).concat(rest.map(z => z.id));
}
function zombieUpdate(z, dt) {
  if (z.wild) return wildUpdate(z, dt);
  z.t += dt;
  if (z.flash > 0) z.flash -= dt;
  if (z.state === 'fall') {
    z.fs += dt / 0.45;
    if (z.fs >= 1) { z.state = 'gone'; dust(z); }
    return;
  }
  if (z.state === 'hit') {
    z.ht -= dt;
    if (z.kb > 0) { const k = Math.min(z.kb, dt * 1.6); z.x += UDIR[0] * k; z.y += UDIR[1] * k; z.kb -= k; }
    if (z.ht <= 0) z.state = 'walk';
    return;
  }
  if (z.state === 'bangGo' || z.state === 'bang') {
    const p = z.bang; const dx = p[0] - z.x, dy = p[1] - z.y, d = Math.hypot(dx, dy);
    if (d > 0.04) { const st = Math.min(d, z.speed * dt); z.x += dx / d * st; z.y += dy / d * st; turnTo(z, Math.atan2(dy, dx), dt, 4); z.state = 'bangGo'; }
    else { z.state = 'bang'; turnTo(z, 0, dt, 4); }
    return;
  }
  const idx = G.line.indexOf(z.id);
  let slot = idx === 0 ? SLOT_F : SLOTS[(idx - 1) % SLOTS.length];
  if (z.via) { if (dist2([z.x, z.y], VIA) < 0.35 || z.x > VIA[0]) z.via = false; else slot = VIA; }
  /* runners take the road then the slot; others walk straight */
  const dx = slot[0] - z.x, dy = slot[1] - z.y, d = Math.hypot(dx, dy);
  if (d > 0.05 || z.via) {
    const st = Math.min(d, z.speed * dt);
    z.x += dx / d * st; z.y += dy / d * st; z.state = 'walk';
    turnTo(z, Math.atan2(dy, dx), dt, 4);
  } else {
    z.state = idx === 0 ? 'engage' : 'wait';
    turnTo(z, angTo([z.x, z.y], [G.hero.x, G.hero.y]), dt, 4);
  }
}

/* ---------------------------------------------------------------- particles */
const PC = {};
function pcol(h) { return PC[h] || (PC[h] = packHex(h)); }
function sparks(x, y, z, n) { for (let i = 0; i < n; i++) G.parts.push({ x, y, z, vx: (Math.random() - 0.5) * 2.4, vy: (Math.random() - 0.2) * 2.2, vz: 1 + Math.random() * 1.6, life: 0, max: 0.25 + Math.random() * 0.2, c: pcol(i % 2 ? '#fff3c4' : '#f2b24a'), g: 6 }); }
function dust(z) {
  for (let i = 0; i < 26; i++) {
    const r = Math.random() * 0.35;
    const a = Math.random() * TAU;
    G.parts.push({ x: z.x + Math.cos(a) * r, y: z.y + Math.sin(a) * r * 0.6, z: 0.05 + Math.random() * 0.35, vx: (Math.random() - 0.5) * 0.4, vy: (Math.random() - 0.5) * 0.4, vz: 0.25 + Math.random() * 0.5, life: 0, max: 0.7 + Math.random() * 0.6, c: pcol(['#8a8790', '#a6a3ab', '#6f6c76'][i % 3]), g: -0.15, dust: true });
  }
}
function ring(x, y) { for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; G.parts.push({ x, y, z: 0.25, vx: Math.cos(a) * 3.4, vy: Math.sin(a) * 3.4, vz: 0.2, life: 0, max: 0.55, c: pcol(i % 2 ? '#ffd76a' : '#fff1b8'), g: 0, emit: true }); } }
function fireParticles(dt) {
  const c = ((G.clock % 24) + 24) % 24;
  if (Math.random() < dt * 8) G.parts.push({ x: FIRE[0] + (Math.random() - 0.5) * 0.15, y: FIRE[1] + (Math.random() - 0.5) * 0.15, z: 0.45, vx: (Math.random() - 0.5) * 0.2, vy: (Math.random() - 0.5) * 0.2, vz: 0.6 + Math.random() * 0.5, life: 0, max: 0.6 + Math.random() * 0.4, c: pcol(Math.random() < 0.5 ? '#ffcf5a' : '#ff8a3d'), g: 0, emit: true });
  if ((c > 17 || c < 7) && Math.random() < dt * 3) G.parts.push({ x: FIRE[0], y: FIRE[1], z: 0.8, vx: 0.08, vy: -0.05, vz: 0.35, life: 0, max: 2.2, c: pcol('#6d6a72'), g: 0, smoke: true });
}
function partsUpdate(dt) {
  for (const p of G.parts) { p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= p.g * dt; if (p.z < 0) { p.z = 0; p.vz = 0; p.vx *= 0.6; p.vy *= 0.6; } }
  G.parts = G.parts.filter(p => p.life < p.max);
}

/* ---------------------------------------------------------------- tick */
function tick(dt) {
  if (G.hitPause > 0) { G.hitPause -= dt; return; }
  const sdt = dt * G.speed;
  const before = G.clock;
  G.clock += sdt / 10; /* one game hour = 10 s */
  G.time += sdt;
  if (Math.floor(before) !== Math.floor(G.clock)) G.onChange && G.onChange();
  if (G.shake > 0) G.shake -= dt;
  G.gate += clamp(G.gateTarget - G.gate, -dt * 1.5, dt * 1.5);
  heroUpdate(sdt);
  orderLine(sdt);
  for (const z of G.zombies) zombieUpdate(z, sdt);
  G.zombies = G.zombies.filter(z => z.state !== 'gone');
  fireParticles(sdt);
  footDust(sdt);
  partsUpdate(sdt);
  lifeTick(sdt);
}
/* little dust puffs kicked up behind the hero's heels */
function footDust(dt) {
  const h = G.hero;
  if (!h || h.hidden) return;
  const rate = h.anim === 'run' ? 7 : (h.atk && h.atk.kind === 'spin') ? 10 : 0;
  if (!rate || Math.random() > dt * rate) return;
  const bx = -Math.cos(h.face), by = -Math.sin(h.face);
  G.parts.push({ x: h.x + bx * 0.12 + (Math.random() - 0.5) * 0.1, y: h.y + by * 0.12 + (Math.random() - 0.5) * 0.1, z: 0.04, vx: bx * 0.35, vy: by * 0.35, vz: 0.12, life: 0, max: 0.42 + Math.random() * 0.15, c: 0, g: 0, puff: true });
}
