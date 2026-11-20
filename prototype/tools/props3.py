"""Props cut from the Nov 18 packs (Isometric Strategy, Pixel Isometric 16x16, Fan-tasy Tileset, Doors, Garden Castle, Tiny Swords Free Pack).
Usage: python3 -I props3.py <out json>"""
import pathlib
import os as _os
PACKS = _os.environ.get('LQ_PACKS', str(__import__('pathlib').Path(__file__).resolve().parents[3] / 'art-packs'))  # purchased packs, kept out of git
WORK = _os.environ.get('LQ_WORK', str(__import__('pathlib').Path(__file__).resolve().parents[1] / 'out' / 'work'))
import sys, json, io, base64, colorsys
import numpy as np
from PIL import Image
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from pxutil import shrink
P = PACKS + '/'
items = {}
def tight(im): b = im.getbbox(); return im.crop(b) if b else im
def region(f, box): return tight(Image.open(P + f).convert('RGBA').crop(box))
# --- Isometric Strategy (CC BY 4.0): objects lifted off their grass tile
S = np.array(Image.open(P + 'isometricStrategy/sprite-Sheet.png').convert('RGBA')).astype(int)
cell = lambda r, c: S[r * 64:(r + 1) * 64, c * 64:(c + 1) * 64].copy()
base = cell(0, 5); bcols = {tuple(p) for p in base.reshape(-1, 4) if p[3] > 0}
yy, xx = np.mgrid[0:64, 0:64]
def lift(r, c, keep_green=False):
    t = cell(r, c); eq = (np.abs(t - base).sum(2) == 0) & (t[:, :, 3] > 0)
    t[eq] = 0
    # leftover grass/dirt specks of the tile (its colours, low in the cell) go too
    low = yy > 30
    for y, x in zip(*np.nonzero(low & (t[:, :, 3] > 0))):
        if tuple(t[y, x]) in bcols and not keep_green: t[y, x] = 0
    im = Image.fromarray(t.astype(np.uint8))
    # drop isolated pixels
    a = np.array(im); al = a[:, :, 3] > 0
    from scipy import ndimage
    lab, n = ndimage.label(al); sizes = ndimage.sum(al, lab, range(1, n + 1))
    for i, s in enumerate(sizes):
        if s < 6: a[lab == i + 1] = 0
    return tight(Image.fromarray(a))
for i in range(4): m_ = lift(1, i); items[f'smill{i}'] = m_.resize((round(m_.width * 1.5), round(m_.height * 1.5)), Image.NEAREST)

items['swell'] = lift(0, 14); items['sforge'] = lift(0, 1); items['sshed'] = lift(0, 2)
items['stent_r'] = lift(2, 15); items['stent_w'] = lift(3, 14); items['stent_b'] = lift(3, 15); items['stent_g'] = lift(4, 14)
items['schapel'] = lift(4, 15); items['scrates'] = lift(19, 12); items['scrates2'] = lift(19, 13)
items['smount'] = lift(0, 4, True); items['smountB'] = lift(1, 7, True); items['smountC'] = lift(1, 8, True)
for i, (r, c) in enumerate([(12, 2), (12, 7), (12, 12), (11, 11), (11, 14)]): items[f'spines{i}'] = lift(r, c, True)

# --- Isometric Strategy tiles kept at full 64x64 cell size: the cell centre (row 40) sits on the world point
TILES = {}
def tile(r, c, keep_green=True):
    t = cell(r, c); eq = (np.abs(t - base).sum(2) == 0) & (t[:, :, 3] > 0); t[eq] = 0
    for y, x in zip(*np.nonzero((yy > 38) & (t[:, :, 3] > 0))):
        if tuple(t[y, x]) in bcols: t[y, x] = 0
    a = t.astype(np.uint8)
    from scipy import ndimage
    al = a[:, :, 3] > 0; lab, n = ndimage.label(al); sizes = ndimage.sum(al, lab, range(1, n + 1))
    for i, sz in enumerate(sizes):
        if sz < 8: a[lab == i + 1] = 0
    # the grass and dirt lip under the object goes: nothing below the cell's bottom diamond vertex row 56
    a[57:] = 0
    return Image.fromarray(a)
