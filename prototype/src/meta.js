'use strict';
/* =====================================================================
   META — what the app adds around the world:
   - saving the game (inventory, gold spent, chests, shop, infusions, scenario) on the server;
   - the arrival: black screen, the scenario's name typed letter by letter, the hero falling into the world,
     and a short presentation on the first visit (why and how to evolve, what the world has);
   - the menu (week, scenarios, map with its people and shops, diary, credits);
   - scenarios: one change a week, two more locked "em breve";
   - the shops' stock, renewed every 8 hours, and the smith's infusions;
   - finds: what the hero found while the person was away (from the server) and chests found while the
     person is watching (shown on screen, opened with a key or kept in the bag).
   Without the app (the standalone prototype) everything still works, it is just not saved.
   ===================================================================== */
const META = { last: '', claimed: [], introSeen: false, sceneAt: 0, openedAt: 0, shop: null, liveT: 0, liveN: 0, base: 60, busy: false };
const SCENES = [
  { id: 'city', name: 'Apocalipse Zumbi', sub: 'A cidade e o refúgio', blurb: 'O herói vive sozinho no refúgio. A horda chega no fim da semana.' },
  { id: 'forest', name: 'Reino das Ruínas', sub: 'O reino, a forja e a guerra goblin', blurb: 'Mercado, forja, soldados em treino e a guerra contra a aldeia goblin.' },
  { id: 'soon1', locked: true },
  { id: 'soon2', locked: true },
];
const SCENE_DAYS = 7;
const SHOP_MS = 8 * 3600 * 1000;
const sceneOf = id => SCENES.find(s => s.id === id) || SCENES[0];

/* ---------------------------------------------------------------- items the app adds */
ITEM_LIST.push({ id: 'chest_box', slot: 'use', r: 'raro', name: 'Baú trancado', d: 'Achado pelo herói. Abre com qualquer chave: quanto melhor a chave, melhor o que sai.' });
ITEM.chest_box = ITEM_LIST[ITEM_LIST.length - 1];

/* ---------------------------------------------------------------- saving */
function metaState() {
  const sp = G.hero.spec, equip = {};
  for (const k of EQUIP_SLOTS) equip[k] = sp[k] || null;
  return {
    v: 1, bag: BAG, stash: STASH, equip, seen: [...SEEN].slice(-200),
    coins: G.coins - META.base,
    chests: CHESTS.filter(c => c.open || c.found).map(c => c.id + (c.open ? ':o' : ':f')),
    shop: META.shop, inf: INFUSE, introSeen: META.introSeen, scene: SCENE === 'smithy' ? 'forest' : SCENE, sceneAt: META.sceneAt, openedAt: META.openedAt, demo: !!META.demoSeeded, gob: META.gob || {},
  };
}
function metaLoad(S) {
  if (!S || S.v !== 1) return;
  const fill = (dst, src) => { for (const k of Object.keys(dst)) delete dst[k]; for (const [k, n] of Object.entries(src || {})) if ((ITEM[k] || upgradedItem(k)) && n > 0) dst[k] = Math.min(99, n | 0); };
  fill(BAG, S.bag); fill(STASH, S.stash);
  for (const id of S.seen || []) SEEN.add(id);
  const sp = G.hero.spec;
  for (const k of EQUIP_SLOTS) if (S.equip && k in S.equip) { const id = S.equip[k]; sp[k] = id && ITEM[id] && (BAG[id] || id === 'tee') ? id : (k === 'body' ? 'tee' : null); }
  G.coins = Math.max(0, META.base + (S.coins | 0));
  for (const t of S.chests || []) { const [id, st] = t.split(':'), c = CHESTS.find(c => c.id === id); if (c) { c.found = true; if (st === 'o') { c.open = true; c.openT = 9; } } }
  META.shop = S.shop || null; Object.assign(INFUSE, S.inf || {});
  META.introSeen = !!S.introSeen; META.sceneAt = S.sceneAt || 0; META.openedAt = S.openedAt || 0; META.demoSeeded = !!S.demo; META.gob = S.gob || {};
}
function metaSave(force) {
  if (!window.LQ_LIFE) return;
  const body = JSON.stringify({ state: metaState(), claimed: META.claimed });
  if (!force && body === META.last) return;
  META.last = body;
  const claimed = META.claimed.slice();
  try {
    fetch('/api/jogo/estado', { method: 'POST', headers: { 'content-type': 'application/json' }, body, credentials: 'same-origin', keepalive: body.length < 60000 })
      .then(r => { if (r.ok) META.claimed = META.claimed.filter(id => !claimed.includes(id)); })
      .catch(() => { META.last = ''; });
  } catch (e) { META.last = ''; }
}

