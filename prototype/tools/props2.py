"""Build the second prop atlas (ruins, forest trees, city extras) and the portal strip. Usage: python3 -I props2.py <CSE499 dir> <out json>"""
import sys, json, io, base64, colorsys
import os as _os
PACKS = _os.environ.get('LQ_PACKS', str(__import__('pathlib').Path(__file__).resolve().parents[3] / 'art-packs'))  # purchased packs, kept out of git
WORK = _os.environ.get('LQ_WORK', str(__import__('pathlib').Path(__file__).resolve().parents[1] / 'out' / 'work'))
import numpy as np
from PIL import Image
R = sys.argv[1]
bbs = json.load(open(WORK + '/bbs.json'))
def shrink(im, k):
    if k == 1: return im
    a = np.asarray(im).astype(np.float64); al = a[:, :, 3:4] / 255
    pm = np.concatenate([a[:, :, :3] * al, a[:, :, 3:4]], 2)
    w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    ch = [np.asarray(Image.fromarray(pm[:, :, c].astype(np.float32), 'F').resize((w, h), Image.BOX)) for c in range(4)]
    A = ch[3]; out = np.zeros((h, w, 4), np.uint8)
    pal = np.unique(a[a[:, :, 3] > 200][:, :3], axis=0)
    m = A >= 128
    rgb = np.stack([ch[c] / np.maximum(A, 1) * 255 for c in range(3)], 2)[m]
    if len(pal) and len(rgb):
        idx = np.concatenate([((rgb[i:i + 4000, None, :] - pal[None]) ** 2).sum(2).argmin(1) for i in range(0, len(rgb), 4000)])
        out[m, :3] = pal[idx]; out[m, 3] = 255
    return Image.fromarray(out, 'RGBA')
def tone(im, sat=1.0, hue=None, hmix=0.0, val=1.0):
    a = np.asarray(im).copy()
    cols = {}
    for y, x in zip(*np.nonzero(a[:, :, 3])):
        c = tuple(a[y, x, :3])
        if c not in cols:
            h, s, v = colorsys.rgb_to_hsv(*(np.array(c) / 255))
            if hue is not None and 0.12 < h < 0.5 and s > 0.15: h = h + (hue - h) * hmix
            r, g, b = colorsys.hsv_to_rgb(h, min(1, s * sat), min(1, v * val)); cols[c] = (round(r * 255), round(g * 255), round(b * 255))
        a[y, x, :3] = cols[c]
    return Image.fromarray(a, 'RGBA')
def crop(im, b):
    c = im.crop((b[0], b[1], b[0] + b[2], b[1] + b[3])); bb = c.getbbox(); return c.crop(bb)
