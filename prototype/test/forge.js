/* node harness: load the engine and render sprite sheets to PNG */
const fs = require('fs'), vm = require('vm'), zlib = require('zlib'), path = require('path');
const SRC = path.join(__dirname, '..', 'src');
const ctx = { console, Math, Map, Set, Array, Uint32Array, Int16Array, Uint8Array, Int32Array, Float32Array, Object, JSON, Number, String };
vm.createContext(ctx);
const code = ['core.js', 'rig.js', 'sprdata.js', 'sprite.js'].map(f => fs.readFileSync(path.join(SRC, f), 'utf8').replace(/^'use strict';/, '')).join('\n');
vm.runInContext(code + '\nthis.POSES = POSES; this.SPD = SPD; this.SPR = SPR; this.RIG = RIG;', ctx, { filename: 'engine.js' });
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const crc = (buf) => { let c, crcT = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; } let x = 0xffffffff; for (const b of buf) x = crcT[(x ^ b) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6; ih[10] = 0; ih[11] = 0; ih[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
/* sheet: rows of cells, each cell = function returning SBuf; crop window, scale */
function sheet(file, rows, o = {}) {
  const cw = o.cw || 40, ch = o.ch || 50, cx0 = o.cx0 ?? 16, cy0 = o.cy0 ?? 26, s = o.s || 4, gap = 2;
  const nC = Math.max(...rows.map(r => r.length)), nR = rows.length;
  const W = (cw * nC + gap * (nC + 1)) * s, H = (ch * nR + gap * (nR + 1)) * s;
  const out = Buffer.alloc(W * H * 4);
  const bg = o.bg || [72, 82, 96];
  for (let i = 0; i < W * H; i++) { out[i * 4] = bg[0]; out[i * 4 + 1] = bg[1]; out[i * 4 + 2] = bg[2]; out[i * 4 + 3] = 255; }
  rows.forEach((row, r) => row.forEach((fn, c) => {
    const b = fn(); if (!b) return;
    const X0 = (gap + c * (cw + gap)) * s, Y0 = (gap + r * (ch + gap)) * s;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const sx = x + cx0, sy = y + cy0; if (sx < 0 || sy < 0 || sx >= b.w || sy >= b.h) continue;
      const col = b.col[sy * b.w + sx]; if (!col) continue;
      const R = col & 255, G = (col >> 8) & 255, B = (col >> 16) & 255;
      for (let v = 0; v < s; v++) for (let u = 0; u < s; u++) { const o2 = ((Y0 + y * s + v) * W + X0 + x * s + u) * 4; out[o2] = R; out[o2 + 1] = G; out[o2 + 2] = B; out[o2 + 3] = 255; }
    }
  }));
  fs.writeFileSync(file, png(W, H, out));
  console.log('wrote', file, W, H);
}
module.exports = { ctx, sheet };
if (require.main === module) {
  const spec = JSON.parse(process.argv[3] || '{"skin":1,"hair":"messy","hairColor":1,"eyes":2,"sig":"#3f8b85","body":"jacket","weapon":"machete","head":null,"back":"backpack","acc":null}');
  const OUT = process.argv[2] || 'out/forge.png';
  const faces = [0, 1, 2, 3, 4, 5, 6, 7].map(k => Math.PI / 4 - k * Math.PI / 4);
  const R = (pose, f, extra) => () => { const o = Object.assign({}, extra || {}); return ctx.renderSprite(spec, pose, f, o); };
  const rows = [
    faces.map(f => R(ctx.POSES.idle(0.4), f)),
    faces.map(f => R(ctx.POSES.walk(0.15, 1), f)),
    faces.map(f => R(ctx.POSES.walk(0.4, 1), f)),
    faces.map(f => R(ctx.POSES.run(0.2, 2.6), f)),
    [0.1, 0.3, 0.42, 0.5, 0.6, 0.8].map(s => R(ctx.POSES.attack(s), Math.PI * 0.75)),
    [0, 0.5, 1, 1.5].map(t => R(ctx.POSES.carry(t, 1.25), 0)).concat([R(ctx.POSES.search(0.3), 0), R(ctx.POSES.hammer(0.3), Math.PI * 0.75), R(ctx.POSES.sit(0.3), 0), R(ctx.POSES.cheer(0.3), 0)]),
  ];
  sheet(OUT, rows, { cw: 44, ch: 52, cx0: 14, cy0: 24, s: 4 });
}