for n, r, c in [('w_x', 9, 0), ('w_y', 9, 7), ('w_t', 9, 1), ('wd_x', 10, 0), ('wd_y', 10, 7), ('wd_t', 10, 1), ('g_ydoor', 18, 10), ('g_xdoor', 18, 11), ('g_xarch', 18, 12), ('g_yarch', 18, 13),
                ('gd_ydoor', 18, 14), ('gd_xdoor', 18, 15), ('p_x', 8, 0), ('p_y', 8, 7), ('p_t', 8, 1), ('p_tg', 8, 4), ('swatch', 0, 6), ('swatch2', 0, 8), ('shouse', 16, 0), ('shouse2', 15, 14)] + [(f'fort{i}', 14, i) for i in range(14)]:
    TILES[n] = tile(r, c)
# warm the cold blue-grey stone of the strategy pack to the kingdom's sandstone grey, so castle, walls and town read as one material
def warm(im, lift=1.0):
    a = np.array(im).astype(float)
    for y, x in zip(*np.nonzero(a[:, :, 3] > 0)):
        r, g, b = a[y, x, :3] / 255; h, s_, v = colorsys.rgb_to_hsv(r, g, b)
        if 0.45 < h < 0.8 and s_ < 0.62: a[y, x, :3] = [c * 255 for c in colorsys.hsv_to_rgb(0.095, s_ * 0.45, min(1, v * 1.1 * lift + 0.06))]
    return Image.fromarray(a.astype(np.uint8))
for n in list(TILES):
    if n[:2] in ('w_', 'g_') or n.startswith('wd_') or n.startswith('gd_'): TILES[n] = warm(TILES[n])
    if n.startswith('fort'): TILES[n] = warm(TILES[n], 1.45)
# --- Pixel Isometric 16x16: half-timber cottages, a tower and carts (pink walls turned to plaster)
def plaster(im):
    a = np.array(im.convert('RGBA')).astype(float)
    for y, x in zip(*np.nonzero(a[:, :, 3] > 0)):
        r, g, b = a[y, x, :3] / 255; h, s, v = colorsys.rgb_to_hsv(r, g, b)
        if (h > 0.93 or h < 0.045) and 0.18 < s < 0.62 and v > 0.45: a[y, x, :3] = [c * 255 for c in colorsys.hsv_to_rgb(0.1, s * 0.42, min(1, v * 1.04))]
    return Image.fromarray(a.astype(np.uint8))
items['phouse1'] = plaster(region('Pixel_Isometric_16x16/Structures.png', (1, 9, 63, 80)))
items['phouse2'] = plaster(region('Pixel_Isometric_16x16/Structures.png', (69, 9, 137, 80)))
items['ptower'] = plaster(region('Pixel_Isometric_16x16/Structures.png', (6, 81, 26, 144)))
items['phouse3'] = plaster(region('Pixel_Isometric_16x16/Structures2.png', (3, 5, 93, 96)))
items['pcart'] = region('Pixel_Isometric_16x16/Structures2.png', (97, 42, 127, 64)); items['pcart2'] = region('Pixel_Isometric_16x16/Structures2.png', (130, 42, 160, 64))
items['pcartE'] = region('Pixel_Isometric_16x16/Structures2.png', (97, 75, 127, 96))
# --- Fan-tasy Tileset: market and town props
FT = 'The_Fan-tasy_Tileset_Free_1.5.9/The Fan-tasy Tileset (Free)/Art/'
for n, f, k in [('fwell', 'Buildings/Well_Hay_1.png', 0.62), ('fhay', 'Props/HayStack_2.png', 0.7), ('fbarrel', 'Props/Barrel_Small_Empty.png', 0.8), ('fbasket', 'Props/Basket_Empty.png', 0.8),
                ('fbench', 'Props/Bench_1.png', 0.7), ('fboard', 'Props/BulletinBoard_1.png', 0.62), ('fcrate', 'Props/Crate_Large_Empty.png', 0.7), ('fcrate2', 'Props/Crate_Medium_Closed.png', 0.75),
                ('fwater', 'Props/Crate_Water_1.png', 0.7), ('ffire', 'Props/Fireplace_1.png', 0.7), ('flamp', 'Props/LampPost_3.png', 0.62), ('fsack', 'Props/Sack_3.png', 0.8), ('fsign', 'Props/Sign_1.png', 0.7),
                ('ftable', 'Props/Table_Medium_1.png', 0.7), ('fbanner', 'Props/Banner_Stick_1_Purple.png', 0.62), ('fstump', 'Props/Chopped_Tree_1.png', 0.7),
                
                ('frock1', 'Rocks/Rock_Brown_1.png', 0.7), ('frock2', 'Rocks/Rock_Brown_4.png', 0.7)]:
    items[n] = shrink(tight(Image.open(P + FT + f).convert('RGBA')), k)
