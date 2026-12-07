'use strict';
/* =====================================================================
   ITEMS — catalog, rarity, hero stats and the bag.
   Every item has an icon (pack art or drawn), a rarity, the stats it adds
   and, for the slots the sprite can show, a "look" (the sprite variant).
   ===================================================================== */
const RARITY = {
  comum: { label: 'Comum', color: '#58b368' },
  raro: { label: 'Raro', color: '#4a8fe0' },
  lendario: { label: 'Lendário', color: '#e8b84a' },
  unico: { label: 'Único', color: '#e0453a' },
};
const SLOT_LABEL = { weapon: 'Arma', gun: 'Arma de fogo', body: 'Corpo', legs: 'Calça', head: 'Cabeça', neck: 'Pescoço', back: 'Costas', acc: 'Acessório', key: 'Chave', use: 'Consumível' };
const EQUIP_SLOTS = ['weapon', 'gun', 'head', 'neck', 'body', 'legs', 'back', 'acc'];
const STAT_KEYS = [['hp', 'Vida'], ['atk', 'Ataque'], ['def', 'Defesa'], ['agi', 'Agilidade'], ['per', 'Percepção']];
const BASE_STATS = { hp: 100, atk: 6, def: 3, agi: 5, per: 4 };

const ITEM_LIST = [
  /* melee */
  { id: 'pipe', slot: 'weapon', r: 'comum', name: 'Cano de ferro', st: { atk: 3 }, d: 'Arrancado de um encanamento do mercado. Pesado, mas nunca quebra.' },
  { id: 'bat', slot: 'weapon', r: 'comum', name: 'Taco de beisebol', st: { atk: 4, agi: 1 }, d: 'Leve e rápido. Bom para manter distância.' },
  { id: 'machete', slot: 'weapon', r: 'raro', name: 'Facão', st: { atk: 6, agi: 2 }, d: 'Abre caminho no mato e na horda. A arma de todo dia.' },
  { id: 'axe', slot: 'weapon', r: 'raro', name: 'Machado de incêndio', st: { atk: 8, agi: -1 }, d: 'Tirado da parede do hospital. Golpe lento, estrago grande.' },
  { id: 'sword_iron', slot: 'weapon', r: 'comum', name: 'Espada de ferro', look: 'machete', st: { atk: 5, def: 1 }, d: 'Lâmina simples de ferreiro, equilibrada.' },
  { id: 'sword_steel', slot: 'weapon', r: 'raro', name: 'Espada de aço azul', look: 'machete', st: { atk: 8, agi: 1 }, d: 'Aço temperado que segura o fio por semanas.' },
  { id: 'dawnblade', slot: 'weapon', r: 'lendario', name: 'Lâmina do Amanhecer', look: 'machete', st: { atk: 12, per: 2 }, d: 'Brilha fraco antes de cada horda. Dizem que foi forjada para quem cumpre o que promete.' },
  { id: 'gateaxe', slot: 'weapon', r: 'lendario', name: 'O Machado do Portão', st: { atk: 13, def: 2 }, d: 'Recompensa do marco real do clímax. Cada entalhe é uma semana em que você não desistiu.' },
  { id: 'signedbat', slot: 'weapon', r: 'unico', name: 'O Taco Assinado', st: { atk: 10, agi: 3, per: 2 }, d: 'Só existe um. Vem de vencer as 8 hordas sem recuo.' },
  /* firearms (carried, not drawn yet) */
  { id: 'pistol', slot: 'gun', r: 'comum', name: 'Pistola P80', st: { atk: 4 }, d: 'Barulhenta. Atrai mais zumbis do que derruba, mas salva no aperto.' },
  { id: 'revolver', slot: 'gun', r: 'raro', name: 'Revólver .45', st: { atk: 6, per: 1 }, d: 'Seis tiros. Cada um precisa contar.' },
  { id: 'shotgun', slot: 'gun', r: 'raro', name: 'Espingarda', st: { atk: 9, agi: -2 }, d: 'Limpa a frente do portão. Recarga lenta.' },
  { id: 'ak', slot: 'gun', r: 'lendario', name: 'Fuzil da Zona Segura', st: { atk: 12, agi: -1, per: 1 }, d: 'Deixado na base militar. Prova de que alguém lá ainda resiste.' },
  /* body */
  { id: 'tee', slot: 'body', r: 'comum', name: 'Camiseta e jeans', st: { def: 1, agi: 1 }, d: 'A roupa do primeiro dia.' },
  { id: 'hoodie', slot: 'body', r: 'comum', name: 'Moletom', st: { def: 2 }, d: 'Esquenta nas noites de vigia.' },
  { id: 'jacket', slot: 'body', r: 'raro', name: 'Jaqueta, luvas e botas', st: { def: 4, hp: 10 }, d: 'Couro grosso: mordida não atravessa.' },
  { id: 'vest', slot: 'body', r: 'raro', name: 'Colete acolchoado', st: { def: 6, agi: -1 }, d: 'Feito com espuma de colchão e fita. Feio e eficiente.' },
  { id: 'leather', slot: 'body', r: 'raro', name: 'Peitoral de couro', look: 'vest', st: { def: 5, agi: 1 }, d: 'Achado nas ruínas da floresta. Antigo, mas firme.' },
  { id: 'plate', slot: 'body', r: 'lendario', name: 'Armadura de placas', look: 'vest', st: { def: 10, hp: 20, agi: -2 }, d: 'Pesada. Quem veste não recua.' },
  { id: 'cape', slot: 'body', r: 'lendario', name: 'Capa de lona', st: { def: 5, agi: 2, hp: 10 }, d: 'Lona de caminhão costurada à mão. Marca de quem chegou ao clímax.' },
  /* legs */
  { id: 'jeans', slot: 'legs', r: 'comum', name: 'Calça jeans', st: { def: 1 }, d: 'Resistente o bastante.' },
  { id: 'cargo', slot: 'legs', r: 'raro', name: 'Calça cargo', st: { def: 2, per: 1 }, d: 'Bolsos para tudo que aparece no caminho.' },
  { id: 'tactical', slot: 'legs', r: 'lendario', name: 'Calça tática', st: { def: 3, agi: 3 }, d: 'Reforço nos joelhos. Correr nunca foi tão fácil.' },
  /* head */
  { id: 'headlamp', slot: 'head', r: 'raro', name: 'Lanterna de cabeça', st: { per: 3 }, d: 'Ilumina o caminho à noite e acha o que estava escondido.' },
  { id: 'helmet', slot: 'head', r: 'lendario', name: 'Capacete antimotim', st: { def: 4, hp: 10 }, d: 'Viseira arranhada, mas inteira.' },
  /* neck */
  { id: 'scarf', slot: 'neck', r: 'comum', name: 'Cachecol vermelho', st: { def: 1, hp: 5 }, d: 'Tricotado por alguém que ficou para trás.' },
  { id: 'scarfw', slot: 'neck', r: 'raro', name: 'Cachecol do Andarilho', st: { agi: 2, per: 1 }, d: 'Leve e quente. Cheira a fumaça de fogueira.' },
  { id: 'cloak', slot: 'neck', r: 'lendario', name: 'Manto da Noite', st: { agi: 3, def: 2 }, d: 'Os zumbis custam a ver quem o veste.' },
  /* back */
  { id: 'backpack', slot: 'back', r: 'comum', name: 'Mochila', st: { per: 1 }, d: 'Cabe o saque de um dia.' },
  { id: 'trailpack', slot: 'back', r: 'raro', name: 'Mochila de trilha', look: 'backpack', st: { per: 2, hp: 5 }, d: 'Alças acolchoadas e bolso de água.' },
  /* accessories */
  { id: 'watch', slot: 'acc', r: 'comum', name: 'Relógio de pulso', look: null, st: { agi: 1 }, d: 'Ainda marca a hora certa. Ajuda a não perder o horário de voltar.' },
  { id: 'compass', slot: 'acc', r: 'raro', name: 'Bússola de bolso', look: null, st: { per: 2 }, d: 'Aponta para o norte e, às vezes, para baús esquecidos.' },
  { id: 'beltradio', slot: 'acc', r: 'raro', name: 'Rádio de cintura', st: { per: 2, def: 1 }, d: 'Pega as transmissões da Zona Segura.' },
  { id: 'opradio', slot: 'acc', r: 'unico', name: 'Rádio do Operador', st: { per: 4, hp: 10 }, d: 'Segredo: "Alguém do outro lado do rádio quer ouvir você toda semana."' },
  /* keys and consumables */
  { id: 'key_rust', slot: 'key', r: 'comum', name: 'Chave enferrujada', d: 'Abre um baú comum escondido em algum lugar do mapa.' },
  { id: 'key_bronze', slot: 'key', r: 'raro', name: 'Chave de bronze', d: 'Abre um baú raro. O herói sabe que ele existe, não onde.' },
  { id: 'key_gold', slot: 'key', r: 'lendario', name: 'Chave dourada', d: 'Abre o baú lendário. Poucos chegam até ele.' },
  { id: 'bandage', slot: 'use', r: 'comum', name: 'Bandagem', st: { hp: 30 }, d: 'Recupera 30 de vida. Usada sozinha quando a vida fica baixa.' },
  { id: 'potion_s', slot: 'use', r: 'comum', name: 'Poção pequena', st: { hp: 35 }, d: 'Vermelha e amarga. Recupera 35 de vida.' },
  { id: 'potion_l', slot: 'use', r: 'raro', name: 'Poção grande', st: { hp: 80 }, d: 'A receita é segredo da Lia. Recupera 80 de vida.' },
  { id: 'honey', slot: 'use', r: 'comum', name: 'Favo de mel', st: { hp: 20 }, d: 'Doce e leve para a caminhada. Recupera 20 de vida.' },
  { id: 'herb', slot: 'use', r: 'comum', name: 'Erva medicinal', st: { hp: 15 }, d: 'Colhida perto do rio. Recupera 15 de vida.' },
];
const ITEM = {}; for (const it of ITEM_LIST) ITEM[it.id] = it;
const KEY_FOR = { comum: 'key_rust', raro: 'key_bronze', lendario: 'key_gold' };