/* ---------------------------------------------------------------- boot */
function metaBoot() {
  const L = window.LQ_LIFE || null;
  META.base = 60 + Math.floor(((L && L.xp) || 0) / 2);
  if (L && L.state) metaLoad(L.state);
  const credits = $('creditsSrc'); if (credits) $('credits').innerHTML = credits.innerHTML;
  menuInit();
  heroTitle();
  /* what the hero found while the person was away */
  if (L && Array.isArray(L.finds) && L.finds.length) {
    const got = { bau: 0, chave: 0 };
    for (const f of L.finds) {
      if (f.kind === 'bau') { giveItem('chest_box'); got.bau++; }
      else { const r = hashStr(f.id) % 100; giveItem(r < 6 ? 'key_gold' : r < 30 ? 'key_bronze' : 'key_rust'); got.chave++; }
      META.claimed.push(f.id);
    }
    const what = [got.bau && (got.bau > 1 ? got.bau + ' baús' : 'um baú'), got.chave && (got.chave > 1 ? got.chave + ' chaves' : 'uma chave')].filter(Boolean).join(' e ');
    log('Enquanto você estava fora, o herói achou ' + what + '. Está tudo no inventário.', 'find');
    META.news = 'Enquanto você estava fora: ' + what;
    metaSave(true);
  }
  if (L && L.searching === false) {
    log('Você ficou ' + (L.awayDays || 2) + ' dias fora e o herói parou de procurar. Agora que você voltou, ele volta a explorar.', 'sys');
  }
  /* the scenario the person chose; then the arrival */
  const want = L && L.state && L.state.scene;
  const quiet = META.introSeen && META.openedAt && Date.now() - META.openedAt < 6 * 3600 * 1000;
  META.openedAt = Date.now();
  /* the portal only when the hero changes scenario, and on the very first arrival (owner, 2026-12-08, part 7):
     coming back to the world finds the hero where it was */
  const first = !META.introSeen;
  if (want === 'forest') { META.loadArrive = { intro: first, title: !quiet, portal: first }; setScene('forest').then(() => {}); }
  else arrive('city', { intro: first, title: !quiet, portal: first });
  updateStatus();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') metaSave(); });
  window.addEventListener('pagehide', () => metaSave());
}
function metaTick(dt) {
  META.saveT = (META.saveT || 0) + dt;
  if (META.saveT > 10) { META.saveT = 0; metaSave(); }
  liveFindTick(dt);
}
const hashStr = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; };
function heroTitle() {
  const sc = sceneOf(SCENE === 'smithy' ? 'forest' : SCENE), L = window.LQ_LIFE;
  $('sceneTitle').textContent = sc.name;
  $('sceneSub').textContent = L && typeof L.level === 'number' ? 'Nível ' + L.level : sc.sub;
}

/* ---------------------------------------------------------------- the arrival */
const CINE = { on: false };
function typeOut(el, text, ms) {
  return new Promise(res => { el.textContent = ''; let i = 0; const t = setInterval(() => { el.textContent = text.slice(0, ++i); if (i >= text.length) { clearInterval(t); res(); } }, ms); });
}
const wait = ms => new Promise(r => setTimeout(r, ms));
async function arrive(name, o = {}) {
  if (CINE.on) return; CINE.on = true;
  const sc = sceneOf(name), cine = $('cine'), reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  heroTitle();
  /* the hero is not in the world yet: it arrives through the portal once the title is gone (owner, 2026-12-08) */
  const portal = o.portal !== false;
  { const h0 = curHero(); if (h0) { h0.arriving = portal; if (!portal) { h0.hidden = false; h0.dropY = 0; } } }
  if (o.title !== false) {
    cine.hidden = false; cine.classList.remove('out');
    $('cineSub').textContent = '';
    await typeOut($('cineTitle'), sc.name.toUpperCase(), reduce ? 0 : 85);
    await typeOut($('cineSub'), sc.sub, reduce ? 0 : 28);
    await wait(reduce ? 300 : 900);
    cine.classList.add('out');
    await wait(reduce ? 50 : 650);
    cine.hidden = true; cine.classList.remove('out');
  }
  if (portal) dropHero(); else { A.manual = false; followBtn(); }
  CINE.on = false;
  if (META.news) { const n = META.news; META.news = ''; setTimeout(() => showToast(n), 900); }
  if (o.intro) setTimeout(() => tutorial(), reduce ? 200 : 2600);
}
/* the arrival (owner, 2026-12-08): once the black title is gone, a portal opens in the sky above the landing spot, the
   hero falls through it and lands in a puff of dust, and the portal closes. With reduced
   motion, the hero simply drops in. */
