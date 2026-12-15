"""Cut the landmark stickers into the layers the map animates, and draw the cats in the stickers' style.

The map never draws new things on top of a landmark: every moving or changing part is taken
from the sticker's own art, so it keeps the same line, colour and grain. Run from the repo root:

    python3 scripts/landmark-layers.py

Needs numpy, scipy, Pillow and opencv-python-headless. Writes public/pixel-walk/lm/*.webp.
"""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public"
OUT = ROOT / "public" / "pixel-walk" / "lm"
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(7)


def load(key):
    return np.array(Image.open(SRC / f"waypoint-{key}.webp").convert("RGBA")).astype(np.float32)


def save(arr, name, quality=88, width=None):
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")
    if width and img.width > width:
        img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
    img.save(OUT / f"{name}.webp", quality=quality, method=6, exact=True)
    return img


def grain(shape, amount):
    """The stickers are drawn with a coloured-pencil grain; new pixels get the same texture."""
    g = ndimage.gaussian_filter(rng.normal(0, 1, shape[:2]), .7)
    return (g / (g.std() + 1e-6) * amount)[..., None]


def paint(arr, weight, color, amount=7):
    """Blend a colour (with pencil grain) into arr wherever weight > 0."""
    col = np.array(color, np.float32)[None, None, :] + grain(arr.shape, amount)
    w = np.clip(weight, 0, 1)[..., None]
    arr[..., :3] = arr[..., :3] * (1 - w) + col * w
    return arr


def circles_sdf(shape, circles):
    """Signed distance (in px) to a union of circles: negative inside."""
    yy, xx = np.mgrid[0:shape[0], 0:shape[1]].astype(np.float32)
    d = np.full(shape[:2], 1e9, np.float32)
    for cx, cy, r in circles:
        d = np.minimum(d, np.hypot(xx - cx, yy - cy) - r)
    return d


def bite(arr, circles, navy, line, rim, rim_color, food):
    """Take a bite out of the sticker: scalloped notch, an ink line round it and the soft inside just within."""
    out = arr.copy()
    d = circles_sdf(arr.shape, circles)
    inside = np.clip(.5 - d, 0, 1)  # antialiased bite
    # Only food gets the soft inside; elsewhere the ink line alone closes the shape.
    near = np.clip(1 - np.abs(d - (line + rim / 2)) / (rim / 2 + .5), 0, 1) * food
    paint(out, near * (d > line - .5), rim_color, 6)
    ink = np.clip(line + .5 - d, 0, 1) * (d > -1)
    paint(out, ink, navy, 5)
    out[..., 3] *= 1 - inside
    return out


def hsv(arr):
    return cv2.cvtColor(arr[..., :3].astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)


def croissant():
    """A bite out of the croissant's top, just right of its hump: the Sagrada Familia shows behind it."""
    a = load("europe")
    h = hsv(a)
    food = ((h[..., 0] > 8) & (h[..., 0] < 28) & (h[..., 1] > 110) & (a[..., 3] > 200))
    food = ndimage.binary_closing(food, iterations=3) & (np.mgrid[0:a.shape[0], 0:a.shape[1]][0] > 262)
    circles = [(332, 291, 21), (310, 285, 13), (354, 304, 12)]
    d = circles_sdf(a.shape, circles)
    # What the bite uncovers: the croissant and its ink line give way to the church's sandstone.
    pastry = ndimage.binary_dilation(food, iterations=16)
    reveal = (d < 0) & pastry
    behind = np.zeros(food.shape, bool)
    behind[236:262, 300:330] = True  # sandstone just above, between the church's dark stripes
    behind &= (h[..., 2] > 170) & (h[..., 1] < 120)
    out = paint(a.copy(), ndimage.gaussian_filter(reveal.astype(np.float32), .6), np.median(a[behind][:, :3], axis=0), 6)
    soft = np.clip(1 - np.abs(d - 13) / 5, 0, 1) * food
    paint(out, soft * (d > 7), (250, 226, 160), 6)
    paint(out, np.clip(7.5 - d, 0, 1) * (d > -1.2) * ndimage.binary_dilation(food, iterations=2), (66, 84, 111), 5)
    save(out, "europe-bitten")


