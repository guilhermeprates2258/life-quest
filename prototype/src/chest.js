'use strict';
/* =====================================================================
   THE BASE CHEST AND FUSION (owner, 2026-12-08, part 11)
   · the chest holds 75 slots in 3 pages of 25; each slot is one kind of item with its count
   · filters: rarity, type, repeated items and "best for the hero"
   · tapping an item shows its stats, compares it with what the hero wears (or with another item of the same kind)
     and moves, equips or sends it to be fused
   · at the forge, 2 equal pieces of equipment + coins become 1 piece of the next rarity, with stronger stats
   ===================================================================== */
const STASH_MAX = 75, STASH_PAGE = 25;
const RSTEP = ['comum', 'raro', 'lendario', 'unico'];
const FUSE_COST = { comum: 20, raro: 60, lendario: 150 };
const FUSE_NEED = 2;
const stashUsed = () => Object.keys(STASH).length;

/* a fused piece is the same item one rarity up: "sword_iron@raro" */
const baseOf = id => String(id).split('@')[0];
function upgradedItem(id) {
  if (ITEM[id]) return ITEM[id];
  const [bid, r] = String(id).split('@'), b = ITEM[bid];
  if (!b || !RSTEP.includes(r)) return null;
  const steps = RSTEP.indexOf(r) - RSTEP.indexOf(b.r); if (steps <= 0) return null;
  const mult = 1 + 0.4 * steps, st = {};
  for (const [k, v] of Object.entries(b.st || {})) st[k] = v > 0 ? Math.ceil(v * mult) : v;
  const it = Object.assign({}, b, { id, r, st, name: b.name + ' ' + '★'.repeat(steps), look: b.look !== undefined ? b.look : b.id, d: b.d + ' Fundida na forja do Bruno.', fused: steps });
  ITEM[id] = it; ICON_IDX[id] = ICON_IDX[bid];
  return it;
}
const nextRarity = r => RSTEP[RSTEP.indexOf(r) + 1] || null;
const fuseTarget = id => { const it = ITEM[id], n = it && nextRarity(it.r); return n && EQUIP_SLOTS.includes(it.slot) ? baseOf(id) + '@' + n : null; };
const owned = id => (BAG[id] || 0) + (STASH[id] || 0);

/* the item is worth more to the hero than what is worn in its slot */
const STAT_W = { hp: 0.1, atk: 1, def: 1, agi: 0.7, per: 0.5 };
function gainScore(id) {
  const d = statDelta(G.hero.spec, id); if (!d) return 0;
  let s = 0; for (const k in d) s += d[k] * (STAT_W[k] || 0); return Math.round(s * 10) / 10;
}

/* giving: the bag first, then the chest, while it has room */
function giveItem(id, n = 1) {
  if (BAG[id] || bagUsed() < BAG_MAX) { BAG[id] = (BAG[id] || 0) + n; return 'bag'; }
  if (STASH[id] || stashUsed() < STASH_MAX) { STASH[id] = (STASH[id] || 0) + n; return 'stash'; }
  showToast('A mochila e o baú estão cheios: ' + ITEM[id].name.toLowerCase() + ' ficou para trás');
  return 'lost';
}

/* ---------------------------------------------------------------- the chest screen */
const CH = { view: 'stash', page: 0, r: 'all', type: 'all', dup: false, best: false, sel: null, cmp: null };
const TYPE_FILTERS = [['all', 'Todos os tipos'], ['weapon', 'Armas'], ['gun', 'Armas de fogo'], ['body', 'Corpo'], ['legs', 'Calças'], ['head', 'Cabeça'], ['neck', 'Pescoço'], ['back', 'Costas'], ['acc', 'Acessórios'], ['key', 'Chaves'], ['use', 'Consumíveis']];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