const DROP_FROM = 120;
function dropHero() {
  const h = curHero(); if (!h) return;
  A.manual = false; followBtn();
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce) { h.arriving = true; h.dropY = 0; G.skyPortal = { t: 0, phase: 'open', s: 0 }; return; }
  h.arriving = false; h.hidden = false; h.dropY = DROP_FROM; h.dropV = 0;
}
function portalTick(dt) {
  const P = G.skyPortal; if (!P) return;
  P.t += dt;
  if (P.phase === 'open') {
    P.s = Math.min(1, P.t / 0.7); P.s = 1 - (1 - P.s) * (1 - P.s);
    if (P.t >= 0.85) { const h = curHero(); if (h) { h.arriving = false; h.hidden = false; h.dropY = DROP_FROM; h.dropV = 0; } P.phase = 'fall'; P.t = 0; }
  } else if (P.phase === 'close') {
    P.s = Math.max(0, 1 - P.t / 0.5);
    if (P.s <= 0) G.skyPortal = null;
  }
}
function dropTick(dt) {
  if (SCENE !== 'city' && G.shake > 0) G.shake -= dt;
  portalTick(dt);
  const h = curHero(); if (!h || !h.dropY) return;
  h.dropV += 900 * dt; h.dropY -= h.dropV * dt; h.anim = 'jump';
  if (h.dropY <= 0) {
    h.dropY = 0; h.dropV = 0; h.anim = 'idle';
    if (G.skyPortal) { G.skyPortal.phase = 'close'; G.skyPortal.t = 0; }
    G.shake = 0.35;
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; G.parts.push({ x: h.x + Math.cos(a) * 0.1, y: h.y + Math.sin(a) * 0.1, z: 0.05, vx: Math.cos(a) * 0.9, vy: Math.sin(a) * 0.9, vz: 0.3 + Math.random() * 0.3, life: 0, max: 0.6 + Math.random() * 0.3, c: pcol(['#8a8790', '#a6a3ab', '#6f6c76'][i % 3]), g: 0.4, dust: true }); }
  }
}

/* ---------------------------------------------------------------- the short presentation */
function tutorialSteps() {
  const L = window.LQ_LIFE, name = (G.hero.spec.name || 'Seu herói'), city = SCENE === 'city';
  return [
    { t: 'Cheguei. Eu sou ' + name + ', e este mundo anda no ritmo da sua vida real: eu sobrevivo com o que você faz de verdade.' },
    { t: 'Minha vida aqui é a sua constância. Cada ação do dia que você marca no app (a água, o passo da meta) me mantém forte. Dias parados me deixam mais fraco, nunca morto: é só voltar.' },
    { t: (city ? 'A horda testa o portão' : 'Os goblins testam o reino') + ' sempre que você chega. Com 70% das sessões da semana feitas até hoje, a gente segura.' },
    { t: 'Como evoluir: cada passo dá XP. Cumprir a meta da semana, fazer a autoavaliação do mês, bater um marco e chegar na meta do ano dão bônus grandes. Metade do XP vira moedas para a loja.' },
    { t: 'Enquanto você vive a sua vida, eu exploro e acho chaves e baús. Se você ficar 2 dias sem abrir o app, eu paro de procurar.' },
    { t: 'Arraste para olhar a cidade e toque em mim para abrir o inventário.', hint: true },
    { t: 'No Menu ficam a semana, os cenários, o mapa com as lojas e o meu diário. ' + (L && L.planned === false ? 'Agora monte o seu plano: é ele que me dá força.' : 'Bora.') },
  ];
}
function tutorial() {
  const box = $('tut'), steps = tutorialSteps(); let i = 0;
  const show = () => {
    const s = steps[i];
    $('tutWho').textContent = G.hero.spec.name || 'Seu herói';
    $('tutText').textContent = s.t;
    $('tutN').textContent = (i + 1) + ' de ' + steps.length;
    $('tutNext').textContent = i === steps.length - 1 ? 'Entendi' : 'Continuar';
    $('hint').classList.toggle('show', !!s.hint);
    box.hidden = false;
    $('tutNext').focus({ preventScroll: true });
  };
  const end = () => { box.hidden = true; $('hint').classList.remove('show'); META.introSeen = true; metaSave(true); };
  $('tutNext').onclick = () => { i++; if (i >= steps.length) end(); else show(); };
  $('tutSkip').onclick = end;
  /* seen once it is shown: leaving the world in the middle of it must not bring it back on every visit (owner,
     2026-12-08). The Menu keeps "ver a apresentação de novo". */
  if (!META.introSeen) { META.introSeen = true; metaSave(true); }
  show();
}

