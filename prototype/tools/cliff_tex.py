"""Cliff and grass textures from the grass-block tileset the user sent (Free_tileset.png): the side faces of a block become the plateau walls, its top the plateau grass."""
import json, re
import pathlib
import os as _os
PACKS = _os.environ.get('LQ_PACKS', str(__import__('pathlib').Path(__file__).resolve().parents[3] / 'art-packs'))  # purchased packs, kept out of git
WORK = _os.environ.get('LQ_WORK', str(__import__('pathlib').Path(__file__).resolve().parents[1] / 'out' / 'work'))
import numpy as np
from PIL import Image
im = np.array(Image.open(PACKS + '/Free_tileset.png').convert('RGBA'))
pack = lambda p: int(p[0]) | (int(p[1]) << 8) | (int(p[2]) << 16)
blocks = [(192, 0), (0, 0), (64, 32)]   # plain grass block first; two more for variety on the sides
L, R = [], []
for (by, bx) in blocks:
    b = im[by:by + 32, bx:bx + 32]
    for c in range(16):
        t = 8 + c // 2; L.append([pack(b[t + r, c]) for r in range(17)])
        c2 = 31 - c; t = 8 + c // 2; R.append([pack(b[t + r, c2]) for r in range(17)][::1])
R = [col for col in R]
top = im[192:208, 0:32]
G = [[pack(top[y, x]) if top[y, x, 3] > 0 else 0 for x in range(32)] for y in range(16)]
# the block's bright greens go to the map's own grass ramp (by brightness), so the plateau matches the ground around it
import colorsys
RAMP = [(0x4a, 0x5e, 0x3a), (0x5c, 0x74, 0x46), (0x6d, 0x8a, 0x50), (0x7f, 0x9a, 0x5e)]
def regreen(c):
    if not c: return c
    r, g, b = c & 255, (c >> 8) & 255, (c >> 16) & 255
    h, s_, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    if 0.17 < h < 0.45 and s_ > 0.25:
        k = min(3, max(0, int((v - 0.3) / 0.5 * 4))); q = RAMP[k]; return q[0] | (q[1] << 8) | (q[2] << 16)
    return c
L = [[regreen(c) for c in col] for col in L]; R = [[regreen(c) for c in col] for col in R]; G = [[regreen(c) for c in row] for row in G]
js = 'const CLIFF_TEX = ' + json.dumps({'L': L, 'R': R, 'G': G}) + ';\n'
p = str(pathlib.Path(__file__).resolve().parents[1] / 'src' / 'assets.js'); s = open(p).read()
s = re.sub(r'const CLIFF_TEX = .*;\n', '', s)
s = s.replace('const PROPS3_PNG', js + 'const PROPS3_PNG', 1)
open(p, 'w').write(s); print(len(L), len(R))
