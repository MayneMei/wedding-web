# Hand-drawn map art

The journey map's ground and the cats' frames in `public/hand/` are generated from the original pixel map's
layout and the hand-drawn stickers, so they can be redrawn after a tweak:

- Ground: `node scripts/hand-art/run.cjs public/pixel-walk/terrain.png public/hand/terrain.webp 7 0.82`
  (paint.js draws it in a headless browser; tree and fence spots are listed in run.cjs).
- Cats: `python3 scripts/hand-art/cats.py . public/hand` (4 walk frames and 6 reactions per cat, from
  `public/journey-*-walk.webp` and props cut from the landmark stickers).
