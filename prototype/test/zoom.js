const { ctx, sheet } = require('./forge.js');
const spec = JSON.parse(process.argv[3] || '{"skin":1,"hair":"messy","hairColor":1,"eyes":2,"sig":"#3f8b85","body":"jacket","weapon":"machete","head":null,"back":"backpack","acc":null}');
const faces = [0, 1, 2, 3, 4].map(k => Math.PI / 4 - k * Math.PI / 4);
const mode = process.argv[4] || 'idle';
const pose = f => mode === 'idle' ? ctx.POSES.idle(0.4) : mode === 'walk' ? ctx.POSES.walk(0.15, 1) : ctx.POSES[mode](0.3);
sheet(process.argv[2], [faces.map(f => () => ctx.renderSprite(spec, pose(f), f, {}))], { cw: 34, ch: 46, cx0: 19, cy0: 28, s: 9 });
