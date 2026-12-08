'use strict';
/* =====================================================================
   LIFE IN THE FIELD — what happens between hordes:
   wild zombies wander the streets, the hero fights one or two and runs
   from a crowd, finds things while looting (keys among them), stumbles
   on hidden chests, and when he falls he gets back up with a small,
   healthy penalty for the player.
   ===================================================================== */
const FIELD = { spawnT: 6, scanT: 0, wildMax: 4 };
const WILD_PTS = [[3, 7.6], [8.5, 8.4], [17.5, 7.4], [19.8, 8.6], [13.6, 1.5], [14.4, -6], [13.6, 13], [14.4, 19], [10.5, 0.5], [19, 12], [-3, 8.3], [6.2, 10.6]];
const PENALTIES = ['Faça 10 minutos de exercício a mais hoje.', 'Beba 1 litro de água a mais hoje.', 'Caminhe 10 minutos ao ar livre hoje.', 'Faça 5 minutos de alongamento antes de dormir.', 'Durma 30 minutos mais cedo hoje.', 'Coma uma fruta a mais hoje.'];
G.hp = 0; G.penalties = []; G.onFind = null; G.onPenalty = null; G.deaths = 0;

/* the hero's strength follows the person's real constancy (window.LQ_LIFE.life, 0..100, last 7 days): a constant
   week keeps full HP, an empty one leaves half — never dead, never reset (src/domain/ladder.ts gameMaxHp) */
const lifeFactor = () => { const L = window.LQ_LIFE; return L && typeof L.life === 'number' ? 0.5 + Math.max(0, Math.min(100, L.life)) / 200 : 1; };
const maxHp = () => Math.max(1, Math.round(heroStats(G.hero.spec).total.hp * lifeFactor()));
const inYardP = (x, y) => x > YARD.x0 - 0.4 && x < YARD.x1 && y > YARD.y0 && y < YARD.y1;
const wildZ = () => G.zombies.filter(z => z.wild && z.state !== 'fall' && z.state !== 'gone');

/* low on life: the hero drinks or eats the best thing he carries */
function autoHeal() { const id = USE_ORDER.find(k => BAG[k]); if (!id) return; takeItem(id); G.hp = Math.min(maxHp(), G.hp + ITEM[id].st.hp); log('Usou ' + ITEM[id].name.toLowerCase() + ' (+' + ITEM[id].st.hp + ' de vida).', 'sys'); }
G.coins = 60;
function earn(n, why) { G.coins += n; if (why) log(why + ' (+' + n + ' moedas).', 'sys'); G.onCoins && G.onCoins(); }
/* ---------------------------------------------------------------- finds */
function found(id, how) {
  const where = giveItem(id);
  const it = ITEM[id];
  log(how + ': ' + it.name + ' (' + RARITY[it.r].label + ')' + (where === 'stash' ? ' — mochila cheia, foi para o baú da base.' : '.'), 'find');
  G.onFind && G.onFind(id, how);
}
function rollRarity(luck) { const r = Math.random() * 100 - luck; return r < 4 ? 'lendario' : r < 30 ? 'raro' : 'comum'; }
function lootRoll(where) {
  const per = heroStats(G.hero.spec).total.per;
  if (Math.random() > 0.22 + per * 0.012) { if (Math.random() < 0.5) earn(3 + Math.floor(Math.random() * 6), 'Achou moedas ' + where); return; }
  if (Math.random() < 0.32) { const r = rollRarity(per * 0.6); found(r === 'lendario' && Math.random() < 0.6 ? 'key_bronze' : KEY_FOR[r], 'Seu herói achou uma chave ' + where); return; }
  if (Math.random() < 0.3) { found('bandage', 'Seu herói achou ' + where); return; }
  const r = rollRarity(per * 0.4);
  const pool = ITEM_LIST.filter(it => it.r === r && EQUIP_SLOTS.includes(it.slot) && !BAG[it.id] && !it.reward);
  if (pool.length) found(pool[Math.floor(Math.random() * pool.length)].id, 'Seu herói encontrou um item ' + where);
}

