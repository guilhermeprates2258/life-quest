import numpy as np
from PIL import Image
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