def maki():
    a = load("japan")
    h = hsv(a)
    # Rice (cream) and nori (deep green) of the roll on the right; the plate is not food.
    rice = (h[..., 1] < 60) & (h[..., 2] > 200)
    nori = (h[..., 2] < 90) & (h[..., 0] > 40) & (h[..., 0] < 100)
    food = ((rice | nori) & (a[..., 3] > 200)).astype(np.float32)
    bitten = bite(a, [(1132, 686, 58), (1072, 662, 36), (1160, 752, 36)], (48, 57, 87), 19, 16, (251, 246, 233), food)
    save(bitten, "japan-bitten", width=840)


def tea():
    """Three sips: the same glass with the lemon tea a little lower each time (patches over the glass only)."""
    a = load("china")
    h = hsv(a)
    tea_px = (h[..., 0] < 20) & (h[..., 1] > 85) & (h[..., 2] > 110)
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]].astype(np.float32)
    inside = np.zeros(a.shape[:2], bool)
    inside[84:200, 157:313] = True
    # The old surface: the ink curve where the tea meets the empty glass, either side of the ice cube.
    navy = (a[..., 2] > a[..., 0] + 20) & (a[..., 0] < 120)
    old_line = navy & (((xx > 152) & (xx < 186) & (yy > 88) & (yy < 108)) | ((xx > 283) & (xx < 318) & (yy > 88) & (yy < 106)))
    frames = []
    for level in (112, 128, 146):
        out = a.copy()
        # The surface sags a touch in the middle, like the original's ellipse.
        surface = level + 7 * (1 - ((xx - 235) / 80) ** 2)
        empty = inside & (yy < surface) & (tea_px | old_line)
        empty = empty | (inside & old_line)
        protect = (h[..., 1] < 70) & (h[..., 2] > 200) | (h[..., 0] > 20) & (h[..., 1] > 80) | navy & ~old_line  # ice, straw, lemon, ink
        empty = ndimage.binary_closing(empty, iterations=2) & inside & (yy < surface + 1) & ~protect
        empty |= inside & old_line
        paint(out, ndimage.gaussian_filter(empty.astype(np.float32), .6) * inside, (251, 237, 214), 5)
        line = inside & (np.abs(yy - surface) < 2.4) & ndimage.binary_dilation(tea_px, iterations=3)
        paint(out, ndimage.gaussian_filter(line.astype(np.float32), .5) * 1.15, (73, 91, 118), 4)
        frames.append(out)
    # The straw above the rim bends (like a bendy straw) towards the cat's mouth: lift it off.
    green = (h[..., 0] > 30) & (h[..., 0] < 50) & (h[..., 1] > 80) & (a[..., 3] > 200) & (yy < 64)
    straw = (a[..., 3] > 8) & (xx > 248) & (xx < 304) & ((yy < 57) | ndimage.binary_dilation(green, iterations=9) & (yy < 64))
    save(layer(a, ndimage.gaussian_filter(straw.astype(np.float32), .5), (250, 0, 304, 66)), "china-straw")
    save(split_behind(a, straw), "china-base")
    box = (150, 80, 320, 170)  # x0, y0, x1, y1 of the patch
    for i, f in enumerate(frames):
        patch = f[box[1]:box[3], box[0]:box[2]].copy()
        save(patch, f"china-sip-{i}")
    return box, a.shape


def inpaint(arr, mask, radius=6):
    """Fill a hole from what surrounds it, then give it the pencil grain back."""
    rgb = arr[..., :3].astype(np.uint8)
    m = (mask * 255).astype(np.uint8)
    filled = cv2.inpaint(rgb, m, radius, cv2.INPAINT_TELEA).astype(np.float32)
    w = mask[..., None].astype(np.float32)
    out = arr.copy()
    out[..., :3] = arr[..., :3] * (1 - w) + (filled + grain(arr.shape, 5)) * w
    return out


def layer(arr, mask, box):
    """Pixels under mask, cropped to box, everything else transparent."""
    out = arr.copy()
    out[..., 3] *= mask
    x0, y0, x1, y1 = box
    return out[y0:y1, x0:x1]


