# Watercolor paintings (p5.brush)

Procedural watercolors painted with [p5.brush](https://github.com/acamposuribe/p5.brush) 3.3.2 (standalone build,
vendored in `vendor/`, MIT), following the `watercolor-obj-p5` skill from
[morikyl/skills](https://github.com/morikyl/skills).

Each subject has its own folder with an editable sketch (`sketch.js`: settings, subject geometry and the
settings → paint mapping kept separate) and the exported PNG.

| Subject | Reference | Settings (detail / transparency / softness) | Output |
| --- | --- | --- | --- |
| Lemon iced tea | glass in `public/waypoint-china.webp` | 35 / 75 / 55, seed 20270423, transparent | `lemon-tea/lemon-tea.png` (600×800) |

## Render

Serve the repository root and open the sketch:

```sh
python3 -m http.server 8765
# http://127.0.0.1:8765/art/watercolor/lemon-tea/index.html
# Try other settings: ...index.html?detail=80&transparency=30&softness=20
```

Transparent output is "color-to-alpha" processed on export so the pigment has no white fringe on
coloured backgrounds.
