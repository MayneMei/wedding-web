"""Builds the hand-drawn cat frames (4 walk + 6 reactions per cat) from the hand-drawn cat stickers and
props cut from the landmark stickers. python3 cats.py <repo> <outdir>"""
import sys, math
from PIL import Image, ImageDraw, ImageFilter, ImageChops

repo, outdir = sys.argv[1], sys.argv[2]
F = 340
NAVY = (47, 58, 86, 255)

def load(path):
    im = Image.open(path).convert("RGBA")
    a = im.getchannel("A").point(lambda v: 255 if v > 24 else 0)
    return im.crop(a.getbbox())

def outlined(im, width=7):
    """Give a cut-out a navy sticker outline."""
    pad = width + 2
    base = Image.new("RGBA", (im.width + pad * 2, im.height + pad * 2), (0, 0, 0, 0))
    base.paste(im, (pad, pad), im)
    a = base.getchannel("A").point(lambda v: 255 if v > 40 else 0)
    ring = a.filter(ImageFilter.MaxFilter(width * 2 + 1)).filter(ImageFilter.GaussianBlur(1))
    out = Image.new("RGBA", base.size, NAVY[:3] + (0,)); out.putalpha(ring)
    out.alpha_composite(base)
    return out

def masked(path, box, shape):
    """Cut a prop out of a sticker: box crop, then keep the inside of an ellipse or polygon (box coords)."""
    im = Image.open(path).convert("RGBA").crop(box)
    m = Image.new("L", im.size, 0); d = ImageDraw.Draw(m)
    if shape[0] == "ellipse": d.ellipse(shape[1], fill=255)
    else: d.polygon(shape[1], fill=255)
    m = m.filter(ImageFilter.GaussianBlur(1.2))
    im.putalpha(ImageChops.multiply(im.getchannel("A"), m))
    return outlined(im.crop(im.getbbox()), 6)

def fit(im, w=None, h=None):
    s = (w / im.width) if w else (h / im.height)
    return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)

def place(frame, im, cx, cy, rot=0):
    if rot: im = im.rotate(rot, Image.BICUBIC, expand=True)
    frame.alpha_composite(im, (round(cx - im.width / 2), round(cy - im.height / 2)))