def components(alpha, box):
    """Alpha mask of the connected shapes that lie within box."""
    x0, y0, x1, y1 = box
    lab, n = ndimage.label(alpha > 8)
    keep = np.zeros(alpha.shape, bool)
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        if sl[0].start >= y0 and sl[0].stop <= y1 and sl[1].start >= x0 and sl[1].stop <= x1:
            keep |= lab == i
    return keep


def ann_arbor():
    a = load("ann-arbor")
    base = a.copy()
    alpha = a[..., 3]
    # Flag: everything right of the pole, at the top.
    flag = np.zeros(alpha.shape, np.float32)
    flag[4:92, 259:396] = 1
    flag[86:92, :] *= 0  # the tower top starts just below
    flag[84:92, 259:330] = 1
    flag *= (alpha > 0)
    save(layer(a, flag, (255, 2, 398, 94)), "ann-arbor-flag")
    base[..., 3] *= 1 - flag
    # The two maple leaves float free of the building.
    for name, box in (("leaf-l", (40, 95, 182, 232)), ("leaf-r", (335, 120, 452, 232))):
        m = components(alpha, box).astype(np.float32)
        save(layer(a, m, box), f"ann-arbor-{name}")
        base[..., 3] *= 1 - m
    # The front door: the panel becomes its own layer; behind it, the warm hall.
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]].astype(np.float32)
    cx, top, half, bottom = 257.5, 408, 20.5, 447
    arch = ((np.abs(xx - cx) <= half) & (yy >= top) & (yy <= bottom)) | (np.hypot(xx - cx, yy - top) <= half)
    arch = ndimage.gaussian_filter(arch.astype(np.float32), .6)
    box = (233, 383, 283, 449)
    save(layer(a, arch, box), "ann-arbor-door")
    glow = np.clip(1 - np.hypot((xx - cx) / 26, (yy - 446) / 44), 0, 1)
    hall = np.array([92, 50, 38], np.float32) * (1 - glow[..., None]) + np.array([255, 205, 120], np.float32) * glow[..., None]
    w = arch[..., None]
    base[..., :3] = base[..., :3] * (1 - w) + (hall + grain(a.shape, 4)) * w
    save(base, "ann-arbor-base")
    # The doorway's surround, drawn again in front of the cat while it steps through the door.
    porch = np.ones(alpha.shape, np.float32) - arch
    save(layer(base, porch, (205, 360, 310, 474)), "ann-arbor-porch")
    # Lights on: every lit window gets brighter and softly glows (a patch over the building).
    h = hsv(a)
    lit = ((h[..., 0] > 15) & (h[..., 0] < 32) & (h[..., 1] > 140) & (h[..., 2] > 190) & (yy > 250)).astype(np.float32)
    lit = ndimage.gaussian_filter(lit, .8)
    on = a.copy()
    paint(on, lit, (255, 236, 150), 4)
    halo = ndimage.gaussian_filter(lit, 6) * 1.3
    on[..., :3] += np.clip(halo, 0, 1)[..., None] * np.array([60, 40, 0], np.float32) * (alpha[..., None] > 0)
    box = (40, 250, 430, 450)
    save(on[box[1]:box[3], box[0]:box[2]], "ann-arbor-lit")


def split_behind(a, mask):
    """Lift mask off the sticker. Where it stuck out past the sticker's edge the base becomes transparent,
    so the moving layer can swing there; where the sticker's own scene is behind it the original stays,
    hidden under the layer (it only ever moves a few pixels)."""
    alpha = a[..., 3]
    _, (iy, ix) = ndimage.distance_transform_edt(mask, return_indices=True)
    inside = ndimage.binary_opening((alpha[iy, ix] > 128) & mask, iterations=2)
    base = a.copy()
    base[..., 3] = alpha * (1 - np.clip(ndimage.gaussian_filter(ndimage.binary_dilation(mask & ~inside, iterations=1).astype(np.float32), .5) * 1.4, 0, 1))
    return base


