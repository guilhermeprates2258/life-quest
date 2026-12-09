'use strict';
/* =====================================================================
   RUINS (second scenario, half built) — a base camp of survivors in the
   forest ruins, two NPCs you can click, sheep and a little luck creature,
   and creatures from the packs (goblins, a demon, a brute) that patrol
   the ruins. The hero walks his route, fights what crosses his path and
   runs back to camp when too many come at once.
   Plus the ambient life of both maps (butterflies, crows) and the chests.
   ===================================================================== */
const CAMP = { fire: [29.9, 27.9], home: [28.9, 26.8], tents: [[31.7, 26.4, 0], [29.1, 29.9, Math.PI / 2]] };
const RU = { foes: [], npcs: [], pets: [], npcBB: [], said: {} };
const FOE_DEF = {
  goblin: { hp: 3, sp: 0.75, dmg: 5, run: 'run' },
  demon: { hp: 4, sp: 0.6, dmg: 7, run: 'run' },
  brute: { hp: 6, sp: 0.45, dmg: 10, run: 'run' },
};
function ruinsInit() {
  kingdomInit();
  RU.foes = [['goblin', 25.6, 11.4], ['goblin', 27.6, 12.0], ['goblin', 21.8, 13.4], ['demon', 16.6, 10.4], ['brute', 12.6, 20.6]]
    .map(([k, x, y], i) => ({ k, id: 'f' + i, home: [x, y], x, y, face: Math.PI, hp: FOE_DEF[k].hp, st: 'idle', t: Math.random() * 3, atkT: 1, flash: 0, dead: 0 }));
  RU.npcs = [
    { k: 'merchant', id: 'merchant', name: 'Lia, a mercadora', x: -6.75, y: 23.1, left: false, t: 0, lines: ['Quer ver minhas poções?', 'Precisa de chaves ou roupas?', 'Toque em mim e entre na loja!'] },
    { k: 'smith', id: 'smith', name: 'Bruno, o ferreiro', x: -7.35, y: 26.95, left: true, t: 0, lines: ['Quer uma arma nova?', 'Tem itens repetidos? Eu fundo!', 'Toque em mim e entre na forja!'] },
    { k: 'critter', id: 'critter', name: 'Criatura da sorte', x: 24.6, y: 22.2, left: false, t: 0, wander: true, lines: ['...!', '♪'] },
  ];
  RU.pets = [[33.6, 29.4], [34.4, 30.6], [32.8, 31.1], [35.1, 29.2]].map(([x, y], i) => ({ k: 'sheep', x, y, home: [x, y], t: i * 0.7, left: i % 2 === 0, goal: null, wait: 1 + i }));
}
const NPC_TALK = {
  merchant: [() => { found('key_bronze', 'Lia, a mercadora, deu de presente'); return 'Lia: "Achei esta chave numa caixa velha. Fica com você, eu não tenho baú nenhum."'; },
    () => 'Lia: "Troco o que sobra por comida. Volta quando a despensa estiver cheia."'],
  smith: [() => { found('sword_iron', 'Bruno, o ferreiro, forjou'); return 'Bruno: "Toma. Uma espada de ferro decente. Cuida do fio."'; },
    () => 'Bruno: "Me traz metal das ruínas e eu faço coisa melhor."'],
  critter: [() => { found('key_rust', 'A criatura da sorte largou'); return 'A criatura deixou cair uma chave enferrujada e sumiu entre as samambaias.'; },
    () => 'A criatura da sorte olha para você e não faz nada.'],
};
function talkTo(id) {
  const n = (RU.said[id] || 0); RU.said[id] = n + 1;
  const L = NPC_TALK[id]; const msg = L[Math.min(n, L.length - 1)]();
  log(msg, 'sys'); G.onToast && G.onToast(msg);
}