rp = Image.open(R + '/ambientes/Resurrected RPG 1.1/Props.png').convert('RGBA')
ar = Image.open(R + '/EPIC RPG World Pack - [FREE Demo]Ancient Ruins - Copia/Props/Atlas-Props.png').convert('RGBA')
pl = Image.open(R + '/ambientes/Resurrected RPG 1.1/Plants.png').convert('RGBA')
items = {}
K = 0.6
stone = lambda im: tone(shrink(im, K), sat=0.72, val=0.97)
for n, i in [('obelisk', 0), ('statueL', 2), ('statueR', 3), ('rubble', 4), ('column', 5), ('pillar', 6), ('shrine', 8), ('gazebo', 9), ('dais', 11), ('slabA', 13), ('slabB', 16)]: items[n] = stone(crop(rp, bbs['rp'][i]))
items['spireA'] = stone(crop(rp, [0, 374, 62, 74])); items['spireB'] = stone(crop(rp, [111, 376, 62, 72]))
for n, i in [('fountain', 23), ('wallBroken', 16), ('wallLow', 17), ('pedestal', 5), ('stoneA', 15), ('stoneB', 14), ('stoneC', 21), ('fern0', 3), ('fern1', 4)]: items[n] = tone(shrink(crop(ar, bbs['ar'][i]), K), sat=0.8)
items['temple'] = tone(shrink(crop(ar, [357, 191, 148, 194]), K), sat=0.7, val=0.95)
g = lambda im, k=0.5: tone(shrink(im, k), sat=0.9, hue=0.27, hmix=0.45, val=0.95)
for j, i in enumerate([28, 29, 32, 33, 34, 35]): items['ftree%d' % j] = g(crop(pl, bbs['pl'][i]))
for j, i in enumerate([0, 1, 4]): items['ltree%d' % j] = g(crop(pl, bbs['pl'][i]))
for j, i in enumerate([28, 33]): items['sakura%d' % j] = tone(shrink(crop(pl, bbs['pl'][i]), 0.5), sat=1.0, hue=0.94, hmix=1.0, val=1.12)
for j, i in enumerate([37, 38, 30, 31]): items['fbush%d' % j] = g(crop(pl, bbs['pl'][i]), 0.6)
for j, i in enumerate([39, 40]): items['pine%d' % j] = g(crop(pl, bbs['pl'][i]), 0.7)
items['stump'] = g(crop(pl, [bbs['pl'][41][0] + 28, bbs['pl'][41][1], 36, bbs['pl'][41][3]]), 0.7)
TSG = PACKS + '/src/p2/Tiny Swords/Tiny Swords (Update 010)/Factions/Goblins/Buildings/'
import glob as _g
TSG = _g.glob(PACKS + '/src/p2/Tiny Swords/**/Goblins/Buildings/', recursive=True)[0]
items['ghouse'] = shrink(crop(Image.open(TSG + 'Wood_House/Goblin_House.png').convert('RGBA'), [0, 0, 128, 192]), 0.32)
items['gtower'] = shrink(crop(Image.open(TSG + 'Wood_Tower/Wood_Tower_Red.png').convert('RGBA'), [0, 0, 256, 192]), 0.34)
# city extras (isometric pack, first rotation)
def rot(f, n, i): im = Image.open(R + '/ambientes/' + f).convert('RGBA'); w = im.width // n; return crop(im, [i * w, 0, w, im.height])
items['dish'] = shrink(rot('FreeSample/FreeSample/SateliteDish2.png', 4, 1), 0.6)
items['billboard'] = shrink(rot('FreeSample/FreeSample/Advertising5.png', 4, 1), 0.7)
items['chest'] = shrink(rot('Isometric Free Sample/Free Sample/SmallChest_02.png', 4, 1), 0.3)
items['armor'] = shrink(rot('Isometric Free Sample/Free Sample/Armor_01.png', 4, 0), 0.32)
# pack
names = sorted(items, key=lambda n: -items[n].height)
W = 512; x = y = rowh = 0; meta = {}
for n in names:
    im = items[n]
    if x + im.width + 1 > W: x = 0; y += rowh + 1; rowh = 0
    meta[n] = [x, y, im.width, im.height]; x += im.width + 1; rowh = max(rowh, im.height)
atlas = Image.new('RGBA', (W, y + rowh), (0, 0, 0, 0))
for n in names: atlas.paste(items[n], tuple(meta[n][:2]))
ps = Image.open(R + '/ambientes/Resurrected RPG 1.1/portal-Sheet.png').convert('RGBA')
fr = [stone(ps.crop((i * 192, 0, i * 192 + 192, 112))) for i in [0] + list(range(6, 17))]
strip = Image.new('RGBA', (fr[0].width * len(fr), fr[0].height), (0, 0, 0, 0))
for i, f in enumerate(fr): strip.paste(f, (i * f.width, 0))
def uri(im): b = io.BytesIO(); im.save(b, 'PNG', optimize=True); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
json.dump({'atlas': uri(atlas), 'meta': meta, 'portal': uri(strip), 'pw': fr[0].width, 'ph': fr[0].height, 'pn': len(fr)}, open(sys.argv[2], 'w'))
atlas.save(WORK + '/props2.png'); strip.save(WORK + '/portal_strip.png')
bgim = Image.new('RGB', atlas.size, (70, 90, 60)); bgim.paste(atlas, (0, 0), atlas); bgim.resize((W * 2, atlas.height * 2), Image.NEAREST).save(WORK + '/props2_view.png')
print(atlas.size, strip.size, len(uri(atlas)), len(uri(strip)))