/* ---------------------------------------------------------------- chests: hidden ones are invisible until the hero bumps into them */
const CHESTS = [
  { id: 'c1', x: 10.3, y: 0.2, r: 'comum', reward: 'scarf', hidden: true, where: 'no estacionamento do mercado' },
  { id: 'c2', x: 5.25, y: 11.6, r: 'raro', reward: 'revolver', hidden: true, where: 'no beco atrás do hospital' },
  { id: 'c3', x: 21.2, y: 13.4, r: 'comum', reward: 'cargo', hidden: true, where: 'atrás do posto' },
  { id: 'c4', x: -4.2, y: 9.2, r: 'raro', reward: 'trailpack', hidden: true, where: 'perto da Zona Segura' },
  { id: 'c5', x: 22.8, y: 11.0, r: 'lendario', reward: 'plate', hidden: true, where: 'debaixo do carro do terreno' },
  { id: 'u1', x: 12.15, y: 20.6, r: 'unico', reward: 'oldwatch', hidden: false, key: 'key_gold', where: 'no fim da rua do hospital' },
];
ITEM_LIST.push({ id: 'oldwatch', slot: 'acc', r: 'unico', name: 'Relógio do Avô', look: null, reward: true, st: { agi: 3, per: 3, hp: 10 }, d: 'Parou às 7h12 do primeiro dia. Quem o carrega nunca perde a hora de voltar.' });
ITEM.oldwatch = ITEM_LIST[ITEM_LIST.length - 1]; ICON_IDX.oldwatch = ICON_IDX.watch;
const EXPLORE = { MARKET: [[10.3, 0.2], [7.2, -0.6], [11.4, 2.2]], HOSPITAL: [[5.25, 11.6], [12.15, 20.6], [12.3, 17.6]], WRECK: [[21.2, 13.4], [22.8, 11.0], [20.4, 10.9]], BASE_VIEW: [[-4.2, 9.2], [-3.6, 6.2]] };
function chestKey(c) { return c.key || KEY_FOR[c.r]; }
function exploreTarget(at) {
  /* a found chest he can now open wins; otherwise a random corner near where he loots */
  const open = CHESTS.find(c => !c.open && (c.found || !c.hidden) && BAG[chestKey(c)] && EXPLORE[at] && EXPLORE[at].some(p => Math.hypot(p[0] - c.x, p[1] - c.y) < 0.1));
  if (open) return [open.x, open.y];
  const L = EXPLORE[at]; return L && Math.random() < 0.5 ? L[Math.floor(Math.random() * L.length)] : null;
}
function chestCheck() {
  const h = G.hero; if (h.hidden) return;
  for (const c of CHESTS) {
    if (c.open || Math.hypot(h.x - c.x, h.y - c.y) > 0.6) continue;
    const k = chestKey(c);
    if (!c.found) { c.found = true; if (c.hidden) log('Seu herói esbarrou num baú escondido ' + c.where + '!', 'find'); }
    if (BAG[k]) {
      takeItem(k); c.open = true; c.openT = 0;
      G.parts.push({ x: c.x, y: c.y, z: 0.4, vx: 0, vy: 0, vz: 0, life: 0, max: 0.4, c: 0, g: 0, star: true }); sparks(c.x, c.y, 0.3, 10);
      found(c.reward, 'Baú ' + RARITY[c.r].label.toLowerCase() + ' aberto com a ' + ITEM[k].name.toLowerCase());
    } else if (!c.warned) { c.warned = true; log('O baú está trancado: precisa de ' + ITEM[k].name.toLowerCase() + '.', 'sys'); G.onToast && G.onToast('Baú trancado: precisa de ' + ITEM[k].name.toLowerCase()); }
  }
}

