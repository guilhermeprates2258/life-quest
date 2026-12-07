'use strict';
/* =====================================================================
   UI — panel, feed, toasts, equip overlay and the main loop.
   ===================================================================== */
const $ = id => document.getElementById(id);
const PERIOD = c => { c = ((c % 24) + 24) % 24; return c < 5.5 ? 'Madrugada' : c < 12 ? 'Manhã' : c < 17 ? 'Tarde' : c < 19.5 ? 'Fim de tarde' : 'Noite'; };
const UIS = { tryLocked: false, toastT: 0, filter: 'all', sel: null };

function resize() {
  const st = $('stage'), r = st.getBoundingClientRect(), cv = $('cv');
  /* one game pixel = a whole number of DEVICE pixels; with 125%/150% screen scaling a CSS-pixel scale of 2
     lands on 2.5 device pixels and the map shimmers ("treme") every time the camera moves */
  const dpr = window.devicePixelRatio || 1, sDev = Math.max(2, Math.round((r.width >= 1500 ? 3 : 2) * dpr)), s = sDev / dpr;
  A.scale = s;
  A.vw = Math.min(A.rb.w, Math.floor(r.width / s));
  A.vh = Math.min(A.rb.h, Math.floor(r.height / s));
  cv.width = A.vw; cv.height = A.vh;
  cv.style.width = A.vw * s + 'px'; cv.style.height = A.vh * s + 'px';
  A.img = A.ctx.createImageData(A.vw, A.vh); A.out32 = new Uint32Array(A.img.data.buffer);
  A.snap = true;
}

function updateHUD() {
  $('clock').textContent = fmtClock(G.clock);
  $('period').textContent = PERIOD(G.clock);
  const T = G.threat, ph = T.phase;
  const pill = $('threat');
  const alive = aliveZ().length;
  pill.dataset.state = ph === 'held' ? 'held' : ph === 'battle' || ph === 'incoming' ? 'fight' : ph === 'won' ? 'won' : 'calm';
  pill.textContent = ph === 'held' ? alive + ' zumbis na barricada' : ph === 'battle' || ph === 'incoming' ? 'Horda no portão · ' + alive : ph === 'won' ? 'Horda vencida' : 'Portão tranquilo';
  $('frag').textContent = G.frag;
  $('stock').textContent = G.stock;
  const busy = ph === 'battle' || ph === 'incoming' || ph === 'won';
  $('retry').disabled = busy;
  $('retry').textContent = ph === 'held' ? 'Abrir o app de novo' : 'Próxima horda';
  $('coins').textContent = G.coins;
  if (SCENE !== 'city') {
    const W = WAR.phase;
    pill.dataset.state = W === 'battle' || W === 'march' ? 'fight' : W === 'won' ? 'won' : 'calm';
    pill.textContent = { none: 'Reino em paz', march: 'Os goblins marcham', battle: 'Guerra!', won: 'Vitória do reino', lost: 'O exército recuou' }[W];
    $('retry').disabled = W !== 'none' || SCENE === 'smithy';
    $('retry').textContent = 'Chamar a guerra';
  }
}
function updateWeek() {
  const d = G.week.done, p = G.week.planned, n = need();
  $('doneOut').textContent = d + ' de ' + p;
  $('defNum').textContent = d; $('thrNum').textContent = n;
  $('meterFill').style.width = (p ? d / p * 100 : 0) + '%';
  $('meterNeed').style.left = (p ? Math.min(100, n / p * 100) : 0) + '%';
  const v = $('verdict');
  if (!p) { v.textContent = 'Nenhuma atividade nesta semana: o portão fica sem defesa.'; v.dataset.k = 'bad'; }
  else if (d >= p) { v.textContent = 'Plano 100%: vence e libera o golpe especial.'; v.dataset.k = 'win'; }
  else if (d >= n) { v.textContent = 'Defesa passa da ameaça: o herói segura o portão.'; v.dataset.k = 'ok'; }
  else { const k = Math.floor(G.threat.total * d / n); v.textContent = 'Faltam ' + (n - d) + ': ele derruba ' + k + ' de ' + G.threat.total + ' e recua.'; v.dataset.k = 'bad'; }
  if (SCENE !== 'city') {
    const r = warStrength();
    if (r >= 1) { v.textContent = 'Exército no auge: dá para vencer, mas a guerra vai custar caro.'; v.dataset.k = 'win'; }
    else if (r >= 0.85) { v.textContent = 'Batalha duríssima: a vitória é possível, não garantida.'; v.dataset.k = 'ok'; }
    else { v.textContent = 'Exército fraco (' + Math.round(r * 100) + '%): o reino provavelmente recua. Feche mais atividades.'; v.dataset.k = 'bad'; }
  }
}
function addFeed(e) {
  const li = document.createElement('li');
  if (e.kind) li.dataset.k = e.kind;
  const t = document.createElement('time'); t.textContent = e.t;
  const s = document.createElement('span'); s.textContent = e.msg;
  li.append(t, s);
  const f = $('feed'); f.prepend(li);
  while (f.children.length > 30) f.lastChild.remove();
}
function showToast(msg) {
  const t = $('toast'); t.textContent = msg; t.hidden = false; t.classList.remove('in'); void t.offsetWidth; t.classList.add('in');
  clearTimeout(UIS.toastT); UIS.toastT = setTimeout(() => { t.hidden = true; }, 2600);
}

