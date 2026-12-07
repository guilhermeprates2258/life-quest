/* ================================================================ first launch: the app's opening
   splash → who you are (name, age) → your hero → the question round (Balance Wheel, a snapshot, the first
   Discovery questions) → into the world. It runs over the page while the map is still being built, so the
   wait for the city is spent on the opening. Everything is kept in this browser (localStorage) for now. */
const ONB = {
  step: 'splash', atlas: false, world: false, t: 0, raf: 0,
  data: null,              /* {name, age, spec, ratings[24], answers[]} */
  sel: 0, anim: 'idle', animT: 0, face: 0.35, q: 0,
};
const ONB_KEY = 'lq.onboarding.v2';
const ONB_STEPS = [['who', 'Você'], ['hero', 'Herói'], ['axes', 'Perguntas'], ['done', 'Início']];
const ONB_GEAR = { body: 'jacket', weapon: 'machete', head: 'headlamp', back: 'backpack', acc: 'watch', legs: 'jeans', gun: null, neck: null };
/* the Balance Wheel: the official taxonomy (4 axes, 11 dimensions, 24 micro-areas), same as src/domain/taxonomy.ts in the app.
   Areas are listed clockwise from the top; names are the self-explanatory "display" labels. */
const AXES = [
  { id: 'saude', name: 'Saúde', color: '#5fd38a', dark: '#1f4a33', icon: 'potion_s' },
  { id: 'rel', name: 'Relações', color: '#ff7a9c', dark: '#5a2233', icon: 'honey' },
  { id: 'pessoal', name: 'Desenv. Pessoal', color: '#b48cff', dark: '#36285c', icon: 'herb' },
  { id: 'prof', name: 'Desenv. Profissional', color: '#ffc457', dark: '#5a4115', icon: 'coin' },
];
const AREAS = [
  [0, 'Espiritualidade individual'], [0, 'Espiritualidade comunitária'],
  [1, 'Família'], [1, 'Vida amorosa'], [1, 'Amizades'],
  [1, 'Vida social (conexão)'], [1, 'Comunidade (pertencimento)'], [1, 'Sociedade (contribuição)'],
  [2, 'Bem-estar e autoestima'], [2, 'Propósito, sentido e coerência'], [2, 'Diversão'], [2, 'Hobbies'], [2, 'Novos interesses'], [2, 'Novas experiências'],
  [3, 'Fluxo mensal'], [3, 'Reservas e patrimônio'], [3, 'Capacitação técnica'], [3, 'Capacitação comportamental'], [3, 'Energia e motivação'], [3, 'Entregas'],
  [0, 'Repouso'], [0, 'Pausa e reflexão'], [0, 'Exercícios'], [0, 'Nutrição'],
].map(([axis, name]) => ({ name, axis }));
/* sample Discovery questions: the first is built from the person's own wheel, the rest are placeholders */
const ONB_QS = [
  { kind: 'anchor' },
  { text: 'Se daqui a um ano a sua vida estivesse do jeito que você quer, o que estaria diferente numa terça-feira comum?', chips: ['Mais tempo com quem amo', 'Trabalho com sentido', 'Corpo com energia', 'Dinheiro em ordem'] },
  { text: 'O que você já tentou mudar antes e não durou? O que fez você parar?', chips: ['Falta de tempo', 'Perdi o ritmo', 'Não via resultado', 'Era meta de outra pessoa'] },
];