# --- Doors & gates (4Filch): lanterns, signs, doors for the forge interior
D = 'Doors/Doors.png'
items['dlamp'] = shrink(region(D, (680, 830, 740, 985)), 0.33)
items['dtavern'] = shrink(region(D, (30, 318, 150, 380)), 0.4)
items['ddoor'] = shrink(region(D, (36, 36, 140, 165)), 0.36)
items['dguard'] = shrink(region(D, (608, 852, 672, 902)), 0.42)
items['dfence'] = shrink(region(D, (36, 636, 250, 718)), 0.33)
# --- Top-down Garden Castle (heosphorus): big trees, rocks and bushes for the borders
GC = 'Top_down_garden_castle/Top Down Garden Castle/Top down Garden Castle.png'
items['gtree1'] = shrink(region(GC, (18, 292, 114, 414)), 0.62); items['gtree2'] = shrink(region(GC, (114, 292, 197, 414)), 0.62); items['gtree3'] = shrink(region(GC, (203, 290, 278, 424)), 0.62)
items['grockB'] = shrink(region(GC, (180, 225, 256, 274)), 0.7); items['grockM'] = shrink(region(GC, (126, 238, 177, 274)), 0.7)
items['gbush'] = shrink(region(GC, (12, 422, 50, 452)), 0.8); items['gbush2'] = shrink(region(GC, (48, 422, 86, 452)), 0.8)
# --- Tiny Swords Free Pack: the kingdom's barracks, archery and tower beside the war camp
TB = 'Tiny_Swords_Free_Pack/Tiny Swords (Free Pack)/Buildings/'
items['tbarracks'] = shrink(tight(Image.open(P + TB + 'Blue Buildings/Barracks.png').convert('RGBA')), 0.3)
items['tarchery'] = shrink(tight(Image.open(P + TB + 'Blue Buildings/Archery.png').convert('RGBA')), 0.3)
items['ttower'] = shrink(tight(Image.open(P + TB + 'Blue Buildings/Tower.png').convert('RGBA')), 0.3)
items['tmonast'] = shrink(tight(Image.open(P + TB + 'Blue Buildings/Monastery.png').convert('RGBA')), 0.3)
for i in range(4): items[f'smill{i}'] = warm(items[f'smill{i}'])
# pack
items.update(TILES)
names = sorted(items, key=lambda n: -items[n].height)
W = 1024; x = y = rowh = 0; meta = {}
for n in names:
    im = items[n]
    if x + im.width + 1 > W: x = 0; y += rowh + 1; rowh = 0
    meta[n] = [x, y, im.width, im.height, 'props3'] + ([40] if n in TILES else []); x += im.width + 1; rowh = max(rowh, im.height)
atlas = Image.new('RGBA', (W, y + rowh), (0, 0, 0, 0))
for n in names: atlas.paste(items[n], tuple(meta[n][:2]))
b = io.BytesIO(); atlas.save(b, 'PNG', optimize=True)
json.dump({'atlas': 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode(), 'meta': meta}, open(sys.argv[1], 'w'))
v = Image.new('RGB', atlas.size, (70, 90, 60)); v.paste(atlas, (0, 0), atlas); v.resize((W * 2, atlas.height * 2), Image.NEAREST).save(str(pathlib.Path(__file__).resolve().parents[1] / 'out') + '/props3_view.png')
print(atlas.size, len(b.getvalue()), len(items))