function chestList() {
  const src = CH.view === 'stash' ? STASH : BAG;
  let ids = Object.keys(src).filter(id => ITEM[id]);
  if (CH.r !== 'all') ids = ids.filter(id => ITEM[id].r === CH.r);
  if (CH.type !== 'all') ids = ids.filter(id => ITEM[id].slot === CH.type);
  if (CH.dup) ids = ids.filter(id => owned(id) >= 2);
  if (CH.best) ids = ids.filter(id => gainScore(id) > 0);
  ids.sort((a, b) => (CH.best ? gainScore(b) - gainScore(a) : 0) || RORDER[ITEM[a].r] - RORDER[ITEM[b].r] || EQUIP_SLOTS.indexOf(ITEM[a].slot) - EQUIP_SLOTS.indexOf(ITEM[b].slot) || ITEM[a].name.localeCompare(ITEM[b].name));
  return ids;
}
function openStash() {
  if (window.LQ_DEMO_SEED && !META.demoSeeded) demoSeed();
  const body = modalHead('Baú da base', 'Toque num item para ver, comparar e mover');
  const wrap = el('div', 'chest'); body.append(wrap);
  const sp = G.hero.spec, worn = new Set(EQUIP_SLOTS.map(k => sp[k]).filter(Boolean));

  /* baú or mochila */
  const seg = el('div', 'menu-tabs');
  for (const [k, l] of [['stash', 'Baú ' + stashUsed() + '/' + STASH_MAX], ['bag', 'Mochila ' + bagUsed() + '/' + BAG_MAX]]) {
    const b = el('button', '', l); b.type = 'button'; b.setAttribute('aria-selected', CH.view === k);
    b.addEventListener('click', () => { CH.view = k; CH.page = 0; CH.sel = null; openStash(); }); seg.append(b);
  }
  wrap.append(seg);

  /* filters */
  const f = el('div', 'cfilters');
  const rar = el('div', 'chips');
  for (const [k, l] of [['all', 'Todas'], ...RSTEP.map(r => [r, RARITY[r].label])]) {
    const b = el('button', 'chip', l); b.type = 'button'; b.setAttribute('aria-pressed', CH.r === k); if (k !== 'all') b.style.setProperty('--rc', RARITY[k].color);
    b.addEventListener('click', () => { CH.r = k; CH.page = 0; openStash(); }); rar.append(b);
  }
  const sel = el('select'); sel.setAttribute('aria-label', 'Tipo de item');
  for (const [k, l] of TYPE_FILTERS) { const o = el('option', '', l); o.value = k; o.selected = CH.type === k; sel.append(o); }
  sel.addEventListener('change', () => { CH.type = sel.value; CH.page = 0; openStash(); });
  const tog = el('div', 'chips');
  for (const [k, l] of [['dup', 'Repetidos'], ['best', 'Melhores para o herói']]) {
    const b = el('button', 'chip', l); b.type = 'button'; b.setAttribute('aria-pressed', CH[k]);
    b.addEventListener('click', () => { CH[k] = !CH[k]; CH.page = 0; openStash(); }); tog.append(b);
  }
  f.append(rar, sel, tog); wrap.append(f);

  /* the grid: the chest in pages of 25, the bag in one page of 24 */
  const ids = chestList(), filtered = CH.r !== 'all' || CH.type !== 'all' || CH.dup || CH.best;
  const per = CH.view === 'stash' ? STASH_PAGE : BAG_MAX, pages = CH.view === 'stash' ? STASH_MAX / STASH_PAGE : 1;
  CH.page = Math.min(CH.page, pages - 1);
  const grid = el('div', 'cgrid');
  const slice = ids.slice(CH.page * per, CH.page * per + per);
  for (let i = 0; i < per; i++) {
    const id = slice[i];
    if (!id) { const e = el('span', 'cell empty'); e.setAttribute('aria-hidden', 'true'); grid.append(e); continue; }
    const src = CH.view === 'stash' ? STASH : BAG, b = cellEl(id, 56);
    if (src[id] > 1) b.append(el('span', 'cnt', '×' + src[id]));
    if (CH.view === 'bag' && worn.has(id)) b.append(el('span', 'eqd', 'E'));
    const g = gainScore(id); if (g > 0) b.append(el('span', 'up', '▲'));
    b.setAttribute('aria-pressed', CH.sel === id);
    b.addEventListener('click', () => { CH.sel = CH.sel === id ? null : id; CH.cmp = null; openStash(); });
    grid.append(b);
  }
  wrap.append(grid);
  if (CH.view === 'stash') {
    const pg = el('div', 'cpages');
    for (let p = 0; p < pages; p++) { const b = el('button', 'chip', 'Página ' + (p + 1)); b.type = 'button'; b.setAttribute('aria-pressed', CH.page === p); b.addEventListener('click', () => { CH.page = p; openStash(); }); pg.append(b); }
    wrap.append(pg);
  }
  if (!ids.length) wrap.append(el('p', 'note', filtered ? 'Nenhum item com esses filtros.' : CH.view === 'stash' ? 'O baú está vazio. O que não couber na mochila vem para cá.' : 'A mochila está vazia.'));
  if (CH.sel && ITEM[CH.sel] && owned(CH.sel)) wrap.append(itemCard(CH.sel, worn));
}

