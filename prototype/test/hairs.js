const { ctx, sheet } = require('./forge.js');
const styles = ['messy', 'short', 'long', 'tail', 'buzz'];
const faces = [0, 1, 2, 3, 4].map(k => Math.PI / 4 - k * Math.PI / 4);
const rows = styles.map((h, i) => faces.map(f => () => ctx.renderSprite({ skin: [1, 0, 3, 2, 5][i], hair: h, hairColor: [1, 3, 4, 7, 0][i], eyes: [2, 1, 0, 3, 5][i], sig: ['#3f8b85', '#c4553f', '#d6a33e', '#5a74c4', '#8a5bb0'][i], body: ['tee', 'hoodie', 'tee', 'jacket', 'vest'][i], weapon: null, head: null, back: null, acc: null }, ctx.POSES.idle(0.4), f, {})));
sheet(process.argv[2], rows, { cw: 26, ch: 40, cx0: 23, cy0: 33, s: 6 });