/* ---------------------------------------------------------------- wild zombies */
function spawnWild() {
  const h = G.hero;
  const pts = WILD_PTS.filter(p => Math.hypot(p[0] - h.x, p[1] - h.y) > 6);
  const p = pts[Math.floor(Math.random() * pts.length)]; if (!p) return;
  const n = Math.random() < 0.3 ? 3 : 1;   /* sometimes a small pack: the hero should run from that */
  for (let i = 0; i < n && wildZ().length < FIELD.wildMax + 2; i++) {
    G.zombies.push({ id: ZID++, wild: true, home: p, x: p[0] + (Math.random() - 0.5) * 1.2, y: p[1] + (Math.random() - 0.5) * 1.2, face: Math.random() * TAU, t: Math.random() * 3, hp: 2 + (Math.random() < 0.3 ? 1 : 0), state: 'walk', speed: 0.42 + Math.random() * 0.1, flash: 0, atkT: 1,
      spec: { zombie: true, variant: ZID % 3, skin: 0, hairColor: [0, 1, 5][ZID % 3], scale: 1, bulk: 1 + (ZID % 3 === 2 ? 0.12 : 0) } });
  }
}
function wildUpdate(z, dt) {
  z.t += dt; if (z.flash > 0) z.flash -= dt;
  if (z.state === 'fall') { z.fs += dt / 0.45; if (z.fs >= 1) { z.state = 'gone'; dust(z); } return; }
  if (z.state === 'hit') { z.ht -= dt; if (z.kb > 0) { const k = Math.min(z.kb, dt * 1.6); z.x += z.kx * k; z.y += z.ky * k; z.kb -= k; } if (z.ht <= 0) z.state = 'walk'; return; }
  const h = G.hero, dh = Math.hypot(h.x - z.x, h.y - z.y);
  const sees = !h.hidden && !G.dying && dh < 3.4 && !inYardP(h.x, h.y);
  if (sees && dh < 0.8) {
    z.state = 'engage'; turnTo(z, Math.atan2(h.y - z.y, h.x - z.x), dt, 5);
    z.atkT -= dt; if (z.atkT <= 0) { z.atkT = 1.5; hurtHero(Math.max(2, 9 - heroStats(h.spec).total.def * 0.5)); }
    return;
  }
  let tx, ty, sp = z.speed;
  if (sees) { tx = h.x; ty = h.y; sp = z.speed * 1.7; }
  else { if (!z.goal || Math.hypot(z.goal[0] - z.x, z.goal[1] - z.y) < 0.1) z.goal = [z.home[0] + (Math.random() - 0.5) * 3.2, z.home[1] + (Math.random() - 0.5) * 3.2]; tx = z.goal[0]; ty = z.goal[1]; }
  if (tx > 23.4) tx = 23.4;                        /* the barricade keeps them out of the yard */
  const dx = tx - z.x, dy = ty - z.y, d = Math.hypot(dx, dy);
  z.state = 'walk';
  if (d > 0.05) { const st = Math.min(d, sp * dt); z.x += dx / d * st; z.y += dy / d * st; turnTo(z, Math.atan2(dy, dx), dt, 4); }
}