/* ---------------------------------------------------------------- one item: stats, comparison and actions */
function itemCard(id, worn) {
  const it = ITEM[id], sp = G.hero.spec, card = el('section', 'ccard'); card.style.setProperty('--rc', RARITY[it.r].color);
  const head = el('div', 'ccard-h'), ic = cellEl(id, 64); ic.disabled = true;
  const t = el('div'); t.append(el('b', '', it.name), el('small', '', RARITY[it.r].label + ' · ' + SLOT_LABEL[it.slot] + ' · você tem ' + owned(id)));
  head.append(ic, t); card.append(head, el('p', 'ccard-d', it.d));

  /* compare with what the hero wears, or with another piece of the same kind */
  const isEq = EQUIP_SLOTS.includes(it.slot);
  if (isEq || (it.st && Object.keys(it.st).length)) {
    const others = [...new Set([...Object.keys(BAG), ...Object.keys(STASH)])].filter(x => x !== id && ITEM[x] && ITEM[x].slot === it.slot);
    const wornId = isEq ? sp[it.slot] : null;
    const cmpId = CH.cmp && ITEM[CH.cmp] ? CH.cmp : (wornId !== id ? wornId : null);
    if (isEq && others.length) {
      const s = el('select'); s.setAttribute('aria-label', 'Comparar com');
      const o0 = el('option', '', wornId && wornId !== id ? 'Comparar com o que o herói usa' : 'Comparar com…'); o0.value = ''; s.append(o0);
      for (const x of others) { const o = el('option', '', ITEM[x].name + ' · ' + RARITY[ITEM[x].r].label + (x === wornId ? ' (usando)' : '')); o.value = x; o.selected = x === CH.cmp; s.append(o); }
      s.addEventListener('change', () => { CH.cmp = s.value || null; openStash(); });
      card.append(s);
    }
    const tb = el('table', 'cstats'), hr = el('tr');
    hr.append(el('th', '', ''), el('th', '', 'Este'));
    if (cmpId) hr.append(el('th', '', cmpId === wornId ? 'Usando (' + ITEM[cmpId].name + ')' : ITEM[cmpId].name), el('th', '', 'Diferença'));
    tb.append(hr);
    for (const [k, l] of STAT_KEYS) {
      const a = (it.st && it.st[k]) || 0, c = cmpId ? ((ITEM[cmpId].st && ITEM[cmpId].st[k]) || 0) : 0;
      if (!a && !c) continue;
      const tr = el('tr'); tr.append(el('th', '', l), el('td', '', (a > 0 ? '+' : '') + a));
      if (cmpId) { const d = a - c, td = el('td', 'd ' + (d > 0 ? 'pos' : d < 0 ? 'neg' : ''), d ? (d > 0 ? '▲ +' : '▼ ') + d : '='); tr.append(el('td', '', (c > 0 ? '+' : '') + c), td); }
      tb.append(tr);
    }
    card.append(tb);
  }

  /* actions */
  const acts = el('div', 'cacts'), inBag = !!BAG[id], inStash = !!STASH[id];
  const btn = (label, fn, primary) => { const b = el('button', 'btn' + (primary ? ' primary' : ''), label); b.type = 'button'; b.addEventListener('click', fn); acts.append(b); return b; };
  if (inStash) btn('Levar para a mochila', () => { if (!BAG[id] && bagUsed() >= BAG_MAX) return showToast('A mochila está cheia'); BAG[id] = (BAG[id] || 0) + STASH[id]; delete STASH[id]; CH.view = 'bag'; openStash(); if (A.open) buildSlots(); });
  if (inBag) btn('Guardar no baú', () => {
    if (worn.has(id)) return showToast('Tire o item do herói antes de guardar');
    if (!STASH[id] && stashUsed() >= STASH_MAX) return showToast('O baú está cheio');
    STASH[id] = (STASH[id] || 0) + BAG[id]; delete BAG[id]; CH.view = 'stash'; openStash(); if (A.open) buildSlots();
  });
  if (isEq && sp[it.slot] !== id) btn(inBag ? 'Equipar' : 'Levar e equipar', () => {
    if (!inBag) { if (bagUsed() >= BAG_MAX) return showToast('A mochila está cheia'); BAG[id] = STASH[id]; delete STASH[id]; }
    sp[it.slot] = id; showToast(it.name + ' equipado'); updateHUD(); if (typeof buildDoll === 'function') buildDoll(); openStash();
  }, true);
  const tgt = fuseTarget(id);
  if (tgt && owned(id) >= FUSE_NEED) btn('Fundir na forja (' + FUSE_NEED + '×)', () => { CH.fuse = id; openForge('fundir'); });
  card.append(acts);
  return card;
}

