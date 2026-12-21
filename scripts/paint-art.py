#!/usr/bin/env python3
"""Paint the pixel-art map and cats into a soft, hand-drawn look (public/painted/).

Run from the repo root:  python3 scripts/paint-art.py
Needs ffmpeg (xbr filter) and: pip install numpy scipy pillow opencv-python-headless
Steps: xBR 16x upscale -> median rounding -> k-means palette snap -> softer colours
-> coloured-pencil lines (inside shapes only for cats) -> paper grain and crayon strokes.
"""
import os, sys, subprocess, tempfile, numpy as np, cv2
from PIL import Image, ImageFilter
from scipy import ndimage
SRC = 'public/pixel-walk/'
DST = 'public/painted/'
TMP = tempfile.mkdtemp()
def palette(img, k, mask=None, seed=1):
    px = img.reshape(-1, 3) if mask is None else img[mask]
    rng = np.random.default_rng(seed); s = px[rng.choice(len(px), min(len(px), 200000), replace=False)].astype(np.float32)
    _, _, cen = cv2.kmeans(s, k, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 50, .5), 4, cv2.KMEANS_PP_CENTERS)
    return cen
def snap(img, cen):
    h, w, _ = img.shape; out = np.empty_like(img); flat = img.reshape(-1, 3).astype(np.float32); o = out.reshape(-1, 3)
    for i in range(0, len(flat), 1 << 20):
        d = ((flat[i:i+(1<<20), None, :] - cen[None]) ** 2).sum(2); o[i:i+(1<<20)] = cen[d.argmin(1)].astype(np.uint8)
    return out

def sprite(src, out, size):
    im = np.array(Image.open(src).convert('RGBA'))
    a = im[..., 3] > 127
    # fill transparent pixels with nearest opaque colour so edges don't pick up black
    idx = ndimage.distance_transform_edt(~a, return_distances=False, return_indices=True)
    rgb = im[..., :3][idx[0], idx[1]]
    def xbr(arr, name):
        name = os.path.join(TMP, name)
        Image.fromarray(arr).save(name + '.png')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', name + '.png', '-vf', 'format=rgb24,xbr=4,xbr=4', '-pix_fmt', 'rgb24', name + '_x.png'], check=True)
        return Image.open(name + '_x.png')
    col = xbr(rgb.astype(np.uint8), 'c')
    mask = xbr(np.repeat((a * 255).astype(np.uint8)[..., None], 3, 2), 'm').convert('L')
    mask = mask.filter(ImageFilter.GaussianBlur(9)).point(lambda v: 0 if v < 96 else 255 if v > 160 else int((v - 96) * 255 / 64))
    c = cv2.medianBlur(cv2.medianBlur(np.array(col), 21), 13)
    mk = np.array(mask) > 127
    cen = palette(c, 16, mk)
    c = snap(c, cen)
    for _ in range(2): c = snap(cv2.medianBlur(c, 13), cen)
    # softer colours (RGB here)
    lab = cv2.cvtColor(cen.astype(np.uint8)[None], cv2.COLOR_RGB2LAB)[0].astype(np.float32)
    lab[:, 0] = lab[:, 0] * .92 + 255 * .06; lab[:, 1:] = (lab[:, 1:] - 128) * .8 + 128
    soft = cv2.cvtColor(lab.clip(0, 255).astype(np.uint8)[None], cv2.COLOR_LAB2RGB)[0].astype(np.float32)
    li = ((c.reshape(-1, 1, 3).astype(np.float32) - cen[None]) ** 2).sum(2).argmin(1).reshape(c.shape[:2])
    img = soft[li]; H, W = li.shape
    # pencil lines inside the drawing only (never along the silhouette)
    lum = (soft @ np.array([.299, .587, .114], np.float32))[li]
    edge = np.zeros((H, W), np.float32)
    for dy, dx in [(0, 1), (1, 0), (1, 1), (1, -1)]:
        edge = np.maximum(edge, (np.abs(lum - np.roll(np.roll(lum, dy, 0), dx, 1)) > 18).astype(np.float32))
    edge = cv2.dilate(edge, np.ones((5, 5), np.uint8))
    edge *= cv2.erode((np.array(mask) > 127).astype(np.uint8), np.ones((15, 15), np.uint8))
    a = cv2.GaussianBlur(edge, (0, 0), 2.2) * .45
    img = img * (1 - a[..., None]) + cv2.erode(img, np.ones((9, 9), np.uint8)) * .75 * a[..., None]
    rng = np.random.default_rng(3)
    k = np.zeros((41, 41), np.float32); cv2.line(k, (0, 30), (40, 10), 1, 1); k /= k.sum()
    st = cv2.filter2D(rng.normal(0, 1, (H, W)).astype(np.float32), -1, k)
    gr = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 3)
    img = img * (1 + st[..., None] / st.std() * .03 + gr[..., None] / gr.std() * .025)
    col = Image.fromarray(img.clip(0, 255).astype(np.uint8))
    mask = Image.fromarray(cv2.GaussianBlur(cv2.erode(np.array(mask), np.ones((13, 13), np.uint8)), (0, 0), 2))
    m = np.array(mask) > 127
    lab, n = ndimage.label(m)
    if n > 1:
        sizes = ndimage.sum(m, lab, range(1, n + 1))
        keep = np.isin(lab, [i + 1 for i, v in enumerate(sizes) if v >= sizes.max() * 0.003])
        mask = Image.fromarray((np.array(mask) * keep).astype(np.uint8))
    col.putalpha(mask)
    w, h = col.size
    col.resize((size, round(size * h / w)), Image.LANCZOS).save(out, quality=92)