/* ---------------------------------------------------------------- inventory overlay */
const FILTERS = [['all', 'Tudo'], ['weapon', 'Armas'], ['gun', 'Fogo'], ['body', 'Corpo'], ['legs', 'Calças'], ['head', 'Cabeça'], ['neck', 'Pescoço'], ['back', 'Costas'], ['acc', 'Acessórios'], ['key', 'Chaves']];
const RORDER = { unico: 0, lendario: 1, raro: 2, comum: 3 };
function cellEl(id, size, extra) {
  const it = ITEM[id], b = document.createElement('button'); b.type = 'button';
  b.className = 'cell' + (it ? ' r-' + it.r : ' empty') + (extra ? ' ' + extra : '');
  if (it) { b.append(iconEl(id, Math.round(size * 0.75))); b.title = it.name + ' · ' + RARITY[it.r].label; b.setAttribute('aria-label', b.title); }
  return b;
}
function buildDoll() {
  const d = $('doll'); d.textContent = '';
  const sp = G.hero.spec;
  for (const slot of EQUIP_SLOTS) {
    const b = cellEl(sp[slot], 56);
    const l = document.createElement('span'); l.className = 'lab'; l.textContent = SLOT_LABEL[slot]; b.append(l);
    if (!sp[slot]) { b.classList.add('empty'); b.title = SLOT_LABEL[slot] + ': vazio'; }
    b.addEventListener('click', () => { showTab('items'); UIS.filter = slot; if (sp[slot]) UIS.sel = sp[slot]; buildSlots(); });
    d.append(b);
  }
}
function buildSlots() {
  const sp = G.hero.spec;
  const fb = $('filters'); fb.textContent = '';
  for (const [k, l] of FILTERS) {
    const c = document.createElement('button'); c.type = 'button'; c.className = 'chip'; c.textContent = l;
    c.setAttribute('aria-pressed', UIS.filter === k);
    c.addEventListener('click', () => { UIS.filter = k; buildSlots(); });
    fb.append(c);
  }
  const box = $('bag'); box.textContent = '';
  const ids = Object.keys(BAG).filter(id => ITEM[id] && (UIS.filter === 'all' || ITEM[id].slot === UIS.filter || (UIS.filter === 'key' && ITEM[id].slot === 'use')))
    .sort((a, b) => RORDER[ITEM[a].r] - RORDER[ITEM[b].r] || EQUIP_SLOTS.indexOf(ITEM[a].slot) - EQUIP_SLOTS.indexOf(ITEM[b].slot));
  for (const id of ids) {
    const b = cellEl(id, 58);
    if (sp[ITEM[id].slot] === id) { const e = document.createElement('span'); e.className = 'eqd'; e.textContent = 'E'; e.title = 'Equipado'; b.append(e); }
    if (BAG[id] > 1) { const c = document.createElement('span'); c.className = 'cnt'; c.textContent = '×' + BAG[id]; b.append(c); }
    if (!SEEN.has(id)) { const n = document.createElement('span'); n.className = 'new'; n.title = 'Novo'; b.append(n); }
    b.setAttribute('aria-pressed', UIS.sel === id);
    b.addEventListener('click', () => { UIS.sel = id; SEEN.add(id); buildSlots(); });
    box.append(b);
  }
  for (let k = ids.length; k < Math.max(14, Math.ceil(ids.length / 7) * 7); k++) { const e = document.createElement('div'); e.className = 'cell empty'; box.append(e); }
  buildCard();
}
function buildCard() {
  const c = $('icard'), id = UIS.sel, it = ITEM[id];
  if (!it || !BAG[id]) { c.hidden = true; return; }
  const sp = G.hero.spec; c.hidden = false; c.textContent = ''; c.className = 'icard r-' + it.r;
  const ic = cellEl(id, 72); ic.disabled = true; c.append(ic);
  const h = document.createElement('h3'); h.textContent = it.name;
  const m = document.createElement('div'); m.className = 'meta'; m.textContent = RARITY[it.r].label + ' · ' + SLOT_LABEL[it.slot] + (BAG[id] > 1 ? ' · ×' + BAG[id] : '');
  const p = document.createElement('p'); p.textContent = it.d;
  c.append(h, m, p);
  const eqp = EQUIP_SLOTS.includes(it.slot);
  if (eqp) {
    const on = sp[it.slot] === id, dl = document.createElement('div'); dl.className = 'deltas';
    const d = on ? (it.st || {}) : statDelta(sp, id);
    const lab = document.createElement('span'); lab.className = 'same'; lab.textContent = on ? 'Equipado, dá:' : 'Se equipar:'; dl.append(lab);
    const keys = STAT_KEYS.filter(([k]) => d[k]);
    if (!keys.length) { const s = document.createElement('span'); s.className = 'same'; s.textContent = 'nenhuma mudança'; dl.append(s); }
    for (const [k, l] of keys) { const s = document.createElement('span'); s.className = d[k] > 0 ? 'up' : 'down'; s.textContent = (d[k] > 0 ? '+' : '') + d[k] + ' ' + l; dl.append(s); }
    c.append(dl);
    const acts = document.createElement('div'); acts.className = 'acts';
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn' + (on ? '' : ' primary');
    btn.textContent = on ? 'Desequipar' : 'Equipar';
    btn.addEventListener('click', () => {
      sp[it.slot] = on ? (it.slot === 'body' ? 'tee' : null) : id;
      if (it.slot === 'weapon' && !on) E.preview = { s: 0 };
      G.hp = Math.min(G.hp, maxHp());
      buildSlots(); buildDoll(); updateStatus();
    });
    acts.append(btn); c.append(acts);
  } else if (it.slot === 'use') {
    const acts = document.createElement('div'); acts.className = 'acts';
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn primary'; btn.textContent = 'Usar (+' + it.st.hp + ' de vida)';
    btn.disabled = G.hp >= maxHp();
    btn.addEventListener('click', () => { if (takeItem(id)) { G.hp = Math.min(maxHp(), G.hp + it.st.hp); log('Usou ' + it.name.toLowerCase() + '.', 'sys'); } buildSlots(); updateStatus(); });
    acts.append(btn); c.append(acts);
  }
}
function updateStatus() {
  const sp = G.hero.spec, S = heroStats(sp), mx = S.total.hp, hp = Math.max(0, Math.round(G.hp));
  $('hName').textContent = sp.name || 'Alex';
  $('hpFill').style.width = 'calc(' + (hp / mx * 100) + '% + 2px)'; $('hpNum').textContent = hp + '/' + mx;
  $('hpPillNum').textContent = hp; $('hpPillFill').style.width = (hp / mx * 100) + '%';
  $('hpPill').title = 'Vida do herói: ' + hp + ' de ' + mx;
  const st = $('hStats'); st.textContent = '';
  for (const [k, l] of STAT_KEYS.slice(1)) {
    const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = l.slice(0, 3).toUpperCase(); dt.title = l; dd.textContent = S.total[k];
    if (S.bonus[k]) { const sm = document.createElement('small'); sm.textContent = (S.bonus[k] > 0 ? '+' : '') + S.bonus[k]; if (S.bonus[k] < 0) sm.className = 'neg'; dd.append(sm); }
    d.append(dt, dd); st.append(d);
  }
}
function notifyFind(id, how) {
  const it = ITEM[id], box = $('notes');
  const n = document.createElement('button'); n.type = 'button'; n.className = 'note-i r-' + it.r;
  const c = cellEl(id, 40); c.tabIndex = -1;
  const t = document.createElement('span'); t.append(how + ': ');
  const b = document.createElement('b'); b.textContent = it.name; t.append(b, ' · ' + RARITY[it.r].label);
  n.append(c, t);
  n.addEventListener('click', () => { UIS.sel = id; UIS.filter = 'all'; SEEN.add(id); n.remove(); openEquip(); });
  box.prepend(n); while (box.children.length > 3) box.lastChild.remove();
  setTimeout(() => { n.style.transition = 'opacity 400ms'; n.style.opacity = '0'; setTimeout(() => n.remove(), 420); }, 5200);
  if (A.open) buildSlots();
}
/* ---------------------------------------------------------------- people talk: bubbles over their heads */
function updateBubbles() {
  const box = $('bubbles'), list = (SCENE === 'city' ? [] : RU.talkers || []).filter(t => t.text && t.bb);
  while (box.children.length < 8) { const d = document.createElement('div'); d.className = 'bub'; box.append(d); }
  let n = 0;
  for (const t of list) {
    if (n >= 8) break;
    const sx = ((t.bb[0] + t.bb[2]) / 2 - A.vxR) * A.scale, sy = (t.bb[1] - A.vyR) * A.scale - 6;
    if (sx < 20 || sy < 30 || sx > box.clientWidth - 20 || sy > box.clientHeight) continue;
    const d = box.children[n++]; d.hidden = false; d.textContent = t.text; d.className = 'bub' + (t.id === 'gob' ? ' gob' : '');
    d.style.left = sx + 'px'; d.style.top = sy + 'px';
  }
  for (; n < box.children.length; n++) box.children[n].hidden = true;
}
/* ---------------------------------------------------------------- clicking people and things */
function clickNpc(id) {
  if (id === 'merchant') { if (!RU.said.merchant) talkTo('merchant'); openShop('market'); }
  else if (id === 'smith' || id === 'forge') setScene('smithy');
  else if (id === 'smithIn') openShop('smith');
  else if (id === 'stash') openStash();
  else talkTo(id);
}
function walkToChest(id) {
  const c = CHESTS.find(c => c.id === id), h = G.hero; if (!c) return;
  const key = chestKey(c);
  if (!BAG[key]) { showToast('Para abrir este baú o herói precisa de: ' + ITEM[key].name.toLowerCase()); return; }
  if (G.threat.phase !== 'none' || h.hidden || G.dying) { showToast('Agora não: o herói está ocupado'); return; }
  h.q = [{ k: 'call', fn: () => log('Você apontou o baú; o herói foi até lá com a ' + ITEM[key].name.toLowerCase() + '.') }, { k: 'go', to: [c.x, c.y], run: true }, { k: 'do', anim: 'search', dur: 1.2 }];
  h.cur = null; h.fight = null; A.manual = false; followBtn();
  showToast('O herói vai até o baú');
}
/* ---------------------------------------------------------------- shop */
function closeModal() { const m = $('modal'); m.hidden = true; m.textContent = ''; }
function modalHead(title, who) {
  const m = $('modal'); m.textContent = ''; m.hidden = false;
  const hd = document.createElement('header'), h3 = document.createElement('h3'), w = document.createElement('span'), c = document.createElement('span'), x = document.createElement('button');
  h3.textContent = title; w.className = 'who'; w.textContent = who; c.className = 'pill'; c.innerHTML = 'Moedas <b>' + G.coins + '</b>';
  x.className = 'btn'; x.type = 'button'; x.textContent = 'Fechar'; x.addEventListener('click', closeModal);
  hd.append(h3, w, c, x); const body = document.createElement('div'); body.className = 'body'; m.append(hd, body); return body;
}
function openShop(kind) {
  const S = SHOPS[kind], body = modalHead(S.name, S.who), grid = document.createElement('div'); grid.className = 'offers'; body.append(grid);
  for (const [id, price] of S.stock) {
    const it = ITEM[id], o = document.createElement('div'); o.className = 'offer r-' + it.r;
    const c = cellEl(id, 48); c.disabled = true;
    const t = document.createElement('div'), b = document.createElement('b'), sm = document.createElement('small');
    b.textContent = it.name; sm.textContent = RARITY[it.r].label + ' · ' + SLOT_LABEL[it.slot] + (it.st ? ' · ' + STAT_KEYS.filter(([k]) => it.st[k]).map(([k, l]) => (it.st[k] > 0 ? '+' : '') + it.st[k] + ' ' + l).join(', ') : ''); t.append(b, sm);
    const owned = EQUIP_SLOTS.includes(it.slot) && (BAG[id] || STASH[id]);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn primary'; btn.textContent = owned ? 'Já tem' : price + ' moedas';
    btn.disabled = owned || G.coins < price;
    btn.addEventListener('click', () => { if (G.coins < price) return; G.coins -= price; const where = giveItem(id); log('Comprou ' + it.name.toLowerCase() + ' por ' + price + ' moedas' + (where === 'stash' ? ' (foi para o baú: mochila cheia).' : '.'), 'find'); updateHUD(); openShop(kind); if (A.open) buildSlots(); });
    o.append(c, t, btn); grid.append(o);
  }
}
/* ---------------------------------------------------------------- base chest: move spare items between bag and chest */
function openStash() {
  const body = modalHead('Baú da base', 'Clique num item para levar de um lado para o outro'), wrap = document.createElement('div'); wrap.className = 'stash'; body.append(wrap);
  const sp = G.hero.spec, equipped = new Set(EQUIP_SLOTS.map(k => sp[k]).filter(Boolean));
  const side = (title, src, dst, canMove) => {
    const col = document.createElement('div'), h = document.createElement('h4'), g = document.createElement('div'); g.className = 'bag';
    h.textContent = title; col.append(h, g);
    for (const id of Object.keys(src).sort((a, b) => RORDER[ITEM[a].r] - RORDER[ITEM[b].r])) {
      const b = cellEl(id, 56); if (src[id] > 1) { const c = document.createElement('span'); c.className = 'cnt'; c.textContent = '×' + src[id]; b.append(c); }
      if (src === BAG && equipped.has(id)) { const e = document.createElement('span'); e.className = 'eqd'; e.textContent = 'E'; b.append(e); b.title += ' (equipado: não vai para o baú)'; }
      b.addEventListener('click', () => { if (!canMove(id)) return; dst[id] = (dst[id] || 0) + src[id]; delete src[id]; openStash(); if (A.open) buildSlots(); });
      g.append(b);
    }
    return col;
  };
  wrap.append(side('Mochila ' + bagUsed() + '/' + BAG_MAX, BAG, STASH, id => { if (equipped.has(id)) { showToast('Tire o item do herói antes de guardar'); return false; } return true; }),
    side('Baú', STASH, BAG, id => { if (!BAG[id] && bagUsed() >= BAG_MAX) { showToast('A mochila está cheia'); return false; } return true; }));
}
function buildPenalties() {
  const card = $('penCard'), ul = $('pens');
  card.hidden = !G.penalties.length; ul.textContent = '';
  for (const p of G.penalties.slice(0, 4)) {
    const li = document.createElement('li'); if (p.done) li.className = 'done';
    const lb = document.createElement('label'), cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = p.done;
    cb.addEventListener('change', () => { p.done = cb.checked; if (p.done) log('Você cumpriu a penalidade: ' + p.text, 'win'); buildPenalties(); });
    const sp = document.createElement('span'); sp.textContent = p.text;
    lb.append(cb, sp); li.append(lb); ul.append(li);
  }
}
function buildLook() {
  const box = $('look'); box.textContent = '';
  const sp = G.hero.spec;
  const group = (title, entries, key) => {
    const g = document.createElement('section'); g.className = 'slot';
    const h = document.createElement('h4'); h.textContent = title; g.append(h);
    const row = document.createElement('div'); row.className = 'swatches';
    entries.forEach(([value, label, color]) => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = color ? 'sw' : 'chip';
      b.setAttribute('aria-pressed', sp[key] === value);
      b.setAttribute('aria-label', label);
      b.title = label;
      if (color) b.style.background = color; else b.textContent = label;
      b.addEventListener('click', () => { sp[key] = value; buildLook(); buildDoll(); buildSlots(); });
      row.append(b);
    });
    g.append(row); box.append(g);
  };
  { const L = sp.model === 'f' ? HAIR_BY.f : ADV_HAIR; if (!L.some(h => h[0] === sp.hair)) sp.hair = L[0][0]; }
  group('Modelo', [['m', 'Aventureiro'], ['f', 'Guerreira']], 'model');
  if (sp.model === 'm' || sp.model === 'f') group('Cabelo', sp.model === 'f' ? HAIR_BY.f : ADV_HAIR, 'hair');
  if (sp.model === 'm') group('Barba', [[undefined, 'Sem barba'], ['goatee', 'Cavanhaque'], ['full', 'Barba cheia']], 'beard');
  group('Cor do cabelo', HAIRC.map((c, i) => [i, 'Cor ' + (i + 1), c]), 'hairColor');
  group('Pele', SKIN.map((c, i) => [i, 'Tom ' + (i + 1), c]), 'skin');
  group('Olhos', EYEC.map((c, i) => [i, 'Olhos ' + (i + 1), c]), 'eyes');
  group(sp.model === 'm' ? 'Cor-assinatura (túnica)' : sp.model === 'f' ? 'Cor-assinatura (saia)' : 'Cor-assinatura (roupa e armadura)', SIGC.map(c => [c, c, c]), 'sig');
}
function showTab(t) {
  for (const k of ['items', 'look']) {
    $('tab-' + k).setAttribute('aria-selected', k === t);
    $('panel-' + k).hidden = k !== t;
  }
}
function openEquip() {
  if (A.open) return;
  A.open = true;
  const cv = $('cv'), st = $('stage');
  /* zoom the map toward the hero, then show the close-up */
  if (A.heroBB) {
    const hx = ((A.heroBB[0] + A.heroBB[2]) / 2 - A.vxR) * A.scale, hy = ((A.heroBB[1] + A.heroBB[3]) / 2 - A.vyR) * A.scale;
    cv.style.transformOrigin = hx + 'px ' + hy + 'px';
  }
  st.classList.add('zoomed');
  E.face = G.hero.face + 0.3; E.auto = true; E.preview = null;
  buildDoll(); buildSlots(); buildLook(); updateStatus(); showTab('items');
  $('equip').hidden = false;
  requestAnimationFrame(() => $('equip').classList.add('in'));
  const sr = st.getBoundingClientRect();
  if (sr.top < 0 || sr.bottom > window.innerHeight) st.scrollIntoView({ block: 'start', behavior: 'smooth' });
  $('eqClose').focus({ preventScroll: true });
}
function closeEquip() {
  A.open = false;
  $('stage').classList.remove('zoomed');
  $('equip').classList.remove('in');
  setTimeout(() => { if (!A.open) $('equip').hidden = true; }, 220);
  $('invBtn').focus({ preventScroll: true });
}