def hollywood():
    a = load("hollywood")
    alpha = a[..., 3]
    h = hsv(a)
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]].astype(np.float32)
    # Right palm's crown: its olive fronds, pale highlights and coconuts, with their own ink line.
    region = (xx > 380) & (xx < 608) & (yy > 196) & (yy < 336)
    frond = region & (h[..., 0] > 22) & (h[..., 0] < 45) & (h[..., 1] > 50) & (h[..., 2] > 90) & (h[..., 2] < 215)
    frond = ndimage.binary_opening(frond, iterations=2)
    lab, _ = ndimage.label(frond)
    sizes = np.bincount(lab.ravel()); sizes[0] = 0
    frond = np.isin(lab, np.where(sizes > 400)[0])
    nut = region & ((h[..., 0] < 12) | (h[..., 0] > 170)) & (h[..., 1] > 110) & ndimage.binary_dilation(frond, iterations=25)
    crown = ndimage.binary_closing(frond | nut, iterations=4)
    crown = ndimage.binary_fill_holes(crown)
    crown = ndimage.binary_dilation(crown, iterations=16) & (alpha > 8) & region  # the ink line round it
    crown &= ~((xx < 470) & (yy > 318))  # the trunk top stays put
    # Crumbs of the crown's ink line that the grow missed would be left hanging in the air: take them too.
    rest, _ = ndimage.label((alpha > 8) & region & ~crown)
    sizes = np.bincount(rest.ravel()); sizes[0] = 0
    crown |= np.isin(rest, np.where((sizes > 0) & (sizes < 2500))[0])
    soft = ndimage.gaussian_filter(crown.astype(np.float32), .5)
    box = (378, 194, 608, 338)
    save(layer(a, soft, box), "hollywood-crown")
    base = split_behind(a, crown)
    # The sun's rays twinkle on their own.
    rays = components(alpha, (335, 120, 450, 226)).astype(np.float32)
    save(layer(a, rays, (335, 120, 450, 226)), "hollywood-rays")
    base[..., 3] *= 1 - rays
    save(base, "hollywood-base")


def bay():
    a = load("bay-area")
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]].astype(np.float32)
    h = hsv(a)
    water = (h[..., 0] > 95) & (h[..., 0] < 118) & (h[..., 1] > 60) & (h[..., 2] > 104)
    # The sailboat: sails, mast and hull inside their ink line.
    from PIL import ImageDraw
    shape = Image.new("L", (a.shape[1], a.shape[0]), 0)
    d = ImageDraw.Draw(shape)
    d.polygon([(431, 291), (388, 358), (474, 358)], fill=255)
    d.polygon([(376, 352), (488, 352), (472, 382), (390, 382)], fill=255)
    hull = np.array(shape) > 0
    # Everything that is not water and touches that outline belongs to the boat (its ink line included).
    dry = ~water & (yy > 304) & (yy < 390) & (xx > 366) & (xx < 494)
    lab, _ = ndimage.label(dry)
    touch = np.unique(lab[ndimage.binary_erosion(hull, iterations=4)])
    boat = np.isin(lab, touch[touch > 0]) | ndimage.binary_erosion(hull, iterations=3)
    boat = ndimage.binary_fill_holes(ndimage.binary_closing(boat, iterations=2))
    # The mast tip pokes above the far shore: take its ink with it.
    ink = (a[..., 2] > a[..., 0] + 15) & (h[..., 2] < 120)
    tip = ink & (yy <= 304) & (yy > 286) & (np.abs(xx - 432) < 8)
    boat |= tip
    boat &= ~((yy > 381) & (h[..., 1] < 70))  # the wave under the hull stays in the water
    soft = ndimage.gaussian_filter(boat.astype(np.float32), .6)
    box = (370, 282, 492, 388)
    save(layer(a, soft, box), "bay-area-boat")
    # The hull alone, drawn in front of a cat sitting in the boat.
    save(layer(a, soft * (yy >= 349), box), "bay-area-hull")
    # Behind the boat: open water, in the water's own colour and grain. Where the mast tip crossed
    # the far shore, the shore is filled in from around it.
    hole = ndimage.binary_dilation(boat, iterations=6)
    ring = ndimage.binary_dilation(hole, iterations=12) & ~hole & water
    tone = np.median(a[ring][:, :3], axis=0)
    wet = hole & (yy >= 302)
    base = paint(a.copy(), ndimage.gaussian_filter(wet.astype(np.float32), 1.2) * ndimage.binary_dilation(wet, iterations=3), tone, 6)
    top = ndimage.binary_dilation(tip, iterations=3) & (yy < 302)
    hill_ring = ndimage.binary_dilation(top, iterations=6) & ~top & ~water & ~ink & (yy < 303)
    base = paint(base, ndimage.gaussian_filter(top.astype(np.float32), .8), np.median(a[hill_ring][:, :3], axis=0), 6)
    save(base, "bay-area-base")


