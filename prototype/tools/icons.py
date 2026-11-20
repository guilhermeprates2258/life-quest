"""Item icon atlas: 32x32 cells. Icons come from the purchased item packs where one exists,
and are drawn here (16x16, doubled) where no pack has the item. Usage: python3 -I icons.py <itens dir> <nature png> <out json>"""
import os as _os
PACKS = _os.environ.get('LQ_PACKS', str(__import__('pathlib').Path(__file__).resolve().parents[3] / 'art-packs'))  # purchased packs, kept out of git
WORK = _os.environ.get('LQ_WORK', str(__import__('pathlib').Path(__file__).resolve().parents[1] / 'out' / 'work'))
import sys, json, io, base64
import numpy as np
from PIL import Image, ImageDraw
R, NAT, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
cells = {}
def cell(im):
    """center an RGBA image in a 32x32 cell, doubling 16px art and shrinking anything too big"""
    bb = im.getbbox(); im = im.crop(bb)
    k = 2 if max(im.size) <= 16 else 1
    if k == 2: im = im.resize((im.width * 2, im.height * 2), Image.NEAREST)
    if max(im.size) > 30:
        s = 30 / max(im.size); im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.NEAREST)
    c = Image.new('RGBA', (32, 32)); c.paste(im, ((32 - im.width) // 2, (32 - im.height) // 2)); return c
def grid(f, cw, ch, col, row): return Image.open(f).convert('RGBA').crop((col * cw, row * ch, col * cw + cw, row * ch + ch))
def outline(im, col=(24, 18, 22, 255)):
    a = np.array(im); al = a[:, :, 3] > 0
    p = np.pad(al, 1); o = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    o &= ~al; a[o] = col; return Image.fromarray(a)
def draw(fn):
    im = Image.new('RGBA', (16, 16)); d = ImageDraw.Draw(im); fn(d); return outline(im)
def diag(d, x0, y0, x1, y1, w, c): d.line([(x0, y0), (x1, y1)], fill=c, width=w)
C = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
# ---------------------------------------------------------------- pack icons
W = R + '/weapons.png'; F24 = R + '/File 2024.png'; AR = R + '/armours.png'; CA = R + '/pixelquest16-oct-2025-camping.png'
cells['sword_iron'] = cell(grid(W, 16, 16, 2, 0)); cells['sword_steel'] = cell(grid(W, 16, 16, 3, 2)); cells['sword_gold'] = cell(grid(W, 16, 16, 5, 4))
cells['dawnblade'] = cell(grid(F24, 32, 32, 3, 0)); cells['frostblade'] = cell(grid(F24, 32, 32, 0, 2)); cells['cleaver'] = cell(grid(F24, 32, 32, 4, 3))
G = R + '/Guns Update - V1.01/Guns_V1.01 - Commission - Copy/01 - Individual sprites/Guns/'
cells['revolver'] = cell(Image.open(G + 'Revolver - Colt 45 [64x32].png').convert('RGBA'))
cells['pistol'] = cell(Image.open(G + 'Glock - P80 [64x48].png').convert('RGBA'))
cells['ak'] = cell(Image.open(G + 'AK 47 [96x48].png').convert('RGBA'))
cells['shotgun'] = cell(Image.open(R + '/GUNS_V1.00/V1.00/PNG/[design]Shotgun_V1.02.png').convert('RGBA'))
for n, (c, r) in {'tee': (0, 1), 'hoodie': (1, 4), 'jacket': (4, 2), 'vest': (3, 6), 'leather': (5, 0), 'plate': (6, 9), 'goldplate': (8, 15), 'jade': (7, 17)}.items(): cells[n] = cell(grid(AR, 16, 16, c, r))
for n, c in {'backpack': 1, 'compass': 6, 'rope': 5, 'tarp': 0}.items(): cells[n] = cell(grid(CA, 16, 16, c, 0))
for n, (c, r) in {'herb': (0, 0), 'mushroom': (0, 1), 'honey': (1, 1), 'flower': (2, 0)}.items(): cells[n] = cell(grid(NAT, 16, 16, c, r))
# ---------------------------------------------------------------- drawn here (no pack has them)
steel, steelL, steelD = C('#9aa3ad'), C('#d6dde3'), C('#5d6670'); wood, woodL, woodD = C('#a0703f'), C('#c99a5e'), C('#6e4a2a')
red, redD = C('#b8433a'), C('#7a2a26'); grip = C('#2c2a33'); gold = C('#e8b84a'); amber = C('#ffc64a')
def pipe(d): diag(d, 3, 13, 13, 3, 3, steel); diag(d, 3, 12, 12, 3, 1, steelL); d.rectangle((11, 2, 13, 4), fill=steelD)
def bat(d): diag(d, 3, 13, 7, 9, 2, woodD); diag(d, 6, 10, 13, 3, 4, wood); diag(d, 7, 8, 12, 3, 1, woodL); d.point((2, 14), fill=woodD)
def sbat(d): bat(d); [d.point(p, fill=C('#2a2a7a')) for p in [(8, 8), (9, 7), (10, 7), (11, 5)]]; d.point((12, 4), fill=red)
def machete(d): diag(d, 2, 14, 5, 11, 2, grip); d.polygon([(5, 10), (13, 2), (14, 4), (7, 12)], fill=steel); diag(d, 6, 10, 13, 3, 1, steelL)
def axe(d): diag(d, 3, 14, 11, 5, 2, red); d.polygon([(9, 2), (14, 4), (13, 9), (10, 6)], fill=steel); diag(d, 13, 4, 13, 8, 1, steelL)
def gaxe(d): diag(d, 3, 14, 11, 5, 2, woodD); d.polygon([(8, 1), (15, 3), (14, 10), (10, 6)], fill=steelD); diag(d, 14, 3, 14, 9, 1, gold); d.point((11, 4), fill=amber)
def lamp(d): d.ellipse((2, 6, 13, 11), outline=grip, width=2); d.rectangle((5, 5, 10, 9), fill=C('#3a3f4a')); d.rectangle((6, 6, 9, 8), fill=amber); d.point((7, 6), fill=C('#fff2b0'))
def helmet(d): d.pieslice((2, 3, 14, 17), 180, 360, fill=C('#2e3d57')); d.rectangle((3, 9, 13, 11), fill=C('#a7cbe0')); d.line((4, 9, 12, 9), fill=C('#e6f2fa')); d.line((2, 10, 2, 12), fill=C('#25324a'))
def radio(d, led): d.rectangle((4, 4, 11, 14), fill=C('#33363d')); d.line((10, 0, 10, 4), fill=grip, width=1); d.rectangle((5, 6, 10, 8), fill=C('#5a7a5a')); [d.point((x, y), fill=C('#22242a')) for x in (5, 7, 9) for y in (10, 12)]; d.point((5, 5), fill=led)
def watch(d): d.rectangle((6, 1, 9, 14), fill=C('#3a2a22')); d.ellipse((3, 4, 12, 12), fill=C('#c9c3b6')); d.ellipse((5, 6, 10, 10), fill=C('#f1ede4')); d.line((7, 8, 7, 6), fill=grip); d.line((7, 8, 9, 8), fill=grip)
def scarf(d, c1, c2): d.arc((2, 1, 13, 9), 0, 180, fill=c1, width=3); d.rectangle((9, 6, 11, 14), fill=c1); [d.point((10, y), fill=c2) for y in (8, 11)]; d.line((9, 14, 11, 14), fill=c2)
def cape(d, c1, c2): d.polygon([(5, 2), (10, 2), (14, 14), (1, 14)], fill=c1); d.line((5, 2, 3, 14), fill=c2); d.line((7, 3, 7, 14), fill=c2); d.rectangle((6, 1, 9, 2), fill=gold)
def pants(d, c1, c2, pk=False): d.rectangle((3, 2, 12, 5), fill=c1); d.polygon([(3, 5), (7, 5), (6, 15), (2, 15)], fill=c1); d.polygon([(8, 5), (12, 5), (13, 15), (9, 15)], fill=c1); d.line((3, 2, 12, 2), fill=c2); d.line((7, 6, 7, 14), fill=c2) if False else None; [d.rectangle((2, 8, 4, 10), fill=c2), d.rectangle((11, 8, 13, 10), fill=c2)] if pk else None
def key(d, c1, c2): d.ellipse((1, 1, 7, 7), outline=c1, width=2); diag(d, 6, 6, 14, 14, 2, c1); d.line((11, 11, 13, 9), fill=c1, width=2); d.line((13, 13, 14, 12), fill=c1); d.point((3, 2), fill=c2)
def bandage(d): d.rounded_rectangle((2, 5, 13, 10), 2, fill=C('#efe9da')); d.rectangle((6, 5, 9, 10), fill=C('#d9cfb8')); d.line((7, 6, 7, 9), fill=red); d.line((6, 7, 9, 7), fill=red)
def trailpack(d): d.rounded_rectangle((3, 2, 12, 14), 3, fill=C('#3d6a4a')); d.rectangle((4, 8, 11, 12), fill=C('#2f5239')); d.line((5, 5, 10, 5), fill=C('#6aa07a')); d.rectangle((6, 9, 9, 10), fill=amber)
def potion(d, c1, c2, big):
    if big: d.ellipse((3, 5, 12, 14), fill=c1); d.rectangle((6, 1, 9, 5), fill=C('#cfd8dc')); d.rectangle((6, 0, 9, 1), fill=C('#8a5c38')); d.point((5, 8), fill=c2); d.point((5, 9), fill=c2)
    else: d.rounded_rectangle((4, 6, 11, 14), 2, fill=c1); d.rectangle((6, 3, 9, 6), fill=C('#cfd8dc')); d.rectangle((6, 2, 9, 3), fill=C('#8a5c38')); d.point((5, 8), fill=c2)
def coin(d): d.ellipse((2, 2, 13, 13), fill=C('#e8b84a')); d.ellipse((4, 4, 11, 11), outline=C('#b9802b')); d.line((7, 5, 7, 10), fill=C('#b9802b')); d.point((4, 4), fill=C('#fff2b0'))
for n, f in {'pipe': pipe, 'bat': bat, 'signedbat': sbat, 'machete': machete, 'axe': axe, 'gateaxe': gaxe, 'headlamp': lamp, 'helmet': helmet,
             'beltradio': lambda d: radio(d, C('#7dff7a')), 'opradio': lambda d: radio(d, C('#ff5a4a')), 'watch': watch, 'scarf': lambda d: scarf(d, C('#a8323a'), C('#e8d9c0')),
             'scarfw': lambda d: scarf(d, C('#d7d2c6'), C('#8a8478')), 'cape': lambda d: cape(d, C('#6a5a3a'), C('#4a3f28')), 'cloak': lambda d: cape(d, C('#2a3550'), C('#1b2238')),
             'jeans': lambda d: pants(d, C('#3f5a86'), C('#2a3d5e')), 'cargo': lambda d: pants(d, C('#6a6a44'), C('#4a4a2e'), True), 'tactical': lambda d: pants(d, C('#2d3038'), C('#1c1e24'), True),
             'key_rust': lambda d: key(d, C('#9a6a44'), C('#c99a6e')), 'key_bronze': lambda d: key(d, C('#c9893a'), C('#f2c27a')), 'key_gold': lambda d: key(d, C('#e8b84a'), C('#fff2b0')),
             'bandage': bandage, 'trailpack': trailpack, 'potion_s': lambda d: potion(d, C('#d0453a'), C('#ffb3a8'), False), 'potion_l': lambda d: potion(d, C('#c0303a'), C('#ffb3a8'), True), 'potion_a': lambda d: potion(d, C('#3a8fd0'), C('#bfe4ff'), False), 'coin': coin}.items(): cells[n] = cell(draw(f))
names = list(cells); cols = 8; rows = (len(names) + cols - 1) // cols
atlas = Image.new('RGBA', (cols * 32, rows * 32))
meta = {}
for i, n in enumerate(names): atlas.paste(cells[n], ((i % cols) * 32, (i // cols) * 32)); meta[n] = i
# chests for the world: rows of the chest pack (closed), 16x16
CH = R + '/chests.png'
chest = Image.new('RGBA', (16 * 4, 16)); [chest.paste(grid(CH, 16, 16, c, r), (i * 16, 0)) for i, (c, r) in enumerate([(0, 0), (3, 0), (7, 2), (7, 5)])]
def uri(im): b = io.BytesIO(); im.save(b, 'PNG', optimize=True); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
json.dump({'atlas': uri(atlas), 'meta': meta, 'chest': uri(chest)}, open(OUT, 'w'))
v = Image.new('RGB', atlas.size, (40, 44, 52)); v.paste(atlas, (0, 0), atlas); v.resize((atlas.width * 3, atlas.height * 3), Image.NEAREST).save(WORK + '/icons_view.png')
print(len(names), atlas.size)