def cat_on(frame, cat, width, left, rot=0, dy=0, sx=1.0):
    im = fit(cat, w=width)
    if sx != 1: im = im.resize((round(im.width * sx), im.height), Image.LANCZOS)
    if rot:
        # rotate about the bottom centre (the feet)
        big = Image.new("RGBA", (im.width * 2, im.height * 2), (0, 0, 0, 0)); big.alpha_composite(im, (im.width // 2, 0))
        big = big.rotate(rot, Image.BICUBIC, center=(im.width, im.height))
        frame.alpha_composite(big, (round(left - im.width / 2), round(F - 6 - im.height + dy)))
    else:
        frame.alpha_composite(im, (round(left), round(F - 6 - im.height + dy)))
    return im  # for head maths

def heart(size, color):
    s = size * 4
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    pts = []
    for k in range(120):
        t = k / 120 * 2 * math.pi
        x = 16 * math.sin(t) ** 3; y = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
        pts.append((s / 2 + x * s / 38, s / 2 + y * s / 38))
    d.polygon(pts, fill=color, outline=NAVY, width=round(s * .07))
    return im.resize((size, size), Image.LANCZOS)

props = {
    "maple": outlined(load(f"{repo}/public/pixel-walk/lm/ann-arbor-leaf-l.webp"), 0),
    "tea": masked(f"{repo}/public/waypoint-china.webp", (120, 0, 340, 240), ("poly", [(14, 52), (212, 52), (186, 232), (46, 232), (40, 120)])),
    "sushi": masked(f"{repo}/public/waypoint-japan.webp", (820, 640, 1170, 970), ("ellipse", (8, 20, 340, 320))),
    "croissant": masked(f"{repo}/public/waypoint-europe.webp", (60, 220, 470, 432), ("poly", [(60, 168), (88, 120), (128, 92), (163, 58), (205, 44), (252, 52), (292, 82), (334, 98), (372, 132), (392, 170), (362, 198), (300, 204), (200, 208), (108, 203), (66, 192)])),
    "rays": outlined(load(f"{repo}/public/pixel-walk/lm/hollywood-rays.webp"), 0),
}

cats = {
    # sticker, eye position as a fraction of the sticker (for the sunglasses)
    "toothless": (load(f"{repo}/public/journey-toothless-walk.webp"), (0.869, 0.44)),
    "coalball": (load(f"{repo}/public/journey-coltball-walk.webp"), (0.877, 0.302)),
}

def new(): return Image.new("RGBA", (F, F), (0, 0, 0, 0))

for name, (cat, eye) in cats.items():
    W = F * 0.9
    # walk: a small rock and lift on a four-beat cycle
    for i, (rot, dy, sx) in enumerate([(0, 0, 1.0), (-1.8, -6, 1.015), (0, -1, 0.99), (1.8, -6, 1.015)]):
        fr = new(); cat_on(fr, cat, W, (F - W * sx) / 2, rot, dy, sx)
        fr.save(f"{outdir}/{name}-walk-{i}.webp", quality=90)
    small = F * 0.74
    # reactions
    def base(rot=0, dy=0):
        fr = new(); im = cat_on(fr, cat, small, 4, rot, dy); return fr, im
    # 0 maple: a leaf drifting down to the nose
    fr, im = base(); top = F - 6 - im.height
    place(fr, fit(props["maple"], w=F * .3), 4 + im.width * .93, top + im.height * .08 - 10, rot=-20); fr.save(f"{outdir}/{name}-reaction-0.webp", quality=90)
    # 1 tea: the glass of iced lemon tea right at the nose
    fr, im = base(); tea = fit(props["tea"], h=F * .3); place(fr, tea, F - 4 - tea.width / 2, F - 6 - tea.height / 2); fr.save(f"{outdir}/{name}-reaction-1.webp", quality=90)
    # 2 sushi: a roll at the front paws
    fr, im = base(); place(fr, fit(props["sushi"], w=F * .27), F - F * .15, F - 6 - F * .12); fr.save(f"{outdir}/{name}-reaction-2.webp", quality=90)
    # 3 croissant
    fr, im = base(); cr = fit(props["croissant"], w=F * .4); place(fr, cr, F - 4 - cr.width / 2, F - 6 - cr.height / 2); fr.save(f"{outdir}/{name}-reaction-3.webp", quality=90)
    # 4 sunshine: sunglasses, and the sun's rays above
    fr, im = base(); top = F - 6 - im.height
    ex, ey = 4 + im.width * eye[0], top + im.height * eye[1]
    d = ImageDraw.Draw(fr); r = im.width * .05
    d.line([(ex - r * 2.4, ey - r * .55), (ex - r * .6, ey - r * .35)], fill=NAVY, width=round(r * .32))
    d.rounded_rectangle([ex - r * 1.05, ey - r * .8, ex + r * 1.15, ey + r * .75], radius=r * .55, fill=(36, 40, 56, 255), outline=NAVY, width=round(r * .25))
    d.line([(ex - r * .5, ey - r * .35), (ex + r * .2, ey - r * .55)], fill=(255, 255, 255, 200), width=round(r * .2))
    place(fr, fit(props["rays"], w=F * .3), ex + r * 1.5, max(F * .12, top - F * .02)); fr.save(f"{outdir}/{name}-reaction-4.webp", quality=90)
    # 5 reunion: a happy hop, hearts above
    fr = new(); im = cat_on(fr, cat, small, 4, -7, -14); top = F - 6 - im.height - 14
    place(fr, heart(round(F * .16), (231, 84, 110, 255)), F * .78, max(F * .11, top - F * .02), rot=12)
    place(fr, heart(round(F * .11), (243, 166, 192, 255)), F * .62, max(F * .07, top - F * .1), rot=-10)
    fr.save(f"{outdir}/{name}-reaction-5.webp", quality=90)
print("ok")