function onbLoad() { try { const s = localStorage.getItem(ONB_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
function onbSave() { try { localStorage.setItem(ONB_KEY, JSON.stringify(ONB.data)); } catch (e) { /* private window: the opening still works, it just is not remembered */ } }
function onbFresh() {
  return { name: '', age: 25, spec: Object.assign({ name: '', model: 'm', skin: 1, hair: 'orig', hairColor: 3, eyes: 2, sig: '#3f8b85', beard: undefined }, ONB_GEAR), ratings: AREAS.map(() => null), answers: [], done: false };
}

/* ---------------------------------------------------------------- boot hooks (called from ui.js) */
function onbStart(force) {
  const saved = onbLoad();
  if (saved && saved.done && !force) { ONB.data = saved; return false; }
  ONB.data = saved && !force ? saved : onbFresh();
  $('onb').hidden = false; document.body.classList.add('onb-on');
  onbWire(); onbGo(ONB.data.name ? 'who' : 'splash', true);
  if (!ONB.raf) ONB.raf = requestAnimationFrame(onbTick);
  return true;
}
function onbAtlasReady() { ONB.atlas = true; onbRender(); }
function onbWorldReady() { ONB.world = true; const b = $('onbEnter'); if (b) { b.disabled = false; b.textContent = 'Entrar no mundo'; } }
/* the finished profile dresses the hero of the game */
function onbApplyToHero() {
  if (!ONB.data || !G.hero) return;
  const d = ONB.data, sp = G.hero.spec;
  for (const k of ['model', 'skin', 'hair', 'hairColor', 'eyes', 'sig', 'beard']) sp[k] = d.spec[k];
  sp.name = d.spec.name || d.name || sp.name;
  if (typeof updateStatus === 'function') updateStatus();
}

/* ---------------------------------------------------------------- navigation */
function onbGo(step, instant) {
  ONB.step = step;
  document.querySelectorAll('#onb .scr').forEach(s => { s.hidden = s.dataset.s !== step; if (!s.hidden && !instant) { s.classList.remove('in'); void s.offsetWidth; s.classList.add('in'); } });
  const idx = { splash: -1, who: 0, hero: 1, axes: 2, wheel: 2, snap: 2, disc: 2, done: 3 }[step];
  $('onbSteps').hidden = idx < 0;
  $('onbSteps').querySelectorAll('li').forEach((li, i) => { li.dataset.st = i < idx ? 'done' : i === idx ? 'now' : 'next'; });
  $('onbBack').hidden = step === 'splash';
  onbRender();
  const f = document.querySelector('#onb .scr:not([hidden]) [data-autofocus]'); if (f && !instant) setTimeout(() => f.focus(), 260);
}
const ONB_PREV = { who: 'splash', hero: 'who', axes: 'hero', wheel: 'axes', snap: 'wheel', disc: 'snap', done: 'disc' };

function onbWire() {
  if (ONB.wired) return; ONB.wired = true;
  const d = () => ONB.data;
  $('onbBack').addEventListener('click', () => { if (ONB.step === 'disc' && ONB.q > 0) { ONB.q--; onbRender(); return; } onbGo(ONB_PREV[ONB.step] || 'splash'); });
  $('onbStartBtn').addEventListener('click', () => onbGo('who'));
  /* who */
  const nm = $('onbName'), age = $('onbAge'), ageR = $('onbAgeR');
  nm.value = d().name; age.textContent = d().age; ageR.value = d().age;
  nm.addEventListener('input', () => { d().name = nm.value.replace(/\s+/g, ' ').slice(0, 24); onbSave(); onbRender(); });
  nm.addEventListener('keydown', e => { if (e.key === 'Enter' && !$('onbWhoNext').disabled) $('onbWhoNext').click(); });
  const setAge = v => { d().age = Math.max(10, Math.min(100, v | 0)); age.textContent = d().age; ageR.value = d().age; onbSave(); onbRender(); };
  ageR.addEventListener('input', () => setAge(+ageR.value));
  $('onbAgeM').addEventListener('click', () => setAge(d().age - 1));
  $('onbAgeP').addEventListener('click', () => setAge(d().age + 1));
  $('onbWhoNext').addEventListener('click', () => { if (!d().spec.name) d().spec.name = d().name.trim().split(' ')[0]; $('onbHeroName').value = d().spec.name; onbSave(); onbGo('hero'); });
  /* hero */
  $('onbHeroName').addEventListener('input', e => { d().spec.name = e.target.value.slice(0, 16); onbSave(); onbRender(); });
  document.querySelectorAll('#onb [data-anim]').forEach(b => b.addEventListener('click', () => { ONB.anim = b.dataset.anim; ONB.animT = 0; onbRender(); }));
  $('onbTurnL').addEventListener('click', () => { ONB.face += Math.PI / 4; });
  $('onbTurnR').addEventListener('click', () => { ONB.face -= Math.PI / 4; });
  document.querySelectorAll('#onb button.model').forEach(b => b.addEventListener('click', () => { const sp = d().spec, m = b.dataset.model; if (sp.model === m) return; sp.model = m; sp.hair = (m === 'f' ? HAIR_BY.f : ADV_HAIR)[0][0]; if (m === 'f') sp.beard = undefined; onbSave(); onbRender(); }));
  /* axis cards and the wheel legend */
  const blurb = { saude: 'Corpo, sono, energia e mente.', rel: 'Família, amigos e as pessoas perto.', pessoal: 'Propósito, aprendizado e valores.', prof: 'Trabalho, dinheiro e habilidades.' };
  for (const a of AXES) {
    const c = document.createElement('div'); c.className = 'axcard'; c.style.setProperty('--c', a.color);
    const b = document.createElement('b'); b.textContent = a.name; const sm = document.createElement('small'); sm.textContent = blurb[a.id];
    c.append(iconEl(a.icon, 32), b, sm); $('onbAxes4').append(c);
    const li = document.createElement('li'); li.style.setProperty('--c', a.color); li.textContent = a.name; $('onbLegend').append(li);
  }
  $('onbHeroNext').addEventListener('click', () => { ONB.anim = 'cheer'; ONB.animT = 0; onbSave(); setTimeout(() => { ONB.anim = 'idle'; onbGo('axes'); }, 900); });
  /* questions */
  $('onbAxesNext').addEventListener('click', () => { ONB.sel = Math.max(0, d().ratings.findIndex(v => v === null)); onbGo('wheel'); });
  const wc = $('onbWheel');
  const pick = e => {
    const r = wc.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1;
    const rr = Math.hypot(x, y) / 0.86; if (rr > 1.12 || rr < 0.16) return;
    const a = (Math.atan2(y, x) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2), i = Math.floor(a / (Math.PI * 2) * 24);
    ONB.sel = i; d().ratings[i] = Math.max(0, Math.min(10, Math.round((rr - 0.16) / 0.84 * 10)));
    onbSave(); onbRender();
  };
  let down = false;
  wc.addEventListener('pointerdown', e => { down = true; wc.setPointerCapture(e.pointerId); pick(e); });
  wc.addEventListener('pointermove', e => { if (down) pick(e); });
  wc.addEventListener('pointerup', () => { down = false; });
  wc.addEventListener('keydown', e => {
    const k = e.key, rt = d().ratings;
    if (k === 'ArrowRight' || k === 'ArrowDown') { ONB.sel = (ONB.sel + 1) % 24; e.preventDefault(); }
    else if (k === 'ArrowLeft' || k === 'ArrowUp') { ONB.sel = (ONB.sel + 23) % 24; e.preventDefault(); }
    else if (/^[0-9]$/.test(k)) { rt[ONB.sel] = +k; ONB.sel = (ONB.sel + 1) % 24; onbSave(); }
    else if (k === '+' || k === '=') rt[ONB.sel] = Math.min(10, (rt[ONB.sel] ?? 5) + 1);
    else if (k === '-') rt[ONB.sel] = Math.max(0, (rt[ONB.sel] ?? 5) - 1);
    else return;
    onbSave(); onbRender();
  });
  $('onbSlice').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; d().ratings[ONB.sel] = +b.dataset.v; const nx = d().ratings.findIndex(v => v === null); if (nx >= 0) ONB.sel = nx; onbSave(); onbRender(); });
  $('onbPrevA').addEventListener('click', () => { ONB.sel = (ONB.sel + 23) % 24; onbRender(); });
  $('onbNextA').addEventListener('click', () => { ONB.sel = (ONB.sel + 1) % 24; onbRender(); });
  $('onbFill').addEventListener('click', () => { d().ratings = d().ratings.map((v, i) => v ?? Math.round(3 + 6 * h2(i, 7, 3))); onbSave(); onbRender(); });
  $('onbWheelNext').addEventListener('click', () => onbGo('snap'));
  $('onbSnapNext').addEventListener('click', () => { ONB.q = 0; onbGo('disc'); });
  $('onbChips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const ta = $('onbAns'); ta.value = (ta.value ? ta.value.trim() + ' ' : '') + b.textContent + '.'; ta.dispatchEvent(new Event('input')); ta.focus(); });
  $('onbAns').addEventListener('input', e => { d().answers[ONB.q] = e.target.value.slice(0, 600); onbSave(); $('onbAnsNext').disabled = !d().answers[ONB.q] || d().answers[ONB.q].trim().length < 3; onbQuote(); });
  $('onbAnsNext').addEventListener('click', () => { if (ONB.q < ONB_QS.length - 1) { ONB.q++; onbRender(); onbGo('disc'); } else onbGo('done'); });
  $('onbSkip').addEventListener('click', () => { d().answers[ONB.q] = ''; if (ONB.q < ONB_QS.length - 1) { ONB.q++; onbGo('disc'); } else onbGo('done'); });
  $('onbEnter').addEventListener('click', onbFinish);
  $('onbAgain').addEventListener('click', () => { closeOnbAndRestart(); });
}
function closeOnbAndRestart() { ONB.data = onbFresh(); onbSave(); $('onbName').value = ''; $('onbHeroName').value = ''; onbGo('splash'); }
function onbFinish() {
  if (!ONB.world) return;
  ONB.data.done = true; onbSave(); onbApplyToHero();
  const o = $('onb'); o.classList.add('out');
  setTimeout(() => { o.hidden = true; o.classList.remove('out'); document.body.classList.remove('onb-on'); cancelAnimationFrame(ONB.raf); ONB.raf = 0; if (typeof resize === 'function') resize(); }, 650);
  if (G && G.onToast) G.onToast('Bem-vindo, ' + (ONB.data.spec.name || ONB.data.name) + '!');
}

/* ---------------------------------------------------------------- what each screen shows */
function onbRender() {
  const d = ONB.data; if (!d) return;
  const okName = d.name.trim().length >= 2;
  $('onbWhoNext').disabled = !okName;
  $('onbHello').textContent = okName ? 'Prazer, ' + d.name.trim().split(' ')[0] + '.' : 'Digite como você quer ser chamado.';
  $('onbAgeHint').textContent = d.age < 18 ? 'Metas pensadas para quem ainda está na escola ou começando.' : d.age < 30 ? 'Fase de construir base: estudo, carreira e hábitos.' : d.age < 50 ? 'Fase de consolidar: carreira, família e saúde.' : 'Fase de colher e cuidar: saúde, legado e tempo livre.';
  if (ONB.step === 'hero') onbHeroOptions();
  if (ONB.step === 'wheel') onbWheelUI();
  if (ONB.step === 'snap') onbSnap();
  if (ONB.step === 'disc') onbDisc();
  if (ONB.step === 'done') onbDone();
  $('onbHeroWait').hidden = ONB.atlas;
}
/* ---- hero options: model cards, hair, beard, colors */
function onbHeroOptions() {
  const sp = ONB.data.spec, box = $('onbLook');
  if (ONB.lookKey === JSON.stringify(sp)) return; ONB.lookKey = JSON.stringify(sp);
  box.textContent = '';
  const group = (title, entries, key, kind) => {
    const g = document.createElement('div'); g.className = 'opt';
    const h = document.createElement('h4'); h.textContent = title; g.append(h);
    const row = document.createElement('div'); row.className = kind === 'sw' ? 'sws' : 'chips';
    for (const [value, label, color] of entries) {
      const b = document.createElement('button'); b.type = 'button'; b.className = kind === 'sw' ? 'sw' : 'chip';
      b.setAttribute('aria-pressed', sp[key] === value); b.setAttribute('aria-label', label); b.title = label;
      if (kind === 'sw') b.style.setProperty('--c', color); else b.textContent = label;
      b.addEventListener('click', () => { sp[key] = value; if (key === 'model') { const L = value === 'f' ? HAIR_BY.f : ADV_HAIR; sp.hair = L[0][0]; if (value === 'f') sp.beard = undefined; } onbSave(); onbRender(); });
      row.append(b);
    }
    g.append(row); box.append(g);
  };
  group('Cabelo', sp.model === 'f' ? HAIR_BY.f : ADV_HAIR, 'hair');
  if (sp.model === 'm') group('Barba', [[undefined, 'Sem barba'], ['goatee', 'Cavanhaque'], ['full', 'Barba cheia']], 'beard');
  group('Cor do cabelo', HAIRC.map((c, i) => [i, 'Cor ' + (i + 1), c]), 'hairColor', 'sw');
  group('Tom de pele', SKIN.map((c, i) => [i, 'Tom ' + (i + 1), c]), 'skin', 'sw');
  group('Olhos', EYEC.map((c, i) => [i, 'Olhos ' + (i + 1), c]), 'eyes', 'sw');
  group(sp.model === 'm' ? 'Cor-assinatura (túnica)' : 'Cor-assinatura (saia)', SIGC.map(c => [c, c, c]), 'sig', 'sw');
  document.querySelectorAll('#onb [data-model]').forEach(b => b.setAttribute('aria-pressed', b.dataset.model === sp.model));
}
/* ---- the wheel */
function onbWheelUI() {
  const d = ONB.data, i = ONB.sel, A = AREAS[i], ax = AXES[A.axis], v = d.ratings[i];
  const n = d.ratings.filter(x => x !== null).length;
  $('onbWheelCount').textContent = n + ' de 24';
  $('onbWheelBar').style.setProperty('--p', (n / 24 * 100) + '%');
  $('onbAreaAxis').textContent = ax.name; $('onbAreaAxis').style.color = ax.color;
  $('onbAreaName').textContent = A.name;
  $('onbAreaVal').textContent = v === null ? '–' : v;
  const sl = $('onbSlice'); if (!sl.children.length) for (let k = 0; k <= 10; k++) { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = k; b.textContent = k; b.setAttribute('aria-label', 'Nota ' + k); sl.append(b); }
  sl.style.setProperty('--ac', ax.color);
  [...sl.children].forEach((b, k) => { b.setAttribute('aria-pressed', v === k); b.classList.toggle('on', v !== null && k <= v); });
  $('onbWheelNext').disabled = n < 24;
  $('onbWheelNext').textContent = n < 24 ? 'Faltam ' + (24 - n) : 'Ver meu retrato';
  onbDrawWheel();
}
function onbDrawWheel() {
  const c = $('onbWheel'), W = c.width, H = c.height, ctx = c.getContext('2d');
  if (!ONB.wImg || ONB.wImg.width !== W) ONB.wImg = ctx.createImageData(W, H);
  const buf = new Uint32Array(ONB.wImg.data.buffer), d = ONB.data, cx = W / 2, cy = H / 2, R = W / 2 * 0.86, r0 = R * 0.16;
  const P = AXES.map(a => ({ c: packHex(a.color), d: packHex(a.dark), m: packHex(mixHex(a.color, '#0b0f1e', 0.55)) }));
  const ring = packHex('#26304f'), bg = 0, hub = packHex('#0e1428'), selE = packHex('#ffffff');
  const pulse = 0.5 + 0.5 * Math.sin(ONB.t * 5);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, rr = Math.hypot(dx, dy), k = y * W + x;
    if (rr > R + 1) { buf[k] = bg; continue; }
    if (rr < r0) { buf[k] = rr > r0 - 1.5 ? ring : hub; continue; }
    const a = (Math.atan2(dy, dx) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2), i = Math.floor(a / (Math.PI * 2) * 24), ar = AREAS[i].axis, v = d.ratings[i];
    const t = (rr - r0) / (R - r0), lvl = t * 10;
    const edgeA = Math.abs(((a / (Math.PI * 2) * 24) % 1) - 0.5) > 0.5 - 0.9 / (rr * Math.PI * 2 / 24);
    let col;
    if (v !== null && lvl <= v) col = (Math.floor(lvl) % 2) ? P[ar].c : packHex(mixHex(AXES[ar].color, '#ffffff', 0.12));
    else col = P[ar].d;
    if (Math.abs(lvl - Math.round(lvl)) < 0.06 && lvl > 0.3) col = v !== null && lvl <= v ? P[ar].m : ring;
    if (edgeA) col = packHex('#070a14');
    if (i % 6 === 0 && Math.abs(((a / (Math.PI * 2) * 24) % 1)) < 1.6 / (rr * Math.PI * 2 / 24)) col = packHex('#c9d4ff');
    if (rr > R - 1.2) col = P[ar].c;
    if (i === ONB.sel && (edgeA || rr > R - 2.2) && pulse > 0.35) col = selE;
    buf[k] = col;
  }
  ctx.putImageData(ONB.wImg, 0, 0);
}
/* ---- snapshot: averages per axis, best and worst areas */
function onbStats() {
  const d = ONB.data, r = d.ratings.map(v => v ?? 0);
  const ax = AXES.map((a, ai) => { const vs = r.slice(ai * 6, ai * 6 + 6); return { a, avg: vs.reduce((s, v) => s + v, 0) / 6 }; });
  const idx = r.map((v, i) => i), hi = idx.slice().sort((a, b) => r[b] - r[a]), lo = idx.slice().sort((a, b) => r[a] - r[b]);
  return { r, ax, best: hi.slice(0, 3), worst: lo.slice(0, 3) };
}
function onbSnap() {
  const S = onbStats(), box = $('onbAxBars'); box.textContent = '';
  for (const { a, avg } of S.ax) {
    const row = document.createElement('div'); row.className = 'axbar'; row.style.setProperty('--c', a.color);
    const n = document.createElement('span'); n.textContent = a.name;
    const bar = document.createElement('i'); bar.style.setProperty('--p', (avg * 10) + '%');
    const v = document.createElement('b'); v.textContent = avg.toFixed(1);
    row.append(n, bar, v); box.append(row);
  }
  const list = (el, ids) => { el.textContent = ''; for (const i of ids) { const li = document.createElement('li'); li.style.setProperty('--c', AXES[AREAS[i].axis].color); li.textContent = AREAS[i].name; const b = document.createElement('b'); b.textContent = S.r[i]; li.append(b); el.append(li); } };
  list($('onbBest'), S.best); list($('onbWorst'), S.worst);
}
/* ---- discovery: the anchored question and two placeholders, with the evidence rule shown live */
function onbDisc() {
  const d = ONB.data, q = ONB_QS[ONB.q], S = onbStats();
  let text = q.text, chips = q.chips;
  if (q.kind === 'anchor') {
    const lo = S.worst[0], hi = S.best[0];
    text = `Você deu ${S.r[lo]} para ${AREAS[lo].name} e ${S.r[hi]} para ${AREAS[hi].name}. O que segura essa diferença?`;
    chips = ['Falta de tempo', 'Não é prioridade agora', 'Não sei por onde começar', 'Outra pessoa depende de mim'];
  }
  $('onbQNum').textContent = (ONB.q + 1) + ' de 7';
  $('onbQBar').style.setProperty('--p', ((ONB.q + 1) / 7 * 100) + '%');
  $('onbQText').textContent = text;
  const ch = $('onbChips'); ch.textContent = '';
  for (const c of chips) { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = c; ch.append(b); }
  const ta = $('onbAns'); ta.value = d.answers[ONB.q] || '';
  $('onbAnsNext').disabled = ta.value.trim().length < 3;
  $('onbAnsNext').textContent = ONB.q < ONB_QS.length - 1 ? 'Responder' : 'Concluir rodada';
  $('onbAiNote').hidden = ONB.q < ONB_QS.length - 1;
  onbQuote();
}
/* the insight card quotes the person, never more than 15 words: the same rule the Discovery agent will follow */
function onbQuote() {
  const a = (ONB.data.answers[ONB.q] || '').trim(), card = $('onbInsight');
  if (a.length < 3) { card.hidden = true; return; }
  const words = a.split(/\s+/), q = words.slice(0, 15).join(' ') + (words.length > 15 ? '…' : '');
  card.hidden = false; $('onbQuote').textContent = '“' + q + '”';
}
/* ---- the end card */
function onbDone() {
  const d = ONB.data, S = onbStats();
  $('onbCardName').textContent = d.spec.name || d.name;
  $('onbCardSub').textContent = d.name.trim() + ' · ' + d.age + ' anos · Nível 1';
  const box = $('onbCardAx'); box.textContent = '';
  for (const { a, avg } of S.ax) { const row = document.createElement('div'); row.className = 'axbar mini'; row.style.setProperty('--c', a.color); const n = document.createElement('span'); n.textContent = a.name; const bar = document.createElement('i'); bar.style.setProperty('--p', (avg * 10) + '%'); row.append(n, bar); box.append(row); }
  $('onbFocus').textContent = AREAS[S.worst[0]].name + ', ' + AREAS[S.worst[1]].name + ' e ' + AREAS[S.worst[2]].name;
  const b = $('onbEnter'); b.disabled = !ONB.world; b.textContent = ONB.world ? 'Entrar no mundo' : 'Montando o mundo…';
}

/* ---------------------------------------------------------------- the animated parts: sky, portal, hero */
function onbTick(now) {
  const dt = Math.min(0.05, (now - (ONB.last || now)) / 1000); ONB.last = now; ONB.t += dt; ONB.animT += dt;
  if (!$('onb').hidden) {
    onbSky();
    if (ONB.step === 'splash') onbSplashArt();
    if (ONB.step === 'hero') { onbHeroCanvas($('onbHeroCv'), ONB.data.spec, ONB.anim, ONB.animT, ONB.face, 2); for (const c of document.querySelectorAll('#onb canvas[data-model]')) onbHeroCanvas(c, Object.assign({}, ONB.data.spec, { model: c.dataset.model, hair: c.dataset.model === ONB.data.spec.model ? ONB.data.spec.hair : (c.dataset.model === 'f' ? HAIR_BY.f : ADV_HAIR)[0][0], beard: c.dataset.model === 'm' ? ONB.data.spec.beard : undefined }), 'idle', ONB.t, 0.35, 1); }
    if (ONB.step === 'wheel' && Math.floor(ONB.t * 10) !== ONB.wt) { ONB.wt = Math.floor(ONB.t * 10); onbDrawWheel(); }
    if (ONB.step === 'disc' || ONB.step === 'axes' || ONB.step === 'snap') onbHeroCanvas($('onbGuide'), ONB.data.spec, 'idle', ONB.t, 0.35, 1);
    if (ONB.step === 'done') onbHeroCanvas($('onbCardCv'), ONB.data.spec, 'cheer', ONB.t, 0.35, 2);
    if (ONB.anim === 'attack' && ONB.animT > 0.8) ONB.animT = 0;
  }
  ONB.raf = requestAnimationFrame(onbTick);
}
/* the hero, drawn with the same sprites and tints as the game */
function onbHeroCanvas(c, spec, anim, t, face, s) {
  if (!c || !ONB.atlas) return;
  const W = c.width, H = c.height, ctx = c.getContext('2d');
  if (!c._img) { c._img = ctx.createImageData(W, H); c._buf = new Uint32Array(c._img.data.buffer); }
  const buf = c._buf; buf.fill(0);
  const full = lookSpec(Object.assign({}, ONB_GEAR, spec));
  const st = { anim, face, atk: anim === 'attack' ? { s: Math.min(0.999, (t % 0.8) / 0.7) } : null };
  const hf = heroFrame(st, t, full.model);
  drawHeroScaled(buf, W, H, heroPixels(full), hf.f, hf.abs ? false : faceLeft(face), W >> 1, H - 6 * s + (hf.dy || 0) * s, s);
  ctx.putImageData(c._img, 0, 0);
}
/* a low-resolution night sky: dithered gradient, twinkling stars, a skyline with lit windows and a neon grid floor */
function onbSky() {
  const c = $('onbSky'); if (!c) return;
  const W = c.width, H = c.height, ctx = c.getContext('2d');
  if (!ONB.sky) { ONB.sky = ctx.createImageData(W, H); ONB.skyB = new Uint32Array(ONB.sky.data.buffer); ONB.stars = Array.from({ length: 90 }, (_, i) => [h2(i, 1, 5) * W | 0, h2(i, 2, 5) * H * 0.62 | 0, h2(i, 3, 5)]); }
  const b = ONB.skyB, top = [5, 7, 18], mid = [22, 17, 58], low = [70, 30, 92], hz = Math.floor(H * 0.68);
  const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < H; y++) {
    const f = Math.min(1, y / hz);
    for (let x = 0; x < W; x++) {
      const th = (B4[((y & 3) << 2) | (x & 3)] / 16 - 0.5) * 0.12, g = Math.max(0, Math.min(1, f + th));
      const A = g < 0.6 ? top : mid, Bc = g < 0.6 ? mid : low, u = g < 0.6 ? g / 0.6 : (g - 0.6) / 0.4;
      const r = A[0] + (Bc[0] - A[0]) * u, gg = A[1] + (Bc[1] - A[1]) * u, bb = A[2] + (Bc[2] - A[2]) * u;
      b[y * W + x] = 0xff000000 | (bb << 16) | (gg << 8) | r;
    }
  }
  for (const [x, y, k] of ONB.stars) { const tw = Math.sin(ONB.t * (1 + k * 3) + k * 20); if (tw > -0.3) { b[y * W + x] = tw > 0.7 ? 0xffffffff : 0xffd9c8b8; if (k > 0.85 && tw > 0.6) { if (x > 0) b[y * W + x - 1] = 0xff9a7a6a; if (x < W - 1) b[y * W + x + 1] = 0xff9a7a6a; } } }
  /* skyline */
  for (let x = 0; x < W; x++) {
    const bx = Math.floor(x / 9), hgt = 10 + Math.floor(h2(bx, 4, 6) * 30) + (bx % 5 === 2 ? 16 : 0), y0 = hz - hgt;
    for (let y = y0; y < hz; y++) {
      let c2 = 0xff2a1410;
      if ((x % 9) > 1 && (x % 9) < 7 && (y - y0) > 2 && (y - y0) % 4 === 1 && (x % 2) === 0) { const lit = h2(x, y, 7 + Math.floor(ONB.t * 0.3) % 3) > 0.62; if (lit) c2 = h2(x, y, 9) > 0.5 ? 0xff59c7ff : 0xffffe25e; }
      b[y * W + x] = c2;
    }
  }
  /* neon grid floor, scrolling toward the viewer */
  for (let y = hz; y < H; y++) {
    const z = (y - hz + 1) / (H - hz), dep = 1 / z;
    for (let x = 0; x < W; x++) {
      let c2 = 0xff1a0a0e;
      const gx = ((x - W / 2) * dep * 0.06), lineV = Math.abs(gx - Math.round(gx)) < 0.035 * dep;
      const gz = dep * 2 + ONB.t * 1.2, lineH = Math.abs(gz - Math.round(gz)) < 0.045 * dep;
      /* lines fade toward the horizon; cyan-violet, not hot pink */
      if (lineV || lineH) c2 = y === hz ? 0xffffd9a6 : z > 0.45 ? 0xff9a5a6e : z > 0.15 ? 0xff7a3f58 : 0xff5a2a44;
      if (y - hz < 2) c2 = 0xffe0a0c0;
      b[y * W + x] = c2;
    }
  }
  ctx.putImageData(ONB.sky, 0, 0);
}
/* the splash: the portal from the game, with the default hero walking up to it */
function onbSplashArt() {
  const c = $('onbPortal'); if (!c || !ATLAS.portal) return;
  const W = c.width, H = c.height, ctx = c.getContext('2d');
  if (!c._img) { c._img = ctx.createImageData(W, H); c._buf = new Uint32Array(c._img.data.buffer); }
  const buf = c._buf; buf.fill(0);
  const f = Math.floor(ONB.t * 10) % PORTAL.n, src = ATLAS.portal.px, aw = ATLAS.portal.w, s = 2;
  const ox = (W - PORTAL.w * s) >> 1, oy = H - PORTAL.h * s - 4;
  for (let y = 0; y < PORTAL.h; y++) for (let x = 0; x < PORTAL.w; x++) { const v = src[y * aw + f * PORTAL.w + x]; if (!v) continue; for (let u = 0; u < s; u++) for (let w = 0; w < s; w++) buf[(oy + y * s + w) * W + ox + x * s + u] = v; }
  if (ONB.atlas) { const sp = lookSpec(Object.assign({}, ONB_GEAR, ONB.data.spec)), hf = heroFrame({ anim: 'idle', face: -Math.PI / 2 - 0.3 }, ONB.t, sp.model); drawHeroScaled(buf, W, H, heroPixels(sp), hf.f, hf.abs ? false : faceLeft(-Math.PI / 2 - 0.3), W >> 1, H - 8, 2); }
  ctx.putImageData(c._img, 0, 0);
}

