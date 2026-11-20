const fs = require('fs'), vm = require('vm'), path = require('path'), zlib = require('zlib');
const SRC = path.join(__dirname, '..', 'src');
const raw = fs.readFileSync('out/warrior.rgba');
const px = new Uint32Array(raw.buffer, raw.byteOffset, raw.length / 4).slice(); for (let i = 0; i < px.length; i++) if ((px[i] >>> 24) < 128) px[i] = 0;
const ctx = { console, Math, Map, Set, Uint32Array, Int16Array, Uint8Array, Int32Array, Float32Array, Object, JSON, ATLAS: { warrior: { w: 576, h: 220, px }, props: null }, PROPS_META: {} };
vm.createContext(ctx);
const code = ['core.js', 'rig.js', 'hero2d.js'].map(f => fs.readFileSync(path.join(SRC, f), 'utf8').replace(/^'use strict';/, '')).join('\n');
vm.runInContext(code + '\nthis.heroPixels = heroPixels; this.HW = HW;', ctx);
function png(w, h, rgba) { const rawb = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) rgba.copy(rawb, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); const T = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; } const crc = b => { let x = 0xffffffff; for (const v of b) x = T[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; }; const ch = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); }; const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', ih), ch('IDAT', zlib.deflateSync(rawb)), ch('IEND', Buffer.alloc(0))]); }
/* rows: [spec, frames[]]; crop each cell to x 4..52 */
const rows = JSON.parse(process.argv[3]); const s = +process.argv[4] || 4, CW = 50, CH = 44, X0 = 2;
const nC = Math.max(...rows.map(r => r[1].length)), W = nC * CW * s, H = rows.length * CH * s, out = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) { out[i * 4] = 72; out[i * 4 + 1] = 96; out[i * 4 + 2] = 66; out[i * 4 + 3] = 255; }
rows.forEach(([spec, frames], r) => { const p = ctx.heroPixels(spec); frames.forEach((f, c) => { const cx = (f % 8) * 72, cy = Math.floor(f / 8) * 44; for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const col = p[(cy + y) * 576 + cx + x + X0]; if (!col) continue; for (let v = 0; v < s; v++) for (let u = 0; u < s; u++) { const o = (((r * CH + y) * s + v) * W + (c * CW + x) * s + u) * 4; out[o] = col & 255; out[o + 1] = (col >> 8) & 255; out[o + 2] = (col >> 16) & 255; } } }); });
fs.writeFileSync(process.argv[2], png(W, H, out)); console.log('ok', W, H);