/* ---------------------------------------------------------------- fusion at the forge */
function renderFusion(body) {
  body.append(el('p', 'note', 'Junte ' + FUSE_NEED + ' peças iguais de equipamento e o Bruno funde numa peça só, de raridade acima e com atributos maiores. Comum vira Rara, Rara vira Lendária e Lendária vira Única.'));
  const ids = [...new Set([...Object.keys(BAG), ...Object.keys(STASH)])].filter(id => ITEM[id] && fuseTarget(id) && owned(id) >= FUSE_NEED)
    .sort((a, b) => (b === CH.fuse) - (a === CH.fuse) || RORDER[ITEM[b].r] - RORDER[ITEM[a].r]);
  if (!ids.length) { body.append(el('p', '', 'Você não tem peças repetidas para fundir. Itens repetidos aparecem explorando, nos baús e nas vilas goblin.')); return; }
  const list = el('div', 'offers');
  for (const id of ids) {
    const it = ITEM[id], tid = fuseTarget(id), nt = upgradedItem(tid), cost = FUSE_COST[it.r];
    const row = el('div', 'offer fuse r-' + nt.r); row.style.setProperty('--rc', RARITY[nt.r].color);
    const c = cellEl(id, 48); c.disabled = true;
    const t = el('div'); t.append(el('b', '', FUSE_NEED + '× ' + it.name), el('small', '', RARITY[it.r].label + ' → ' + RARITY[nt.r].label + ': ' + nt.name), el('small', 'st', STAT_KEYS.filter(([k]) => nt.st && nt.st[k]).map(([k, l]) => l + ' ' + ((it.st && it.st[k]) || 0) + '→' + nt.st[k]).join(' · ')));
    const b = el('button', 'btn primary', 'Fundir · ' + cost); b.type = 'button'; b.disabled = G.coins < cost;
    b.addEventListener('click', () => {
      if (G.coins < cost || owned(id) < FUSE_NEED) return;
      G.coins -= cost;
      /* the chest copies go first, so the piece the hero wears stays on as long as possible */
      let left = FUSE_NEED; const fromS = Math.min(left, STASH[id] || 0);
      if (fromS) { STASH[id] -= fromS; if (!STASH[id]) delete STASH[id]; left -= fromS; }
      if (left) { BAG[id] -= left; if (BAG[id] <= 0) delete BAG[id]; }
      if (!BAG[id] && G.hero.spec[it.slot] === id) G.hero.spec[it.slot] = it.slot === 'body' ? 'tee' : null;
      giveItem(tid); SEEN.delete(tid);
      log('Bruno fundiu ' + FUSE_NEED + ' ' + it.name.toLowerCase() + ' em ' + nt.name + ' (' + RARITY[nt.r].label.toLowerCase() + ').', 'win');
      showToast('Fusão pronta: ' + nt.name + ' · ' + RARITY[nt.r].label);
      if (SCENE === 'smithy') sparks(2.8, 2.6, 0.8, 18);
      CH.fuse = null; updateHUD(); openForge('fundir'); if (A.open) buildSlots();
    });
    row.append(c, t, b); list.append(row);
  }
  body.append(list);
}

/* the navigable example (fictitious account) starts with some loot in the chest, so the filters and fusion can be tried */
function demoSeed() {
  META.demoSeeded = true;
  const seed = { sword_iron: 3, pipe: 2, scarf: 2, jeans: 2, hoodie: 2, revolver: 1, shotgun: 1, vest: 1, leather: 1, cargo: 1, tactical: 1, cloak: 1, compass: 1, trailpack: 1, helmet: 1, potion_s: 4, herb: 3, key_rust: 2 };
  for (const [id, n] of Object.entries(seed)) if (ITEM[id] && (STASH[id] || stashUsed() < STASH_MAX)) STASH[id] = Math.max(STASH[id] || 0, n);
}
