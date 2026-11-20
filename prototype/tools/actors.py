"""Shrink side-view character sheets to map scale and give each its own palette touch.
Usage: python3 -I actors.py <out json>"""
import pathlib
import os as _os
PACKS = _os.environ.get('LQ_PACKS', str(__import__('pathlib').Path(__file__).resolve().parents[3] / 'art-packs'))  # purchased packs, kept out of git
WORK = _os.environ.get('LQ_WORK', str(__import__('pathlib').Path(__file__).resolve().parents[1] / 'out' / 'work'))
import sys, json, io, base64, colorsys, glob
import numpy as np
from PIL import Image
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
U = PACKS + '/CSE499/'
TS = glob.glob(PACKS + '/src/p2/Tiny Swords/**/Torch_Red.png', recursive=True)[0]
TR = glob.glob(PACKS + '/src/p1/Tiny RPG*/**/Characters(100x100 split)', recursive=True)[0]
EW = glob.glob(PACKS + '/more/pers/EVil Wizard 2/**/Idle.png', recursive=True)[0].rsplit('/', 1)[0]
def strip(f, fw, fh, row=0, n=None):
    im = Image.open(f).convert('RGBA'); n = n or im.width // fw
    return [im.crop((i * fw, row * fh, i * fw + fw, row * fh + fh)) for i in range(n)]
from PIL import Image as _I

def _shift(im, dx, dy):
    o = Image.new('RGBA', im.size); o.paste(im, (dx, dy), im); return o
def spear(color):
    idle = strip(fPACKS + '/Spear-Goblin-Free/Spear-Goblin-Free/{color}/Idle/goblin-idle-sheet.png', 112, 96)
    run = [_shift(idle[i % 4], 0, -2 if i % 2 else 0) for i in range(6)]
    attack = [_shift(idle[i % 4], dx, dy) for i, (dx, dy) in enumerate([(-2, 0), (-3, -1), (4, 0), (8, 1), (5, 0), (1, 0)])]
    return {'idle': idle, 'run': run, 'attack': attack}