def epx(a):
    """Scale2x (EPX): doubles pixel art, rounding off its diagonals."""
    h, w, _ = a.shape
    p = np.pad(a, ((1, 1), (1, 1), (0, 0)), mode="edge")
    A, B, C, D, E = p[:-2, 1:-1], p[1:-1, 2:], p[1:-1, :-2], p[2:, 1:-1], a
    eq = lambda x, y: np.all(x == y, axis=2)
    o = np.zeros((h * 2, w * 2, a.shape[2]), a.dtype)
    o[0::2, 0::2] = np.where((eq(C, A) & ~eq(C, D) & ~eq(A, B))[..., None], A, E)
    o[0::2, 1::2] = np.where((eq(A, B) & ~eq(A, C) & ~eq(B, D))[..., None], B, E)
    o[1::2, 0::2] = np.where((eq(D, C) & ~eq(D, B) & ~eq(C, A))[..., None], C, E)
    o[1::2, 1::2] = np.where((eq(B, D) & ~eq(B, A) & ~eq(D, C))[..., None], D, E)
    return o


def cat_art():
    """The cat as the stickers draw things: smooth shapes, a navy ink line round it and pencil grain.
    The map crossfades to these frames while the cat is inside a landmark's little scene."""
    ink = np.array((43, 56, 85), np.float32)
    for cat in ("toothless", "coalball"):
        for kind, n in (("walk", 4), ("reaction", 6)):
            for i in range(n):
                a = np.array(Image.open(SRC / "pixel-walk" / f"{cat}-{kind}-{i}.png").convert("RGBA"))
                a[..., 3] = np.where(a[..., 3] > 100, 255, 0)
                a = epx(epx(a)).astype(np.float32)  # 68 -> 272
                al = a[..., 3] / 255
                rgb = ndimage.gaussian_filter(a[..., :3] * al[..., None], (1.3, 1.3, 0)) / np.maximum(ndimage.gaussian_filter(al, 1.3), 1e-3)[..., None]
                sil = np.clip((ndimage.gaussian_filter(al, 1.6) - .5) * 4 + .5, 0, 1)
                outer = ndimage.distance_transform_edt(ndimage.gaussian_filter(al, 3.2) < .42)
                line = np.clip(8 - outer, 0, 1)
                g = grain(a.shape, 1)[..., 0]
                rgb = rgb + g[..., None] * 5
                col = rgb * sil[..., None] + (ink + g[..., None] * 4) * (1 - sil[..., None])
                out = np.dstack([col, np.maximum(sil, line) * 255])
                img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGBA")
                img.save(SRC / "pixel-walk" / f"{cat}-art-{kind}-{i}.webp", quality=90, method=6, exact=True)


INV = ROOT / "public" / "pixel-walk"