/* ---------------------------------------------------------------- the menu */
function menuInit() {
  const m = $('menu');
  $('menuBtn').addEventListener('click', () => openMenu());
  $('menuClose').addEventListener('click', closeMenu);
  m.querySelectorAll('[data-mt]').forEach(b => b.addEventListener('click', () => menuTab(b.dataset.mt)));
  $('tutAgain').addEventListener('click', () => { closeMenu(); tutorial(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.hidden) closeMenu(); });
}
function openMenu(tab) {
  if (A.open) closeEquip();
  closeModal();
  $('menu').hidden = false;
  menuTab(tab || META.tab || 'semana');
  updateWeek();
}
function closeMenu() { $('menu').hidden = true; $('menuBtn').focus({ preventScroll: true }); }
function menuTab(t) {
  META.tab = t;
  $('menu').querySelectorAll('[data-mt]').forEach(b => b.setAttribute('aria-selected', b.dataset.mt === t));
  $('menu').querySelectorAll('[data-mp]').forEach(p => { p.hidden = p.dataset.mp !== t; });
  if (t === 'cenarios') buildScenes();
  if (t === 'mapa') { buildMinimap(); drawMinimap(); buildPois(); }
}

/* ---------------------------------------------------------------- scenarios: one change a week */
function sceneWait() {
  if (!META.sceneAt) return 0;
  return Math.max(0, META.sceneAt + SCENE_DAYS * 86400000 - Date.now());
}
function buildScenes() {
  const box = $('scenes'); box.textContent = '';
  const cur = SCENE === 'smithy' ? 'forest' : SCENE, w = sceneWait();
  const days = Math.ceil(w / 86400000), hours = Math.ceil(w / 3600000);
  $('sceneRule').textContent = w > 0
    ? 'Você pode trocar de cenário uma vez por semana: a semana inteira conta para o mundo escolhido. A próxima troca libera em ' + (days > 1 ? days + ' dias' : hours + (hours > 1 ? ' horas' : ' hora')) + '.'
    : 'Escolha onde o herói vive esta semana. Depois de trocar, a próxima troca libera em 7 dias.';
  for (const sc of SCENES) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'scene-card';
    if (sc.locked) {
      b.disabled = true; b.dataset.locked = 'true';
      b.innerHTML = '<span class="lock" aria-hidden="true"></span><b>Em breve</b><small>Novos mundos chegando.</small>';
      b.setAttribute('aria-label', 'Cenário bloqueado: em breve');
    } else {
      const on = sc.id === cur;
      b.dataset.on = on; b.disabled = on || w > 0;
      const st = on ? 'Você está aqui' : w > 0 ? 'Troca em ' + (days > 1 ? days + ' dias' : hours + 'h') : 'Ir para cá';
      b.innerHTML = '<b></b><small></small><span class="st"></span>';
      b.querySelector('b').textContent = sc.name; b.querySelector('small').textContent = sc.blurb; b.querySelector('.st').textContent = st;
      b.addEventListener('click', async () => { if (sceneWait() > 0) return; META.sceneAt = Date.now(); closeMenu(); await setScene(sc.id); metaSave(true); });
    }
    box.append(b);
  }
}
function metaArrived(name, from) {
  heroTitle();
  if (name === 'smithy' || from === 'smithy') return;
  const o = META.loadArrive; META.loadArrive = null;
  arrive(name, o || { intro: false, portal: true });
}