/* ---------------------------------------------------------------- ruins tick */
function ruinsTick(dt) {
  const h = FH; h.t += dt; G.time += dt;
  if (h.hurtT > 0) h.hurtT -= dt;
  for (const f of RU.foes) foeUpdate(f, dt);
  for (const n of RU.npcs) { n.t += dt; if (n.wander) { n.ang = (n.ang || 0) + dt * 0.4; n.x = 24.6 + Math.cos(n.ang) * 0.9; n.y = 22.2 + Math.sin(n.ang * 1.3) * 0.6; n.left = Math.cos(n.ang) < 0; } }
  for (const p of RU.pets) petUpdate(p, dt);
  if (G.hp < maxHp()) G.hp = Math.min(maxHp(), G.hp + (Math.hypot(h.x - CAMP.home[0], h.y - CAMP.home[1]) < 2.5 ? 3 : 0.4) * dt);
  peopleTick(dt);
  RU.sparkT = (RU.sparkT || 0) + dt;
  if (RU.sparkT > 1.4) { RU.sparkT = 0; const F = KG.forge; sparks(F.x1 + 0.75, F.y0 + 0.65, 0.5, 6); }
  warTick(dt);
  if (h.dead) { h.dead -= dt; h.anim = 'hurt'; if (h.dead < 1.2) h.hidden = true; if (h.dead <= 0) { h.dead = 0; h.hidden = false; h.x = CAMP.home[0]; h.y = CAMP.home[1]; h.wp = 0; h.wait = 2; G.hp = Math.round(maxHp() * 0.5); addPenalty('Reviveu no acampamento com metade da vida.'); RU.foes.forEach(f => { f.x = f.home[0]; f.y = f.home[1]; f.st = 'idle'; }); } return; }
  if (WAR.phase !== 'none') return;
  /* manual control (landscape mode): the stick walks the hero; standing still he still defends himself */
  if (PAD.on && padStep(h, dt)) return;
  /* fight or flight */
  const live = RU.foes.filter(f => !f.dead);
  const near = live.filter(f => Math.hypot(f.x - h.x, f.y - h.y) < 3);
  if (!PAD.on && !h.flee && near.length >= 3) { h.flee = true; h.fight = null; h.atk = null; log('Três criaturas de uma vez: o herói correu para o acampamento.', 'threat'); G.onToast && G.onToast('O herói fugiu para o acampamento'); }
  if (h.flee) { if (stepTo(h, CAMP.home, SPEED.run * 0.9, dt)) { h.flee = false; h.wp = 0; h.wait = 3; } return; }
  if (!h.fight) { const f = near.filter(f => Math.hypot(f.x - h.x, f.y - h.y) < 1.8)[0]; if (f) h.fight = f; }
  if (h.fight) {
    const f = h.fight;
    if (f.dead) { h.fight = null; h.atk = null; return; }
    turnTo(h, Math.atan2(f.y - h.y, f.x - h.x), dt, 10);
    if (h.atk) { const a = h.atk, pv = a.s; a.s += dt / a.dur; h.anim = 'attack'; if (pv < a.hitAt && a.s >= a.hitAt) hitFoe(f); if (a.s >= 1) h.atk = null; return; }
    if (h.hurtT > 0) { h.anim = 'hurt'; return; }
    const d = Math.hypot(f.x - h.x, f.y - h.y);
    if (d > 0.85) { stepTo(h, [f.x, f.y], SPEED.run * 0.7, dt, 0.75); return; }
    h.atk = { kind: 'attack', s: 0, dur: 0.5, hitAt: 0.45 }; return;
  }
  /* the walk through the ruins */
  if (PAD.on) { h.anim = 'idle'; return; }
  if (h.wait > 0) { h.wait -= dt; return; }
  const w = FROUTE[h.wp];
  if (stepTo(h, w, SPEED.walk * 1.25, dt)) { h.wait = w[2]; h.anim = w[2] ? (w[3] || 'idle') : 'walk'; h.wp = (h.wp + 1) % FROUTE.length; }
}
function stepTo(h, p, sp, dt, stop = 0.06) {
  const dx = p[0] - h.x, dy = p[1] - h.y, d = Math.hypot(dx, dy);
  if (d < stop) return true;
  h.anim = sp > SPEED.walk * 1.5 ? 'run' : 'walk'; turnTo(h, Math.atan2(dy, dx), dt, 12);
  const s = Math.min(d - stop * 0.5, sp * dt); h.x += dx / d * s; h.y += dy / d * s;
  return false;
}
function hitFoe(f) {
  const atk = heroStats(G.hero.spec).total.atk;
  f.flash = 0.1; f.hp -= atk >= 10 ? 2 : 1;
  G.parts.push({ x: f.x, y: f.y, z: 0.7, vx: 0, vy: 0, vz: 0, life: 0, max: 0.2, c: 0, g: 0, star: true });
  if (f.hp <= 0) {
    f.dead = 40; f.st = 'death'; f.t = 0; FH.fight = null; earn({ goblin: 4, tnt: 4, demon: 6, brute: 12 }[f.k] || 3);
    log({ goblin: 'Derrubou um goblin com tocha.', demon: 'Venceu o demônio das ruínas.', brute: 'Derrubou o brutamontes do mirante!' }[f.k], 'win');
    if (Math.random() < (f.k === 'brute' ? 0.6 : 0.2)) found(f.k === 'brute' ? (BAG.leather ? 'key_bronze' : 'leather') : 'key_rust', 'A criatura deixou para trás');
  }
}
function foeUpdate(f, dt) {
  f.t += dt; if (f.flash > 0) f.flash -= dt;
  if (f.dead) { f.dead -= dt; if (f.dead <= 0) { f.dead = 0; f.hp = FOE_DEF[f.k].hp; f.x = f.home[0]; f.y = f.home[1]; f.st = 'idle'; } return; }
  const h = FH, D = FOE_DEF[f.k], dh = Math.hypot(h.x - f.x, h.y - f.y);
  if (!h.hidden && !h.dead && dh < 2.4 && !h.flee) {
    if (dh < 0.9) { f.st = 'attack'; f.left = h.x - h.y < f.x - f.y; f.atkT -= dt; if (f.atkT <= 0) { f.atkT = 1.6; f.t = 0; ruinsHurt(Math.max(2, D.dmg - heroStats(G.hero.spec).total.def * 0.5)); } return; }
    f.st = 'run'; const s = D.sp * dt; f.x += (h.x - f.x) / dh * s; f.y += (h.y - f.y) / dh * s; f.left = h.x - h.y < f.x - f.y; return;
  }
  /* patrol around home */
  if (!f.goal || Math.hypot(f.goal[0] - f.x, f.goal[1] - f.y) < 0.08) { f.wait = (f.wait || 0) - dt; if (f.wait > 0) { f.st = 'idle'; return; } f.goal = [f.home[0] + (Math.random() - 0.5) * 3, f.home[1] + (Math.random() - 0.5) * 3]; f.wait = 1.5 + Math.random() * 2.5; }
  const dx = f.goal[0] - f.x, dy = f.goal[1] - f.y, d = Math.hypot(dx, dy), s = Math.min(d, D.sp * 0.6 * dt);
  f.x += dx / d * s; f.y += dy / d * s; f.st = 'run'; f.left = dx - dy < 0;
}
function ruinsHurt(dmg) {
  if (FH.dead) return;
  G.hp = Math.max(0, G.hp - Math.round(dmg)); FH.hurtT = 0.3;
  if (G.hp <= 0) { FH.dead = 2.6; FH.fight = null; FH.atk = null; G.deaths++; log('O herói caiu nas ruínas.', 'threat'); }
  else if (G.hp < maxHp() * 0.35) autoHeal();
  G.onChange && G.onChange();
}
function petUpdate(p, dt) {
  p.t += dt;
  if (p.wait > 0) { p.wait -= dt; p.st = 'idle'; return; }
  if (!p.goal) p.goal = [p.home[0] + (Math.random() - 0.5) * 2.2, p.home[1] + (Math.random() - 0.5) * 2.2];
  const dx = p.goal[0] - p.x, dy = p.goal[1] - p.y, d = Math.hypot(dx, dy);
  if (d < 0.05) { p.goal = null; p.wait = 2 + Math.random() * 5; return; }
  const s = Math.min(d, 0.5 * dt); p.x += dx / d * s; p.y += dy / d * s; p.st = 'run'; p.left = dx - dy < 0;
}