/* the bag: counts by id; the hero starts with what he had on day one */
const BAG = { pipe: 1, bat: 1, machete: 1, tee: 1, hoodie: 1, jacket: 1, jeans: 1, headlamp: 1, backpack: 1, watch: 1, bandage: 2 };
const SEEN = new Set(Object.keys(BAG));      /* items the player has already looked at (no "novo" badge) */
/* the bag holds a limited number of different things; the rest goes to the base chest */
const BAG_MAX = 24, STASH = {};
const bagUsed = () => Object.keys(BAG).length;
function giveItem(id, n = 1) {
  if (!BAG[id] && bagUsed() >= BAG_MAX) { STASH[id] = (STASH[id] || 0) + n; return 'stash'; }
  BAG[id] = (BAG[id] || 0) + n; return 'bag';
}
/* shops: what each trader sells, in coins */
const SHOPS = {
  market: { name: 'Banca da Lia', who: 'Lia, a mercadora', stock: [['potion_s', 15], ['potion_l', 45], ['honey', 8], ['herb', 6], ['bandage', 10], ['key_rust', 30], ['scarfw', 60], ['cargo', 55]] },
  smith: { name: 'Forja do Bruno', who: 'Bruno, o ferreiro', stock: [['sword_iron', 40], ['sword_steel', 90], ['axe', 85], ['leather', 70], ['helmet', 150], ['plate', 220]] },
};
const USE_ORDER = ['potion_l', 'potion_s', 'bandage', 'honey', 'herb'];
function takeItem(id) { if (!BAG[id]) return false; if (--BAG[id] <= 0) delete BAG[id]; return true; }