/* ---------------------------------------------------------------- the map: places, people and shops */
function pois() {
  if (SCENE === 'forest' || SCENE === 'smithy') return [
    { k: 'shop', x: -5.6, y: 21.5, name: 'Banca da Lia', sub: 'Poções, chaves e roupas · estoque novo a cada 8h', go: () => openShop('market') },
    { k: 'shop', x: -8.2, y: 27.6, name: 'Forja do Bruno', sub: 'Armas e infusão de armas', go: () => { if (SCENE !== 'smithy') setScene('smithy').then(() => openForge()); else openForge(); } },
    { k: 'base', x: 28.1, y: 28.7, name: 'Baú do acampamento', sub: 'Guardar o que sobra da mochila', go: () => openStash() },
    ...KP.people.filter(p => !p.guard).map(p => ({ k: 'npc', x: p.x, y: p.y, name: p.name, sub: '“' + p.lines[0] + '”', go: () => lookAt(p.x, p.y, p.name + ': ' + p.lines[Math.floor(Math.random() * p.lines.length)]) })),
    { k: 'place', x: -22.6, y: 38.4, name: 'Porto', sub: 'Navios, o cais e o farol, ao sul da cidade', go: () => lookAt(-22.6, 38.4) },
    { k: 'place', x: -24.8, y: 24.8, name: 'Praça do Rio', sub: 'A cidade nova, do outro lado do rio', go: () => lookAt(-24.8, 24.8) },
    { k: 'place', x: 11.6, y: -33.0, name: 'Academia Arcana', sub: 'A escola de magia atrás das montanhas', go: () => lookAt(11.6, -33.0) },
    { k: 'place', x: KG.passX, y: -19.0, name: 'Passagem das montanhas', sub: 'A trilha até a Academia Arcana', go: () => lookAt(KG.passX, -19.0) },
    { k: 'place', x: KG.mill[0], y: KG.mill[1], name: 'Moinho da fazenda', sub: 'A fazenda cresceu: trigo, couve e abóbora', go: () => lookAt(KG.mill[0], KG.mill[1]) },
    ...GOB_VILLAGES.map(v => ({ k: 'gob', x: v.c[0], y: v.c[1], name: v.name, sub: v.tint ? 'Nível ' + v.lvl + ' · desafie quando estiver em dia' : 'Marcha sobre o reino nas guerras', go: () => { lookAt(v.c[0], v.c[1]); if (v.tint) challengeVillage(v.id); } })),
    { k: 'place', x: -4.2, y: -5.6, name: 'Campo de treino', sub: 'Os soldados treinam para a guerra', go: () => lookAt(-4.2, -5.6) },
  ];
  return [
    { k: 'base', x: 29.3, y: 4.2, name: 'Baú do refúgio', sub: 'Guardar o que sobra da mochila', go: () => openStash() },
    { k: 'shop', x: 9.5, y: -4.6, name: 'Trocas pelo rádio', sub: 'A Lia manda pelo rádio · estoque novo a cada 8h', go: () => openShop('market') },
    { k: 'place', x: 8.8, y: 15.1, name: 'Hospital', sub: 'Onde o herói procura remédios', go: () => lookAt(8.8, 15.1) },
    { k: 'place', x: -9.5, y: 7.6, name: 'Zona Segura', sub: 'O portão ainda está fechado', go: () => lookAt(-9.5, 7.6) },
  ];
}
function lookAt(x, y, say) {
  closeMenu();
  const [px, py] = proj(A.S.cam, x, y, 0);
  A.manual = true; A.vx = px - A.vw / 2; A.vy = py - A.vh / 2; followBtn();
  if (say) showToast(say);
}
function buildPois() {
  const box = $('pois'); box.textContent = '';
  for (const p of pois()) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'poi'; b.dataset.k = p.k;
    const i = document.createElement('i'), t = document.createElement('span'), n = document.createElement('b'), s = document.createElement('small');
    n.textContent = p.name; s.textContent = p.sub; t.append(n, s); b.append(i, t);
    b.addEventListener('click', () => { if (p.k === 'shop' || p.k === 'base') { closeMenu(); p.go(); } else p.go(); });
    box.append(b);
  }
}
function drawPois(ctx, k, S) {
  for (const p of pois()) {
    const [px, py] = proj(S.cam, p.x, p.y, 0), X = px * k, Y = py * k;
    ctx.fillStyle = p.k === 'gob' ? '#ff7a6b' : p.k === 'shop' ? '#f2b24a' : p.k === 'base' ? '#86c97f' : p.k === 'npc' ? '#63e6ff' : '#ebe6da';
    ctx.strokeStyle = '#0d1016'; ctx.lineWidth = 3;
    if (p.k === 'shop' || p.k === 'base') { ctx.strokeRect(X - 7, Y - 7, 14, 14); ctx.fillRect(X - 7, Y - 7, 14, 14); }
    else { ctx.beginPath(); ctx.arc(X, Y, 6, 0, TAU); ctx.stroke(); ctx.fill(); }
  }
}