def invitation():
    """The invitation card the cat flies into at the end: the card squared up, and each painted cat
    (with the little marks drawn beside it) cut out so they can move. The base keeps the cats, so a
    layer that moves a little never uncovers a hole."""
    src = np.array(Image.open(SRC / "invitation-backdrop.webp").convert("RGB")).astype(np.float32)
    # The card's corners in the photo (it lies about 2 degrees off square, on a shadow).
    quad = np.float32([[57.2, 46.5], [1075.2, 81.9], [1051.2, 791.2], [32.5, 756.2]])
    w, h = 1020, 712
    M = cv2.getPerspectiveTransform(quad, np.float32([[0, 0], [w, 0], [w, h], [0, h]]))
    a = cv2.warpPerspective(src, M, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    hv = hsv(a)
    H, S, V = hv[..., 0], hv[..., 1], hv[..., 2]
    paper = (S < 30) & (V > 215)
    yellow = (H >= 15) & (H <= 32) & (S > 110) & (V > 170)
    red = ((H < 8) | (H > 170)) & (S > 120)
    pt = lambda x, y: cv2.perspectiveTransform(np.float32([[[x, y]]]), M)[0, 0]

    def onto(box):
        """A box in the photo, as a box on the squared-up card."""
        c = np.array([pt(x, y) for x in box[::2] for y in box[1::2]])
        return [int(c[:, 0].min()), int(c[:, 1].min()), int(np.ceil(c[:, 0].max())), int(np.ceil(c[:, 1].max()))]

    def cut(seeds, box, drop=None):
        x0, y0, x1, y1 = onto(box)
        m = np.zeros(paper.shape, bool)
        m[y0:y1, x0:x1] = (~paper & ~yellow & ~red)[y0:y1, x0:x1]
        if drop is not None:
            m &= ~drop
        m = ndimage.binary_opening(m, iterations=1)
        lab, _ = ndimage.label(m)
        keep = np.zeros_like(m)
        for sx, sy in seeds:
            x, y = np.round(pt(sx, sy)).astype(int)
            keep |= (lab == lab[y, x]) & (lab[y, x] > 0)
        keep = ndimage.binary_fill_holes(ndimage.binary_closing(keep, iterations=3))
        return ndimage.gaussian_filter(keep.astype(np.float32), .8)

    yy, xx = np.mgrid[0:h, 0:w]
    # The bride's dress strokes just right of the tabby's head are not cat.
    dx, dy = pt(362, 642)
    ex, _ = pt(395, 700)
    tabby = cut([(250, 690), (330, 680)], (105, 570, 420, 770), drop=((xx > dx) & (yy < dy)) | (xx > ex))
    black = cut([(800, 700)], (640, 580, 990, 770))

    def marks(kind, box):
        x0, y0, x1, y1 = onto(box)
        m = np.zeros(paper.shape, bool)
        m[y0:y1, x0:x1] = kind[y0:y1, x0:x1]
        m = ndimage.binary_closing(m, iterations=2)
        return m

    dashes = marks(yellow, (130, 560, 205, 620))
    alarm = marks(red, (645, 605, 720, 685))
    out = np.dstack([a, np.full((h, w), 255, np.float32)])
    # Lift the marks off the base (they're drawn on plain paper) so they can pop in.
    base = out.copy()
    for m in (dashes, alarm):
        grow = ndimage.binary_dilation(m, iterations=3)
        base = inpaint(base, grow, 5)

    def piece(alpha, name):
        ys, xs = np.where(alpha > .02)
        box = (max(xs.min() - 2, 0), max(ys.min() - 2, 0), min(xs.max() + 3, w), min(ys.max() + 3, h))
        x0, y0, x1, y1 = box
        arr = np.dstack([a, alpha * 255])[y0:y1, x0:x1]
        save_to(arr, INV / f"invite-{name}.webp")
        print(name, "box", [round(v, 4) for v in (x0 / w, y0 / h, (x1 - x0) / w, (y1 - y0) / h)])

    piece(tabby, "coalball")
    piece(black, "toothless")
    piece(ndimage.gaussian_filter(dashes.astype(np.float32), .7), "marks-coalball")
    piece(ndimage.gaussian_filter(alarm.astype(np.float32), .7), "marks-toothless")
    save_to(base, INV / "invite-card.webp", 84)


def save_to(arr, path, quality=88):
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA").save(path, quality=quality, method=6, exact=True)


if __name__ == "__main__":
    croissant()
    maki()
    tea()
    ann_arbor()
    hollywood()
    bay()
    cat_art()
    invitation()
    print("wrote", sorted(p.name for p in OUT.iterdir()))