/* ---------------------------------------------------------------- drawing: actors, chests, ambient life */
function actorFrame(k, anim, t, fps = 8, once = false) {
  const A = ATLAS['act_' + k].px.sh, a = A.anims[anim] || A.anims.idle;
  let i = Math.floor(t * fps); i = once ? Math.min(i, a[1] - 1) : i % a[1];
  return a[0] * A.cols + i;
}
function blitActor(rb, cam, k, anim, t, left, x, y, flash) {
  const P = ATLAS['act_' + k]; if (!P) return null;
  const bb = blitHero(rb, cam, P.px, actorFrame(k, anim, t, anim === 'death' ? 7 : 8, anim === 'death'), !!left, x, y);
  if (bb && flash > 0) for (let Y = bb[1]; Y <= bb[3]; Y++) for (let X = bb[0]; X <= bb[2]; X++) { const i = Y * rb.w + X; if (rb.part[i] === 90000 && rb.col[i]) rb.col[i] = packHex('#fff4e0'); }
  return bb;
}
/* the base chests where spare items are kept (one per base) */
const STASHES = [{ scene: 'city', x: 29.3, y: 4.2 }, { scene: 'forest', x: 28.1, y: 28.7 }];
const CHEST_SH = { cw: 16, ch: 16, cols: 4, ax: 8, ay: 14, aw: () => 64 };
const CHEST_F = { comum: 0, lendario: 1, raro: 2, unico: 3 };
function drawField(rb, cam, now) {
  let bb = null; const U = (b) => { if (b) bb = bb ? [Math.min(bb[0], b[0]), Math.min(bb[1], b[1]), Math.max(bb[2], b[2]), Math.max(bb[3], b[3])] : b; };
  if (SCENE === 'city') {
    RU.cityBB = [];
    if (ATLAS.chest) {
      ATLAS.chest.px.sh = CHEST_SH;
      for (const c of CHESTS) { if (c.hidden && !c.found) continue; if (c.open && c.openT > 1.2) continue; const b = blitHero(rb, cam, ATLAS.chest.px, CHEST_F[c.r], false, c.x, c.y); if (b) { U(b); if (!c.open) RU.cityBB.push({ id: c.id, kind: 'chest', bb: b }); } }
      for (const c of STASHES) if (c.scene === 'city') { const b = blitHero(rb, cam, ATLAS.chest.px, 3, false, c.x, c.y); if (b) { U(b); RU.cityBB.push({ id: 'stash', kind: 'stash', bb: b }); } }
    }
  } else if (SCENE === 'smithy') {
    drawSmithy(rb, cam, now, U);
  } else {
    RU.npcBB = [];
    drawKingdom(rb, cam, now, U);
    for (const f of RU.foes) {
      if (f.dead && (f.k === 'goblin' ? f.dead < 39.4 : f.dead < 38.5)) continue;
      const anim = f.dead ? (ACTORS[f.k].anims.death ? 'death' : 'idle') : f.st;
      U(blitActor(rb, cam, f.k, anim, f.t, f.left, f.x, f.y, f.flash));
    }
    for (const n of RU.npcs) { const b = blitActor(rb, cam, n.k, n.wander ? 'run' : 'idle', n.t, n.left, n.x, n.y); if (b) { RU.npcBB.push({ id: n.id, name: n.name, bb: b }); RU.talkers.push({ id: n.id, bb: b, text: talkLine(n, G.time) }); U(b); } }
    for (const c of STASHES) if (c.scene === 'forest') { ATLAS.chest.px.sh = CHEST_SH; const b = blitHero(rb, cam, ATLAS.chest.px, 3, false, c.x, c.y); if (b) { RU.npcBB.push({ id: 'stash', bb: b }); U(b); } }
    for (const p of RU.pets) U(blitActor(rb, cam, p.k, p.st === 'run' ? 'run' : 'idle', p.t, p.left, p.x, p.y));
    if (FIRE_SPR.ready) U(blitFire(rb, cam, CAMP.fire[0], CAMP.fire[1], Math.floor((now || 0) / 95) % FIRE_SPR.n));
  }
  U(drawAmbient(rb, cam, now));
  return bb;
}
/* butterflies over the grass, crows circling high over the city */
const AMB = { flies: [], crows: [] };
function ambientInit() {
  if (SCENE === 'smithy') { AMB.flies = []; AMB.crows = []; return; }
  const spots = SCENE === 'city' ? [[31.6, 10.3], [29, 4.4], [26.5, 16.5], [32, 18], [-8, 14], [3, 22]] : [[24, 22], [19, 17], [12, 24], [30, 19], [16, 9], [33, 30]];
  AMB.flies = spots.flatMap(([x, y], i) => [0, 1].map(j => ({ x, y, home: [x, y], ph: i * 1.7 + j * 2.3, c: ['#f2c94c', '#ffffff', '#e8833a', '#9ad1f0'][(i + j) % 4] })));
  AMB.crows = SCENE === 'city' ? [0, 1, 2, 3].map(i => ({ ph: i * 0.45, r: 5 + i * 0.6 })) : [];
}
function drawAmbient(rb, cam, now) {
  const t = (now || 0) / 1000; let bb = null;
  const dot = (x, y, c) => { if (x < 0 || y < 0 || x >= rb.w || y >= rb.h) return; const i = y * rb.w + x; rb.col[i] = c; bb = bb ? [Math.min(bb[0], x), Math.min(bb[1], y), Math.max(bb[2], x), Math.max(bb[3], y)] : [x, y, x, y]; };
  const dark = ambientAt(G.clock)[0] < 0.6;
  if (!dark) for (const f of AMB.flies) {
    const a = t * 0.7 + f.ph, x = f.home[0] + Math.sin(a) * 0.9 + Math.sin(a * 2.3) * 0.3, y = f.home[1] + Math.cos(a * 0.8) * 0.7, z = 0.45 + Math.sin(a * 3) * 0.15;
    const [px, py, d] = proj(cam, x, y, z); const X = Math.round(px), Y = Math.round(py);
    const i = Y * rb.w + X; if (X < 1 || Y < 1 || X >= rb.w - 1 || Y >= rb.h - 1 || rb.dep[i] > d + 0.05) continue;
    const c = packHex(f.c), open = Math.floor(t * 9 + f.ph * 5) % 2;
    dot(X, Y, packHex('#2a2018')); if (open) { dot(X - 1, Y - 1, c); dot(X + 1, Y - 1, c); } else { dot(X - 1, Y, c); dot(X + 1, Y, c); }
  }
  const crow = packHex('#1c1a22');
  for (const k of AMB.crows) {
    const a = t * 0.18 + k.ph, x = 12 + Math.cos(a) * k.r, y = 4 + Math.sin(a) * k.r * 0.8;
    const [px, py] = proj(cam, x, y, 7 + Math.sin(a * 3) * 0.3); const X = Math.round(px), Y = Math.round(py), fl = Math.floor(t * 6 + k.ph * 4) % 2;
    dot(X, Y, crow); dot(X - 1, Y - fl, crow); dot(X + 1, Y - fl, crow); dot(X - 2, Y - 1 + fl, crow); dot(X + 2, Y - 1 + fl, crow);
  }
  return bb;
}