/* ---------------------------------------------------------------- boot + loop */
/* ---------------------------------------------------------------- minimap */
const LANDMARKS_F = [[13, 13, 'Ruínas antigas'], [30.6, 27, 'Acampamento'], [-9.5, 7, 'Castelo'], [-2.5, 27.4, 'Mercado'], [28.6, -4.6, 'Aldeia goblin'], [-24.6, 0, 'Plantações']];
const LANDMARKS = [[29.5, 7.6, 'Refúgio'], [9.5, -4.6, 'Mercado'], [8.8, 15.1, 'Hospital'], [-9.5, 7.6, 'Zona Segura'], [14, 8, 'Cruzamento']];
const MM = { w: 288, h: 0, k: 1, img: null };
function buildMinimap() {
  const S = A.S, cv = $('mini');
  MM.k = MM.w / S.W; MM.h = Math.round(S.H * MM.k);
  cv.width = MM.w * 2; cv.height = MM.h * 2; cv.style.aspectRatio = MM.w + ' / ' + MM.h;
  const off = document.createElement('canvas'); off.width = S.W; off.height = S.H;
  const ctx = off.getContext('2d'); const id = ctx.createImageData(S.W, S.H); new Uint32Array(id.data.buffer).set(S.rb.col); ctx.putImageData(id, 0, 0);
  MM.img = off;
  if (MM.bound) return; MM.bound = true;
  cv.addEventListener('click', e => {
    const S = A.S;
    const r = cv.getBoundingClientRect();
    const bx = (e.clientX - r.left) / r.width * S.W, by = (e.clientY - r.top) / r.height * S.H;
    A.manual = true; A.vx = bx - A.vw / 2; A.vy = by - A.vh / 2; followBtn();
  });
}
function drawMinimap() {
  const cv = $('mini'); if (!MM.img) return;
  const ctx = cv.getContext('2d'), S = A.S, k = cv.width / S.W;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(MM.img, 0, 0, cv.width, cv.height);
  ctx.font = '600 ' + Math.round(cv.width / 26) + 'px "Pixelify Sans", monospace';
  ctx.textAlign = 'center';
  for (const [x, y, t] of SCENE === 'forest' ? LANDMARKS_F : SCENE === 'smithy' ? [] : LANDMARKS) {
    const [px, py] = proj(S.cam, x, y, 0);
    ctx.fillStyle = 'rgba(13,16,22,.75)'; const w = ctx.measureText(t).width + 10;
    ctx.fillRect(px * k - w / 2, py * k - 13 * k * 2.2, w, 22);
    ctx.fillStyle = '#ebe6da'; ctx.fillText(t, px * k, py * k - 13 * k * 2.2 + 16);
  }
  /* viewport and hero */
  ctx.strokeStyle = '#f2b24a'; ctx.lineWidth = 2;
  ctx.strokeRect(A.vxR * k, A.vyR * k, A.vw * k, A.vh * k);
  const h = curHero();
  const [hx, hy] = proj(S.cam, h.hidden ? NODES.DOOR[0] : h.x, h.hidden ? NODES.DOOR[1] : h.y, 0);
  ctx.fillStyle = '#f2b24a'; ctx.beginPath(); ctx.arc(hx * k, hy * k, 6, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#241a0a'; ctx.lineWidth = 2; ctx.stroke();
  if (SCENE === 'city') for (const z of G.zombies) { const [zx, zy] = proj(S.cam, z.x, z.y, 0); ctx.fillStyle = '#a5d65e'; ctx.fillRect(zx * k - 2, zy * k - 2, 4, 4); }
}
function followBtn() { $('followBtn').hidden = !A.manual; }

/* ---------------------------------------------------------------- boot + loop */
function boot() {
  onbStart();
  $('onbReplay').addEventListener('click', () => onbStart(true));
  loadFireSprite();
  setTimeout(boot2, 30);
}
async function boot2() {
  const cv = $('cv');
  A.ctx = cv.getContext('2d');
  const lab = $('loading');
  await loadAtlases(); await loadAtlases2(); await loadAtlases3();
  onbAtlasReady();
  A.S = await buildStaticAsync(A.a, f => { lab.textContent = 'Montando a cidade… ' + Math.round(f * 100) + '%'; });
  A.rb = new RB(A.S.W, A.S.H); A.rb.copyFrom(A.S.rb);
  G.hero = newHero({ name: 'Alex', model: 'm', skin: 0, hair: 'orig', hairColor: 3, eyes: 2, sig: '#560b28', body: 'jacket', weapon: 'machete', head: 'headlamp', back: 'backpack', acc: 'watch', legs: 'jeans', gun: null, neck: null });
  G.hero.x = NODES.PORCH[0]; G.hero.y = NODES.PORCH[1];
  onbApplyToHero();
  G.onLog = addFeed; G.onToast = showToast; G.onChange = () => { updateHUD(); updateStatus(); };
  G.onFind = notifyFind; G.onPenalty = t => { buildPenalties(); showToast('Penalidade: ' + t); };
  G.hp = maxHp();
  document.documentElement.style.setProperty('--ui-panel', 'url(' + UI_PANEL + ')');
  document.documentElement.style.setProperty('--ui-bar', 'url(' + UI_BAR + ')');
  $('hHeart').src = UI_HEART;
  ambientInit();
  $('hName').addEventListener('click', () => {
    const b = $('hName'), inp = document.createElement('input'); inp.value = G.hero.spec.name || 'Alex'; inp.maxLength = 16; inp.className = 'sw-name'; inp.setAttribute('aria-label', 'Nome do herói');
    const done = () => { G.hero.spec.name = inp.value.trim() || 'Alex'; inp.replaceWith(b); updateStatus(); };
    inp.addEventListener('blur', done); inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); e.stopPropagation(); });
    b.replaceWith(inp); inp.focus(); inp.select();
  });
  E.ctx = $('eqc').getContext('2d'); E.img = E.ctx.createImageData(E.w, E.h);
  resize();
  buildMinimap();
  window.addEventListener('resize', () => { resize(); });
  $('done').addEventListener('input', e => { G.week.done = +e.target.value; updateWeek(); });
  $('retry').addEventListener('click', () => { A.manual = false; followBtn(); if (SCENE === 'forest') { startWar(); updateHUD(); return; } G.firstHorde = true; startHorde(G.threat.phase !== 'held'); updateHUD(); });
  $('forgeOut').addEventListener('click', () => setScene('forest'));
  $('forgeShop').addEventListener('click', () => openShop('smith'));
  G.onCoins = () => updateHUD();
  $('equipBtn').addEventListener('click', openEquip);
  document.querySelectorAll('[data-scene]').forEach(b => b.addEventListener('click', () => setScene(b.dataset.scene)));
  $('invBtn').addEventListener('click', () => A.open ? closeEquip() : openEquip());
  $('followBtn').addEventListener('click', () => { A.manual = false; followBtn(); });
  $('eqClose').addEventListener('click', closeEquip);
  $('tab-items').addEventListener('click', () => showTab('items'));
  $('tab-look').addEventListener('click', () => showTab('look'));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && A.open) closeEquip();
    if ((e.key === 'i' || e.key === 'I') && !e.target.closest('input, textarea')) { A.open ? closeEquip() : openEquip(); }
  });
  $('rotL').addEventListener('click', () => { E.auto = false; E.face = Math.round(E.face / (Math.PI / 4)) * (Math.PI / 4) + Math.PI / 4; });
  $('rotR').addEventListener('click', () => { E.auto = false; E.face = Math.round(E.face / (Math.PI / 4)) * (Math.PI / 4) - Math.PI / 4; });
  $('rotAuto').addEventListener('click', () => { E.auto = !E.auto; $('rotAuto').setAttribute('aria-pressed', E.auto); });
  const eqc = $('eqc');
  eqc.addEventListener('pointerdown', e => { E.drag = e.clientX; E.auto = false; eqc.setPointerCapture(e.pointerId); });
  eqc.addEventListener('pointermove', e => { if (E.drag !== null) { E.face -= (e.clientX - E.drag) * 0.02; E.drag = e.clientX; } });
  eqc.addEventListener('pointerup', () => { E.drag = null; });
  document.querySelectorAll('[data-speed]').forEach(b => b.addEventListener('click', () => {
    G.speed = +b.dataset.speed;
    document.querySelectorAll('[data-speed]').forEach(x => x.setAttribute('aria-pressed', x === b));
  }));
  /* drag to look around the city; a click on the hero opens the inventory */
  const drag = { on: false, x: 0, y: 0, moved: 0 };
  cv.addEventListener('pointerdown', e => { if (A.open) return; drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.moved = 0; });
  cv.addEventListener('pointermove', e => {
    if (!drag.on) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.moved > 6) { if (!A.manual) { A.manual = true; followBtn(); } A.vx -= dx / A.scale; A.vy -= dy / A.scale; }
  });
  window.addEventListener('pointerup', () => { drag.on = false; });
  cv.addEventListener('click', e => {
    if (drag.moved > 6) return;
    const r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) / A.scale + A.vxR, y = (e.clientY - r.top) / A.scale + A.vyR;
    const hit = q => x >= q[0] - 3 && x <= q[2] + 3 && y >= q[1] - 3 && y <= q[3] + 3;
    if (SCENE !== 'city') for (const n of RU.npcBB) if (hit(n.bb)) { clickNpc(n.id); return; }
    if (SCENE === 'city') for (const c of RU.cityBB || []) if (hit(c.bb)) { c.kind === 'stash' ? openStash() : walkToChest(c.id); return; }
    if (!A.heroBB) return;
    const b = A.heroBB;
    if (x >= b[0] - 4 && x <= b[2] + 4 && y >= b[1] - 4 && y <= b[3] + 4) openEquip();
  });
  lab.remove();
  log('Bom dia. O herói vai saquear o mercado antes que a horda volte.', 'sys');
  lifeApply();
  /* phones: the hint speaks of touch, not of keys */
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) { const hn = document.querySelector('.hint'); if (hn) hn.textContent = 'Arraste para olhar a cidade · toque no herói para o inventário'; }
  updateWeek(); updateHUD();
  A.last = performance.now();
  requestAnimationFrame(loop);
  onbWorldReady();
}
/* switch between the city and the forest preview; each scenario is built once and kept */
const SCN = {};
async function setScene(name) {
  if (name === SCENE || A.switching) return;
  A.switching = true;
  document.querySelectorAll('[data-scene]').forEach(x => x.setAttribute('aria-pressed', x.dataset.scene === name));
  SCN[SCENE] = { S: A.S, rb: A.rb };
  const from = SCENE;
  SCENE = name; Object.assign(MAP, MAPS[name]);
  if (!SCN[name]) { showToast(name === 'forest' ? 'Carregando as ruínas…' : name === 'smithy' ? 'Entrando na forja…' : 'Voltando à cidade…'); await tick0(); const S = await buildStaticAsync(A.a); SCN[name] = { S, rb: new RB(S.W, S.H) }; }
  A.S = SCN[name].S; A.rb = SCN[name].rb; A.rb.copyFrom(A.S.rb); A.dirty = []; A.manual = false; A.snap = true; followBtn();
  if (name === 'forest' && from === 'smithy') { Object.assign(FH, { x: KG.forge.door[0] + 0.7, y: KG.forge.door[1], face: 0, anim: 'idle', wait: 2 }); }
  else if (name === 'forest') { if (!RU.foes.length) ruinsInit(); Object.assign(FH, { x: CAMP.home[0], y: CAMP.home[1], face: -2.3, anim: 'idle', wp: 0, wait: 1.5, dead: 0, hidden: false, flee: false, fight: null, atk: null }); if (A.open) closeEquip(); }
  ambientInit();
  $('sceneNote').hidden = name !== 'forest';
  $('sceneBar').hidden = name !== 'smithy';
  if (name === 'smithy' && !RU.said.smith) talkTo('smith');
  $('threatName').textContent = name === 'city' ? 'A Horda' : 'Guerra contra a aldeia goblin';
  closeModal(); updateHUD(); updateWeek();
  buildMinimap(); drawMinimap();
  A.switching = false;
}
function heroInYard() { const h = G.hero; return !h.hidden && h.x > YARD.x0 + 0.3 && h.x < YARD.x1 && h.y > YARD.y0 && h.y < YARD.y1 && !(h.cur && (h.cur.run || h.cur.carry)) && !h.carry; }
function step(dt, now) {
  if (A.switching) return;
  if (SCENE !== 'city') { SCENE === 'smithy' ? smithyTick(dt) : ruinsTick(dt); followCam(dt); renderWorld(now, dt); blit(now); updateBubbles(); if (A.open) renderCloseup(dt); if ((G.time * 2 | 0) !== UIS.hudT) { UIS.hudT = G.time * 2 | 0; updateHUD(); } return; }
  tick(dt);
  if (!G.firstHorde && G.time > 8 && heroInYard()) { G.firstHorde = true; startHorde(true); }
  followCam(dt);
  renderWorld(now, dt);
  blit(now);
  updateBubbles();
  if (A.open) renderCloseup(dt);
}
let hudT = 0;
let acc = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - A.last) / 1000); A.last = now;
  acc += dt;
  /* the art moves at 30 frames per second; skip frames on fast screens */
  if (acc >= 1 / 31) { const d = Math.min(0.05, acc); acc = 0; try { step(d, now); } catch (err) { console.error(err); } }
  hudT += dt; if (hudT > 0.25) { hudT = 0; updateHUD(); drawMinimap(); }
  requestAnimationFrame(loop);
}
window.LQ = { G, A, E, step, startHorde, openEquip, closeEquip, setScene };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