FP = PACKS + '/Tiny_Swords_Free_Pack/Tiny Swords (Free Pack)/Units/Blue Units/'
ACT = {
  'goblin': dict(h=25, anims=spear('Original'), hue=[]),
  'tnt': dict(h=25, anims=spear('Crimson'), hue=[]),
  'brute': dict(h=31, anims={k: strip(f'{TR}/Blood Monster_A/Blood Monster_A/Blood Monster_A_{v}.png', 100, 100) for k, v in [('idle', 'Idle'), ('run', 'Walk'), ('attack', 'Attack01'), ('death', 'Death')]}, hue=[]),
  'demon': dict(h=30, anims={k: strip(f'{TR}/Demon_A/Demon_A/Demon_A_{v}.png', 100, 100) for k, v in [('idle', 'Idle'), ('run', 'Walk'), ('attack', 'Attack01'), ('death', 'Death')]}, hue=[(0.93, 0.08, 0.80)]),
  'wizard': dict(h=50, anims={k: strip(f'{EW}/{v}.png', 250, 250) for k, v in [('idle', 'Idle'), ('attack', 'Attack1')]}, hue=[(0.55, 0.85, 0.94)]),
  'merchant': dict(h=30, anims={'idle': strip(U + 'EPIC RPG World Pack - [FREE Demo]Ancient Ruins - Copia/Characters/NPC Merchant-idle.png', 110, 110)}, hue=[]),
  'smith': dict(h=31, anims={'idle': strip(U + 'FREE - Blacksmith 2D Pixel Art/FREE - Blacksmith 2D Pixel Art/Sprites/BLACKSMITH.png', 96, 96)}, hue=[]),
  'sheep': dict(h=15, anims={'idle': strip(U + 'Tiny Swords/Tiny Swords (Update 010)/Resources/Sheep/HappySheep_All.png', 128, 128, 0, 8), 'run': strip(U + 'Tiny Swords/Tiny Swords (Update 010)/Resources/Sheep/HappySheep_All.png', 128, 128, 1, 6)}, hue=[]),
  'critter': dict(h=13, anims={'idle': strip(U + 'EPIC RPG World Pack - [FREE Demo]Ancient Ruins - Copia/Characters/luck creature-idle.png', 96, 96), 'run': strip(U + 'EPIC RPG World Pack - [FREE Demo]Ancient Ruins - Copia/Characters/luck creature-run.png', 96, 96)}, hue=[]),
  'gspear': dict(h=24, anims={'idle': strip(PACKS + '/Spear-Goblin-Free/Spear-Goblin-Free/Crimson/Idle/goblin-idle-sheet.png', 112, 96)}, hue=[]),
  'gspear2': dict(h=24, anims={'idle': strip(PACKS + '/Spear-Goblin-Free/Spear-Goblin-Free/Ash/Idle/goblin-idle-sheet.png', 112, 96)}, hue=[]),
  'lancer': dict(h=27, anims={'idle': strip(FP + 'Lancer/Lancer_Idle.png', 320, 320)}, hue=[]),
  'pawn': dict(h=22, anims={'idle': strip(FP + 'Pawn/Pawn_Idle Axe.png', 192, 192), 'run': strip(FP + 'Pawn/Pawn_Run Axe.png', 192, 192), 'work': strip(FP + 'Pawn/Pawn_Interact Axe.png', 192, 192)}, hue=[]),
  'monk': dict(h=24, anims={'idle': strip(FP + 'Monk/Idle.png', 192, 192), 'run': strip(FP + 'Monk/Run.png', 192, 192)}, hue=[]),
}
from pxutil import shrink  # noqa: same palette-snapping box filter
def hue_shift(im, rules):
    if not rules: return im
    a = np.array(im); m = a[:, :, 3] > 0
    for y, x in zip(*np.nonzero(m)):
        r, g, b = a[y, x, :3] / 255; h, s, v = colorsys.rgb_to_hsv(r, g, b)
        for lo, hi, to in rules:
            inside = (h >= lo or h <= hi) if lo > hi else (lo <= h <= hi)
            if s > 0.3 and inside: a[y, x, :3] = [round(c * 255) for c in colorsys.hsv_to_rgb(to, min(1, s * 0.9), v)]; break
    return Image.fromarray(a)
out = {}
for name, A in ACT.items():
    frames = [f for fr in A['anims'].values() for f in fr]
    bb = None
    for f in frames:
        b = f.getbbox()
        if b: bb = b if bb is None else (min(bb[0], b[0]), min(bb[1], b[1]), max(bb[2], b[2]), max(bb[3], b[3]))
    idle0 = A['anims']['idle'][0]; ib = idle0.getbbox(); k = A['h'] / (ib[3] - ib[1])
    rows = []
    for an, fr in A['anims'].items(): rows.append((an, [hue_shift(shrink(f.crop(bb), k), A['hue']) for f in fr]))
    cw = max(f.width for _, fr in rows for f in fr); ch = max(f.height for _, fr in rows for f in fr); cols = max(len(fr) for _, fr in rows)
    atlas = Image.new('RGBA', (cw * cols, ch * len(rows)))
    for r, (_, fr) in enumerate(rows):
        for i, f in enumerate(fr): atlas.paste(f, (i * cw, r * ch))
    i0 = rows[0][1][0]; a0 = np.array(i0)[:, :, 3] > 0; ys, xs = np.nonzero(a0)
    ay = int(ys.max()); bottom = xs[ys >= ay - 1]; ax = int(np.median(bottom))
    b = io.BytesIO(); atlas.save(b, 'PNG', optimize=True)
    out[name] = {'png': 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode(), 'cw': cw, 'ch': ch, 'cols': cols, 'ax': ax, 'ay': ay, 'anims': {an: [r, len(fr)] for r, (an, fr) in enumerate(rows)}}
    v = Image.new('RGB', atlas.size, (60, 70, 60)); v.paste(atlas, (0, 0), atlas); v.resize((atlas.width * 3, atlas.height * 3), Image.NEAREST).save(fWORK + '/act_{name}.png')
    print(name, cw, ch, cols, len(b.getvalue()))
json.dump(out, open(sys.argv[1], 'w'))
