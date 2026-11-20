'use strict';
/* =====================================================================
   ICONS — each icon is the difference the item makes on the hero's own
   sprite (the outfit shows the whole figure), so icon and hero match.
   ===================================================================== */
const ICON_CACHE = new Map();
function itemIcon(slot, id, look, size = 36) {
  const cv = document.createElement('canvas'); cv.width = size; cv.height = size;
  if (!id) return cv;
  const key = slot + ':' + id + ':' + size + ':' + [look.model, look.hair, look.beard, look.skin, look.hairColor, look.eyes, look.sig].join('|');
  const ctx = cv.getContext('2d');
  if (ICON_CACHE.has(key)) { ctx.drawImage(ICON_CACHE.get(key), 0, 0); return cv; }
  const bare = Object.assign({}, look, { body: 'jacket', weapon: null, head: null, back: null, acc: null });
  const withIt = Object.assign({}, bare); withIt[slot] = id;
  const A0 = heroPixels(bare), A1 = heroPixels(withIt), HW = A1.sh || WAR_SH, aw = HW.aw();
  const male = look.model !== 'f';
  const fr = look.model === 'm' ? (slot === 'weapon' ? 12 * 8 : 0) : male ? 0 : slot === 'weapon' ? HANIM.attack[0] : 0;
  const cx = (fr % HW.cols) * HW.cw, cy = Math.floor(fr / HW.cols) * HW.ch;
  const pts = [];
  let x0 = 99, y0 = 99, x1 = -1, y1 = -1;
  for (let y = 0; y < HW.ch; y++) for (let x = 0; x < HW.cw; x++) {
    const i = (cy + y) * aw + cx + x, c = A1[i];
    if (!c || (slot !== 'body' && !(male && slot === 'weapon') && c === A0[i])) continue;
    pts.push([x, y, c]); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (pts.length) {
    const w = x1 - x0 + 1, h = y1 - y0 + 1, s = Math.max(1, Math.min(3, Math.floor(size / w), Math.floor(size / h)));
    const ox = (size - w * s) >> 1, oy = (size - h * s) >> 1;
    const img = ctx.createImageData(size, size), out = new Uint32Array(img.data.buffer);
    for (const [x, y, c] of pts) for (let v = 0; v < s; v++) for (let u = 0; u < s; u++) { const X = ox + (x - x0) * s + u, Y = oy + (y - y0) * s + v; if (X >= 0 && Y >= 0 && X < size && Y < size) out[Y * size + X] = c; }
    ctx.putImageData(img, 0, 0);
  }
  const keep = document.createElement('canvas'); keep.width = size; keep.height = size; keep.getContext('2d').drawImage(cv, 0, 0);
  ICON_CACHE.set(key, keep);
  return cv;
}