/* ---------------------------------------------------------------- the hero in the field: fight one, run from many */
function hurtHero(dmg) {
  if (G.dying) return;
  G.hp = Math.max(0, G.hp - Math.round(dmg)); G.hero.hurtT = 0.3;
  G.onChange && G.onChange();
  if (G.hp <= 0) heroDown();
  else if (G.hp < maxHp() * 0.35) autoHeal();
}
function heroDown() {
  const h = G.hero;
  G.dying = 2.6; G.deaths++; h.fight = null; h.flee = false; h.atk = null; h.q = []; h.cur = null;
  log('O herói caiu em combate.', 'threat');
}
function revive() {
  const h = G.hero;
  G.dying = 0; G.hp = Math.round(maxHp() * 0.5);
  h.hidden = false; h.x = NODES.PORCH[0]; h.y = NODES.PORCH[1]; h.face = Math.PI / 2; h.q = []; h.cur = null;
  G.zombies = G.zombies.filter(z => !z.wild || Math.hypot(z.x - 24, z.y - 8) > 6);
  addPenalty('Reviveu no refúgio com metade da vida.');
}
function addPenalty(lead) {
  const text = PENALTIES[(G.deaths * 3 + Math.floor(Math.random() * 2)) % PENALTIES.length];
  G.penalties.unshift({ text, done: false, t: fmtClock(G.clock) });
  log(lead + ' Penalidade para você: ' + text, 'threat');
  G.onPenalty && G.onPenalty(text);
  G.onChange && G.onChange();
}
function fieldUpdate(h, dt) {
  if (h.hurtT > 0) h.hurtT -= dt;
  if (G.dying) { G.dying -= dt; h.anim = 'hurt'; if (G.dying < 1.2) h.hidden = true; if (G.dying <= 0) revive(); return true; }
  if (G.threat.phase !== 'none' || h.hidden) { h.fight = null; return false; }
  /* scan for zombies a few times a second */
  FIELD.scanT -= dt;
  if (FIELD.scanT <= 0 && !h.flee) {
    FIELD.scanT = 0.25;
    const near = wildZ().filter(z => Math.hypot(z.x - h.x, z.y - h.y) < 3.2 && !inYardP(h.x, h.y));
    const atk = heroStats(h.spec).total.atk, fleeAt = atk >= 14 ? 4 : 3;
    if (near.length >= fleeAt) {
      h.flee = true; h.fight = null; h.atk = null;
      log('Viu ' + near.length + ' zumbis juntos e correu para o refúgio.', 'threat'); G.onToast && G.onToast('Muitos zumbis: o herói fugiu');
      h.q = [{ k: 'go', to: 'GATE_IN', run: true }, { k: 'call', fn: () => { h.flee = false; log('Chegou ao refúgio e trancou o portão por um tempo.'); } }, { k: 'wait', dur: 4 }];
      h.cur = null; return false;
    }
    if (!h.fight) { const z = near.filter(z => Math.hypot(z.x - h.x, z.y - h.y) < 1.7).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0]; if (z) { h.fight = z.id; log('Um zumbi cruzou o caminho. O herói parou para lutar.'); } }
  }
  if (!h.fight) return false;
  const z = zById(h.fight);
  if (!z || z.state === 'fall' || z.state === 'gone') { h.fight = null; h.atk = null; return false; }
  const d = Math.hypot(z.x - h.x, z.y - h.y);
  turnTo(h, Math.atan2(z.y - h.y, z.x - h.x), dt, 10);
  if (h.atk) {
    const a = h.atk, prev = a.s; a.s += dt / a.dur; h.anim = 'attack';
    if (prev < a.hitAt && a.s >= a.hitAt) hitWild(z);
    if (a.s >= 1) h.atk = null;
    return true;
  }
  if (h.hurtT > 0) { h.anim = 'hurt'; return true; }
  if (d > 0.78) { const st = Math.min(d - 0.7, SPEED.run * 0.7 * dt); h.x += (z.x - h.x) / d * st; h.y += (z.y - h.y) / d * st; h.anim = 'run'; return true; }
  h.atk = { kind: 'attack', s: 0, dur: 0.56 - Math.min(0.15, heroStats(h.spec).total.agi * 0.008), hitAt: 0.47 };
  return true;
}
function hitWild(z) {
  const h = G.hero, atk = heroStats(h.spec).total.atk;
  G.hitPause = 0.04;
  z.flash = 0.09; z.state = 'hit'; z.ht = 0.25; z.kb = 0.2; const d = Math.hypot(z.x - h.x, z.y - h.y) || 1; z.kx = (z.x - h.x) / d; z.ky = (z.y - h.y) / d;
  sparks(z.x, z.y, 1.0, 6);
  z.hp -= atk >= 10 ? 2 : 1;
  if (z.hp <= 0) {
    z.state = 'fall'; z.fs = 0; h.fight = null; log('Derrubou o zumbi.'); earn(2);
    const r = Math.random();
    if (r < 0.08) found('key_rust', 'O zumbi deixou cair uma chave');
    else if (r < 0.2) found('bandage', 'O zumbi carregava');
  }
}

/* ---------------------------------------------------------------- tick */
function lifeTick(dt) {
  if (G.hero && !G.dying) {
    const h = G.hero, mx = maxHp();
    if (G.hp > mx) G.hp = mx;
    const regen = h.hidden ? 4 : inYardP(h.x, h.y) && !h.fight ? 0.8 : 0;
    if (regen && G.hp < mx) { const before = Math.floor(G.hp); G.hp = Math.min(mx, G.hp + regen * dt); if (Math.floor(G.hp) !== before && Math.floor(G.hp) % 5 === 0) G.onChange && G.onChange(); }
  }
  for (const c of CHESTS) if (c.open && c.openT !== undefined) c.openT += dt;
  if (G.threat.phase !== 'none') return;
  const c = ((G.clock % 24) + 24) % 24;
  FIELD.spawnT -= dt;
  if (FIELD.spawnT <= 0) { FIELD.spawnT = 14 + Math.random() * 16; if (c > 6 && c < 20.5 && wildZ().length < FIELD.wildMax) spawnWild(); }
  chestCheck();
}