/* ---------------------------------------------------------------- real life → world (set by the app's /jogo route)
   The world moves only when life moves: coins come from the XP earned in real check-ins, the level is the real
   level, and what was earned since the last visit is announced. Without the app (the standalone prototype) nothing
   changes. */
function lifeApply() {
  const L = window.LQ_LIFE;
  if (!L || typeof L.level !== 'number') return;
  G.coins = 60 + Math.floor(L.xp / 2);
  const pill = $('lifeLv');
  if (pill) { pill.hidden = false; $('lifeLvN').textContent = String(L.level); }
  /* the week's defence is the real week: planned and done come from the person's check-ins, not a slider */
  if (typeof L.weekPlanned === 'number') {
    G.week.planned = Math.max(0, L.weekPlanned); G.week.done = Math.min(L.weekDone || 0, G.week.planned);
    const sl = $('done');
    if (sl) { sl.max = String(Math.max(1, G.week.planned)); sl.value = String(G.week.done); sl.disabled = true; sl.title = 'Vem dos seus check-ins da vida real'; }
  }
  if (L.gainedXp > 0) {
    const c = Math.floor(L.gainedXp / 2);
    log('Sua vida real avançou: +' + L.gainedXp + ' XP desde a última visita (+' + c + ' moedas).', 'win');
    toast('Vida real: +' + L.gainedXp + ' XP · +' + c + ' moedas');
  } else if (L.weekPlanned > 0) {
    log('Esta semana: ' + L.weekDone + ' de ' + L.weekPlanned + ' passos da vida real. O mundo anda quando você anda.', 'sys');
  }
}