def terrain(OUT, MED=(21, 15), K=36):
    src = cv2.imread(SRC + 'terrain.png')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', SRC + 'terrain.png', '-vf', 'format=rgb24,xbr=4,xbr=4', '-pix_fmt', 'rgb24', os.path.join(TMP, 't16.png')], check=True)
    x = cv2.imread(os.path.join(TMP, 't16.png')); S = x.shape[0] // src.shape[0]
    for k in MED: x = cv2.medianBlur(x, k)
    cen = palette(x[::4, ::4].copy(), K)
    def nearest(img):
        flat = img.reshape(-1, 3).astype(np.float32); out = np.empty(len(flat), np.uint8)
        for i in range(0, len(flat), 1 << 20):
            out[i:i + (1 << 20)] = ((flat[i:i + (1 << 20), None] - cen[None]) ** 2).sum(2).argmin(1)
        return out.reshape(img.shape[:2])
    idx = nearest(x)
    for _ in range(2):   # clean thin bands
        idx = nearest(cv2.medianBlur(cen[idx].astype(np.uint8), 13))
    # --- path: smooth outline in index space
    sand_bgr = np.array([185, 210, 247], np.float32)
    si = int(((cen - sand_bgr) ** 2).sum(1).argmin())
    sp = (np.abs(src.astype(int) - sand_bgr.astype(int)).sum(2) < 40)
    big = cv2.resize(sp.astype(np.float32), (x.shape[1], x.shape[0]), interpolation=cv2.INTER_LINEAR)
    big = cv2.GaussianBlur(big, (0, 0), S * 1.3) > .5
    bad = (idx == si) & ~big
    ii = ndimage.distance_transform_edt(bad, return_distances=False, return_indices=True)
    idx = idx[ii[0], ii[1]]; idx[big] = si; del ii, bad
    # --- softer palette: lower chroma, lift lightness, pull towards the wedding palette
    lab = cv2.cvtColor(cen.astype(np.uint8)[None], cv2.COLOR_BGR2LAB)[0].astype(np.float32)
    L, A, B = lab[:, 0], lab[:, 1] - 128, lab[:, 2] - 128
    L = L * .88 + 255 * .1; A *= .72; B *= .72
    soft = cv2.cvtColor(np.stack([L, A + 128, B + 128], 1).clip(0, 255).astype(np.uint8)[None], cv2.COLOR_LAB2BGR)[0].astype(np.float32)
    soft = soft * .9 + np.array([242, 250, 254], np.float32) * .1     # a little cream in everything
    soft[si] = np.array([200, 219, 245], np.float32)                   # path: blush #F3E0D2
    img = soft[idx]
    # --- scale down to the served size
    W, H = 2370, 4150
    img = cv2.resize(img, (W, H), interpolation=cv2.INTER_AREA)
    small = cv2.resize(idx, (W, H), interpolation=cv2.INTER_NEAREST)
    # --- coloured-pencil lines where clearly different colours meet (darker shade of the darker side)
    lum = (soft @ np.array([.114, .587, .299], np.float32))[small]
    edge = np.zeros((H, W), np.float32); dark = np.full((H, W), 255, np.float32)
    for dy, dx in [(0, 1), (1, 0), (1, 1), (1, -1)]:
        sh = np.roll(np.roll(lum, dy, 0), dx, 1)
        d = np.abs(lum - sh)
        edge = np.maximum(edge, (d > 16).astype(np.float32))
    edge = cv2.dilate(edge, np.ones((2, 2), np.uint8))
    lineCol = cv2.erode(img, np.ones((5, 5), np.uint8)) * .72          # darker of the neighbours, darkened
    rng = np.random.default_rng(7)
    wob = cv2.GaussianBlur(rng.random((H // 8, W // 8)).astype(np.float32), (0, 0), 2)
    wob = cv2.resize(wob, (W, H)); wob = (wob - wob.min()) / (wob.max() - wob.min())
    a = cv2.GaussianBlur(edge, (0, 0), 1.0) * (.62 + .33 * wob)
    img = img * (1 - a[..., None]) + lineCol * a[..., None]
    # --- paper grain + crayon strokes
    grain = rng.normal(0, 1, (H, W)).astype(np.float32)
    fine = cv2.GaussianBlur(grain, (0, 0), 1.6)
    k = np.zeros((25, 25), np.float32); cv2.line(k, (0, 18), (24, 6), 1, 1); k /= k.sum()
    stroke = cv2.filter2D(rng.normal(0, 1, (H, W)).astype(np.float32), -1, k)
    blot = cv2.resize(cv2.GaussianBlur(rng.normal(0, 1, (H // 16, W // 16)).astype(np.float32), (0, 0), 3), (W, H))
    tex = 1 + fine / fine.std() * .018 + stroke / stroke.std() * .022 + blot / blot.std() * .02
    img = img * tex[..., None]
    cv2.imwrite(OUT, img.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 74])

if __name__ == '__main__':
    os.makedirs(DST, exist_ok=True)
    for cat in ('toothless', 'coalball'):
        for i in range(4): sprite(f'{SRC}{cat}-walk-{i}.png', f'{DST}{cat}-walk-{i}.webp', 320)
        for i in range(6): sprite(f'{SRC}{cat}-reaction-{i}.png', f'{DST}{cat}-reaction-{i}.webp', 320)
        sprite(f'{SRC}{cat}.png', f'{DST}{cat}.webp', 320)
        print('painted', cat)
    terrain(DST + 'terrain.webp')
    print('painted terrain')