/* sprite look for a spec made of item ids */
function lookSpec(spec) {
  const s = Object.assign({}, spec);
  for (const k of ['weapon', 'body', 'head', 'back', 'acc']) {
    const it = ITEM[s[k]];
    if (it) s[k] = it.look !== undefined ? it.look : it.id;
  }
  return s;
}
/* infusions done by the smith, by weapon id (stacks); filled from the saved game (meta.js) */
var INFUSE = {};
function heroStats(spec) {
  const t = Object.assign({}, BASE_STATS), bonus = { hp: 0, atk: 0, def: 0, agi: 0, per: 0 };
  for (const k of EQUIP_SLOTS) { const it = ITEM[spec[k]]; if (it && it.st) for (const s in it.st) bonus[s] += it.st[s]; }
  if (spec.weapon && INFUSE[spec.weapon]) bonus.atk += infBonus(spec.weapon);
  for (const s in t) t[s] += bonus[s];
  return { total: t, bonus };
}
/* what changes if this item replaces the one in its slot */
function statDelta(spec, id) {
  const it = ITEM[id]; if (!it || !EQUIP_SLOTS.includes(it.slot)) return null;
  const cur = ITEM[spec[it.slot]], d = {};
  for (const [s] of STAT_KEYS) { const v = ((it.st && it.st[s]) || 0) - ((cur && cur.st && cur.st[s]) || 0); if (v) d[s] = v; }
  return d;
}

/* ---------------------------------------------------------------- icons in the DOM (CSS sprite of the icon atlas) */
function iconEl(id, px = 48) {
  const e = document.createElement('span'); e.className = 'icon';
  if (id === 'chest_box') { e.style.cssText = `width:${px}px;height:${px}px;background-image:url(${CHEST_PNG});background-size:${px * 4}px ${px}px;background-position:${-2 * px}px 0;image-rendering:pixelated`; return e; }
  const i = ICON_IDX[id], s = px / 32;
  e.style.cssText = `width:${px}px;height:${px}px;background-image:url(${ICONS_PNG});background-size:${256 * s}px auto;background-position:${-(i % 8) * 32 * s}px ${-Math.floor(i / 8) * 32 * s}px`;
  return e;
}
