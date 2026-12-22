"""Draws public/email-cats.gif, the two cats walking at the top of the RSVP confirmation email.
Run: python3 scripts/draw-email-cats.py (needs Pillow)."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent / "public"
CARD, PATH, DASH = "#fffaf0", "#f3dfb8", "#d9b982"  # the email card's colour, so no transparency is needed
W, H, CAT, GROUND, STRIDE = 480, 214, 186, 196, 80
STEPS, SLIDE = 4, 2  # walk drawings per cycle; path positions per drawing

walk = {cat: [Image.open(ROOT / f"crayon/{cat}-walk-{i}.webp").convert("RGBA") for i in range(STEPS)] for cat in ("toothless", "coalball")}
frames = []
for n in range(STEPS * SLIDE):
    frame = Image.new("RGBA", (W, H), CARD)
    draw = ImageDraw.Draw(frame)
    draw.rounded_rectangle([6, GROUND - 12, W - 7, GROUND + 13], 12, fill=PATH)
    shift = n * STRIDE / (STEPS * SLIDE)
    for k in range(-1, W // STRIDE + 2):
        for x, y, w in ((14, GROUND + 5, 16), (54, GROUND - 5, 9)):
            left = x + k * STRIDE - shift
            if 14 < left and left + w < W - 14:
                draw.rounded_rectangle([left, y, left + w, y + 3], 2, fill=DASH)
    # A drawing apart, so the two don't march in step.
    for cat, x, offset in (("toothless", 40, 0), ("coalball", 252, 1)):
        frame.alpha_composite(walk[cat][(n // SLIDE + offset) % STEPS], (x, GROUND - CAT + 5))
    frames.append(frame.convert("RGB"))
    # The sprites' faint fringe would show as a box against the card.
    pixels = frames[-1].load()
    card = pixels[0, 0]
    for y in range(H):
        for x in range(W):
            if max(abs(a - b) for a, b in zip(pixels[x, y], card)) < 14:
                pixels[x, y] = card

# One palette for every frame, chosen for coverage so the small pinks and greens survive, with the card's colour exact.
sheet = Image.new("RGB", (W, H * 2))
for i in range(2):
    sheet.paste(frames[i * SLIDE], (0, H * i))
colours = sheet.quantize(254, method=Image.Quantize.MAXCOVERAGE, kmeans=3).getpalette()[:254 * 3]
palette = Image.new("P", (1, 1))
palette.putpalette(list(card) + colours + list(card))
frames = [frame.quantize(palette=palette, dither=Image.Dither.NONE) for frame in frames]
frames[0].save(ROOT / "email-cats.gif", save_all=True, append_images=frames[1:], duration=80, loop=0, optimize=True)
