const { ctx, sheet } = require('./forge.js');
const base = { skin: 1, hair: 'messy', hairColor: 1, eyes: 2, sig: '#3f8b85' };
const L = [
  { body: 'tee', weapon: 'pipe', head: null, back: null, acc: null },
  { body: 'hoodie', weapon: 'bat', head: null, back: 'backpack', acc: null },
  { body: 'jacket', weapon: 'machete', head: 'headlamp', back: 'backpack', acc: null },
  { body: 'vest', weapon: 'axe', head: null, back: 'backpack', acc: 'beltradio' },
  { body: 'cape', weapon: 'gateaxe', head: 'helmet', back: null, acc: 'opradio' },
];
const faces = (process.argv[3] || '0,1,2,4').split(',').map(Number).map(k => Math.PI / 4 - k * Math.PI / 4);
const rows = L.map(l => faces.map(f => () => ctx.renderSprite(Object.assign({}, base, l), ctx.POSES.idle(0.4), f, {})));
sheet(process.argv[2], rows, { cw: 30, ch: 42, cx0: 21, cy0: 31, s: 6 });