/* ---------------------------------------------------------------- shops: a new stock every 8 hours */
const SHOP_POOL = {
  market: [['potion_s', 15, 3], ['potion_l', 45, 2], ['honey', 8, 3], ['herb', 6, 3], ['bandage', 10, 3], ['key_rust', 30, 2], ['key_bronze', 70, 1], ['scarfw', 60, 1], ['cargo', 55, 1], ['trailpack', 65, 1], ['compass', 50, 1], ['beltradio', 75, 1], ['scarf', 25, 1]],
  smith: [['sword_iron', 40, 1], ['sword_steel', 90, 1], ['axe', 85, 1], ['cleaver', 70, 1], ['leather', 70, 1], ['vest', 60, 1], ['helmet', 150, 1], ['plate', 220, 1], ['frostblade', 260, 1], ['sword_gold', 180, 1]],
};
const shopWindow = () => Math.floor(Date.now() / SHOP_MS);
function shopStock(kind) {
  const w = shopWindow();
  if (!META.shop || META.shop.w !== w) META.shop = { w, sold: {} };
  const pool = SHOP_POOL[kind].filter(([id]) => ITEM[id]);
  const n = kind === 'market' ? 6 : 5;
  const picked = pool.map((e, i) => [hashStr(kind + ':' + w + ':' + e[0]), e]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
  const sold = META.shop.sold[kind] || {};
  return picked.map(([id, price, qty]) => ({ id, price, left: Math.max(0, qty - (sold[id] || 0)) }));
}
function shopLeft() {
  const ms = (shopWindow() + 1) * SHOP_MS - Date.now(), h = Math.floor(ms / 3600000), m = Math.ceil((ms % 3600000) / 60000);
  return h ? h + 'h ' + m + 'min' : m + ' min';
}
/* replaces the prototype's fixed shop */
function openShop(kind) {
  const S = SHOPS[kind], body = modalHead(S.name, S.who);
  renderShop(kind, body, () => openShop(kind));
}
function renderShop(kind, holder, again) {
  const wrap = document.createElement('div'); wrap.className = 'shop';
  const info = document.createElement('p'); info.className = 'note'; info.textContent = 'Estoque novo em ' + shopLeft() + '. Cada item tem quantidade limitada até lá.';
  const grid = document.createElement('div'); grid.className = 'offers';
  wrap.append(info, grid); holder.append(wrap);
  for (const o of shopStock(kind)) {
    const it = ITEM[o.id], el = document.createElement('div'); el.className = 'offer r-' + it.r;
    const c = cellEl(o.id, 48); c.disabled = true;
    const t = document.createElement('div'), b = document.createElement('b'), sm = document.createElement('small');
    b.textContent = it.name; sm.textContent = RARITY[it.r].label + ' · ' + (o.left ? o.left + ' em estoque' : 'esgotado') + (it.st ? ' · ' + STAT_KEYS.filter(([k]) => it.st[k]).map(([k, l]) => (it.st[k] > 0 ? '+' : '') + it.st[k] + ' ' + l).join(', ') : ''); t.append(b, sm);
    const owned = EQUIP_SLOTS.includes(it.slot) && (BAG[o.id] || STASH[o.id]);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn primary';
    btn.textContent = owned ? 'Já tem' : !o.left ? 'Esgotado' : o.price + ' moedas';
    btn.disabled = !!owned || !o.left || G.coins < o.price;
    btn.addEventListener('click', () => {
      if (G.coins < o.price || !o.left) return;
      G.coins -= o.price;
      const sold = META.shop.sold[kind] = META.shop.sold[kind] || {}; sold[o.id] = (sold[o.id] || 0) + 1;
      const where = giveItem(o.id);
      log('Comprou ' + it.name.toLowerCase() + ' por ' + o.price + ' moedas' + (where === 'stash' ? ' (foi para o baú: mochila cheia).' : '.'), 'find');
      updateHUD(); again(); if (A.open) buildSlots(); metaSave(true);
    });
    el.append(c, t, btn); grid.append(el);
  }
}

/* ---------------------------------------------------------------- the smith: buy weapons or infuse one */
const INF_TYPES = [['Comum', '#9ba3b1'], ['Afiada', '#ebe6da'], ['Afiada', '#ebe6da'], ['Flamejante', '#ff8a3d'], ['Flamejante', '#ff8a3d'], ['Flamejante', '#ff8a3d'], ['Rúnica', '#63e6ff'], ['Rúnica', '#63e6ff'], ['Rúnica', '#63e6ff'], ['Astral', '#e58bd8'], ['Astral', '#e58bd8']];
const INF_MAX = 30;
const infLevel = id => Math.floor(((INFUSE[id] || 0)) / 3);
const infType = id => INF_TYPES[Math.min(10, infLevel(id))];
/** attack the infusion adds: one per level, plus one more each time the type changes */
function infBonus(id) { const l = infLevel(id); return l + (l >= 3 ? 1 : 0) + (l >= 6 ? 1 : 0) + (l >= 9 ? 2 : 0); }
const infCost = id => 12 + 6 * (INFUSE[id] || 0);
function openForge(tab) {
  const body = modalHead('Forja do Bruno', 'Bruno, o ferreiro');
  const tabs = document.createElement('div'); tabs.className = 'menu-tabs';
  const cur = tab || 'infundir';
  for (const [k, l] of [['infundir', 'Infundir arma'], ['fundir', 'Fundir repetidos'], ['comprar', 'Comprar']]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = l; b.setAttribute('aria-selected', k === cur); b.addEventListener('click', () => openForge(k)); tabs.append(b); }
  body.append(tabs);
  if (cur === 'comprar') { renderShop('smith', body, () => openForge('comprar')); return; }
  if (cur === 'fundir') { renderFusion(body); return; }
  const note = document.createElement('p'); note.className = 'note';
  note.textContent = 'Cada infusão adiciona uma carga. A cada 3 cargas a arma sobe de nível (+ataque); no nível 3 ela fica Flamejante, no 6 Rúnica e no 9 Astral.';
  body.append(note);
  const weapons = Object.keys(BAG).filter(id => ITEM[id] && ITEM[id].slot === 'weapon');
  if (!weapons.length) { const p = document.createElement('p'); p.textContent = 'Você não tem nenhuma arma para infundir.'; body.append(p); return; }
  const list = document.createElement('div'); list.className = 'offers';
  for (const id of weapons) {
    const it = ITEM[id], st = INFUSE[id] || 0, lv = infLevel(id), [ty, col] = infType(id);
    const el = document.createElement('div'); el.className = 'offer infuse r-' + it.r; el.style.setProperty('--ic', col);
    const c = cellEl(id, 48); c.disabled = true;
    const t = document.createElement('div'), b = document.createElement('b'), sm = document.createElement('small'), pips = document.createElement('span'); pips.className = 'pips';
    b.textContent = it.name + (lv ? ' +' + lv : ''); sm.textContent = ty + ' · ataque +' + infBonus(id) + (G.hero.spec.weapon === id ? ' · equipada' : '');
    for (let k = 0; k < 3; k++) { const i = document.createElement('i'); if (k < st % 3 || (st >= INF_MAX)) i.dataset.on = 'true'; pips.append(i); }
    t.append(b, sm, pips);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn primary';
    const cost = infCost(id);
    btn.textContent = st >= INF_MAX ? 'No máximo' : 'Infundir · ' + cost;
    btn.disabled = st >= INF_MAX || G.coins < cost;
    btn.addEventListener('click', () => {
      if (G.coins < cost || st >= INF_MAX) return;
      G.coins -= cost; INFUSE[id] = st + 1;
      const nl = infLevel(id), [nt] = infType(id);
      if (nl > lv) { log('Bruno infundiu ' + it.name.toLowerCase() + ': subiu para o nível ' + nl + (nt !== ty ? ' e virou ' + nt.toLowerCase() : '') + '.', 'win'); showToast(it.name + ' +' + nl + (nt !== ty ? ' · ' + nt : '')); }
      else log('Bruno infundiu ' + it.name.toLowerCase() + ' (' + ((st + 1) % 3) + ' de 3 cargas).', 'sys');
      if (SCENE === 'smithy') { sparks(2.8, 2.6, 0.8, 14); }
      updateHUD(); updateStatus(); openForge('infundir'); metaSave(true);
    });
    el.append(c, t, btn); list.append(el);
  }
  body.append(list);
}
/* ---------------------------------------------------------------- chests found while the person is watching */
const LIVE_FIRST = 150, LIVE_EVERY = [240, 420], LIVE_MAX = 3;
function liveFindTick(dt) {
  const L = window.LQ_LIFE;
  if (document.visibilityState !== 'visible' || !$('tut').hidden || !$('cine').hidden || !$('modal').hidden || !$('menu').hidden || A.open) return;
  if (L && L.searching === false && !META.backT) { META.backT = 1; }
  if (META.liveN >= LIVE_MAX) return;
  META.liveT += dt;
  const due = META.liveN === 0 ? LIVE_FIRST : META.nextLive || LIVE_EVERY[0];
  if (META.liveT < due) return;
  META.liveT = 0; META.liveN++; META.nextLive = LIVE_EVERY[0] + Math.random() * (LIVE_EVERY[1] - LIVE_EVERY[0]);
  chestFound(SCENE === 'city' ? 'Seu herói' : 'Um soldado do reino');
}
const KEY_ORDER = ['key_gold', 'key_bronze', 'key_rust'];
function chestFound(who, fromBag) {
  const body = modalHead(fromBag ? 'Baú trancado' : 'Baú encontrado!', fromBag ? 'Do seu inventário' : who + (SCENE === 'city' ? ' achou um baú no caminho' : ' achou um baú no campo de treino'));
  const wrap = document.createElement('div'); wrap.className = 'chest-pop';
  const pic = document.createElement('span'); pic.className = 'chest-pic'; pic.style.backgroundImage = 'url(' + CHEST_PNG + ')';
  const txt = document.createElement('p');
  const keys = KEY_ORDER.filter(k => BAG[k]);
  txt.textContent = keys.length ? 'Está trancado. Use uma chave para abrir agora ou guarde no inventário para depois.' : 'Está trancado e você não tem chave. Guarde no inventário: chaves aparecem explorando, nos baús da loja e com a Lia.';
  const acts = document.createElement('div'); acts.className = 'acts';
  for (const k of keys) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn primary'; b.textContent = 'Usar ' + ITEM[k].name.toLowerCase(); b.addEventListener('click', () => openChestWith(k, fromBag, wrap)); acts.append(b); }
  if (!fromBag) { const g = document.createElement('button'); g.type = 'button'; g.className = 'btn'; g.textContent = 'Guardar no inventário'; g.addEventListener('click', () => { giveItem('chest_box'); log(who + ' guardou um baú trancado na mochila.', 'find'); closeModal(); showToast('Baú guardado no inventário'); metaSave(true); }); acts.append(g); }
  wrap.append(pic, txt, acts); body.append(wrap);
  if (!fromBag) log(who + ' achou um baú trancado!', 'find');
}
function openChestWith(key, fromBag, wrap) {
  if (!takeItem(key)) return;
  if (fromBag && !takeItem('chest_box')) { giveItem(key); return; }
  const tier = key === 'key_gold' ? 'lendario' : key === 'key_bronze' ? 'raro' : Math.random() < 0.25 ? 'raro' : 'comum';
  const pool = ITEM_LIST.filter(it => it.r === tier && EQUIP_SLOTS.includes(it.slot) && !BAG[it.id] && !STASH[it.id] && !it.reward && ICON_IDX[it.id] !== undefined);
  wrap.textContent = '';
  const pic = document.createElement('span'); pic.className = 'chest-pic open'; pic.style.backgroundImage = 'url(' + CHEST_PNG + ')';
  const p = document.createElement('p');
  if (pool.length) {
    const id = pool[Math.floor(Math.random() * pool.length)].id;
    found(id, 'Baú aberto com a ' + ITEM[key].name.toLowerCase());
    const c = cellEl(id, 64); c.disabled = true;
    p.textContent = ITEM[id].name + ' · ' + RARITY[ITEM[id].r].label;
    wrap.append(pic, c, p);
  } else {
    const n = tier === 'lendario' ? 120 : tier === 'raro' ? 60 : 30;
    earn(n, 'O baú tinha moedas');
    p.textContent = n + ' moedas';
    wrap.append(pic, p);
  }
  const done = document.createElement('button'); done.type = 'button'; done.className = 'btn primary'; done.textContent = 'Fechar'; done.addEventListener('click', closeModal);
  wrap.append(done);
  if (A.open) buildSlots();
  metaSave(true);
}
