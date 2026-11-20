const { ctx, sheet } = require('./forge.js');
const spec = { skin: 1, hair: 'messy', hairColor: 1, eyes: 2, sig: '#3f8b85', body: process.argv[3] || 'jacket', weapon: 'machete', head: null, back: 'backpack', acc: null };
const faces = [0, 1, 2].map(k => Math.PI / 4 - k * Math.PI / 4);
sheet(process.argv[2], [faces.map(f => () => ctx.renderSprite(spec, ctx.POSES.idle(0.4), f, {})).concat([() => ctx.renderSprite(spec, ctx.POSES.attack(0.3), Math.PI*0.75, {}), () => ctx.renderSprite(spec, ctx.POSES.attack(0.5), Math.PI*0.75, {})])], { cw: 34, ch: 44, cx0: 19, cy0: 30, s: 12 });
