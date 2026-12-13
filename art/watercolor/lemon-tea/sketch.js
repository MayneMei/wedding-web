// Lemon iced tea — procedural watercolor painted with p5.brush 3.3.2 (standalone build, no p5.js).
// Reference: the lemon tea glass in public/waypoint-china.webp (the dim sum and rice rolls are left out).
// Follows the watercolor-obj-p5 skill: geometry is kept separate from rendering settings, the three
// artistic controls below change how it is painted, and the same seed gives a comparable result.
import * as brush from "../vendor/p5.brush-3.3.2.standalone.esm.js";

// ---------- Editable settings ----------
export const settings = {
  detail: 35, //        0 = a few broad masses … 100 = selective fine marks
  transparency: 75, //  0 = concentrated pigment … 100 = airy washes
  softness: 55, //      0 = irregular defined edges … 100 = mostly feathered / lost edges
  seed: 20270423,
  width: 600,
  height: 800,
  background: "transparent", // "transparent" | "white"
  ...Object.fromEntries(new URLSearchParams(location.search).entries().map(([k, v]) => [k, isNaN(+v) ? v : +v])),
};

// ---------- Subject geometry (normalized: x −0.5…0.5, y 0…1.35, y down) ----------
// Tall tumbler, slightly wider at the rim, seen a little from above.
const glass = {
  rim: { cx: 0, cy: 0.12, rx: 0.36, ry: 0.055 },
  base: { cx: 0, cy: 1.22, rx: 0.285, ry: 0.04 },
  liquidTop: 0.2, // tea surface, a little below the rim
  highlight: { from: 0.27, to: 1.08, x: -0.255, w: 0.05 }, // reserved white strip on the left wall
};
const palette = {
  teaLight: "#df8f3a",
  teaDeep: "#b4501b",
  glass: "#c9d8e2",
  contour: "#4a5870",
  ice: "#e9e6f3",
  iceShade: "#b7c3dc",
  lemon: "#f4c535",
  lemonDeep: "#e3a51c",
  pith: "#fbeab0",
  straw: "#69a44c",
  strawDeep: "#3f7a33",
};
const ice = [
  { x: -0.14, y: 0.3, s: 0.15, r: -0.25 },
  { x: 0.1, y: 0.26, s: 0.13, r: 0.3 },
  { x: -0.01, y: 0.42, s: 0.11, r: 0.1 }, // only painted at higher detail
];
const lemons = [
  { x: -0.07, y: 0.62, r: 0.15 },
  { x: 0.13, y: 0.8, r: 0.155 },
];
const straw = { inside: [0.03, 0.55], rimCross: [0.12, 0.12], tip: [0.24, -0.24], width: 0.05 };

// ---------- Settings → painting parameters (the actual mapping) ----------
const lerp = (a, b, t) => a + (b - a) * t;
function mapping(s) {
  const d = s.detail / 100, t = s.transparency / 100, f = s.softness / 100;
  return {
    washOpacity: Math.round(lerp(190, 70, t)), // one control for wash density…
    layers: t > 0.6 ? 1 : 2, //                  …and layering, so faint layers don't stack up opaque
    accentOpacity: Math.round(lerp(220, 150, t)), // darker identifying accents survive at any transparency
    bleed: lerp(0.06, 0.42, f),
    edgeSoft: lerp(0.15, 0.95, f),
    contourKeep: lerp(0.92, 0.38, f), // share of the glass contour that is reinforced
    contourSegments: Math.round(lerp(5, 14, d)),
    texture: lerp(0.35, 0.65, d),
    segmentLines: Math.round(lerp(3, 8, d)),
    iceCount: d >= 0.5 ? 3 : 2,
    sample: Math.round(lerp(28, 72, d)), // contour sampling
  };
}

// ---------- Helpers ----------
function fit(s) {
  const margin = 0.12;
  const w = s.width * (1 - 2 * margin), h = s.height * (1 - 2 * margin);
  const scale = Math.min(w / 0.9, h / 1.5); // object box ≈ 0.9 wide (straw included) × 1.5 tall
  const ox = s.width / 2, oy = s.height / 2 - scale * 0.5;
  return ([x, y]) => [ox + x * scale, oy + y * scale];
}
const ellipse = (e, n, from = 0, to = Math.PI * 2) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + (to - from) * (i / n);
    return [e.cx + Math.cos(a) * e.rx, e.cy + Math.sin(a) * e.ry];
  });
// Half-width of the glass interior at height y.
function wall(y) {
  const t = (y - glass.rim.cy) / (glass.base.cy - glass.rim.cy);
  return lerp(glass.rim.rx, glass.base.rx, Math.min(1, Math.max(0, t)));
}

// ---------- Painting ----------
async function paint() {
  const s = settings, m = mapping(s), P = fit(s);
  const canvas = brush.createCanvas(s.width, s.height, { parent: "#stage", pixelDensity: 1 });
  brush.seed(s.seed);
  brush.noiseSeed(s.seed);
  brush.scaleBrushes(s.width / 200);
  // clear() with no argument is transparent; passing undefined would clear to black.
  if (s.background === "white") brush.clear("#ffffff"); else brush.clear();
  // The standalone build puts the origin at the canvas centre; move it to the top-left corner.
  brush.translate(-s.width / 2, -s.height / 2);
  const poly = (pts) => brush.polygon(pts.map(P));
  const wash = (color, opacity = m.washOpacity, bleed = m.bleed) => {
    brush.noStroke();
    brush.noHatch();
    brush.fill(color, opacity);
    brush.fillBleed(bleed, "out", null, m.edgeSoft);
    brush.fillTexture(m.texture, 0.35);
  };

  const n = m.sample;
  const leftWall = Array.from({ length: n }, (_, i) => { const y = lerp(glass.rim.cy, glass.base.cy, i / (n - 1)); return [-wall(y), y]; });
  const rightWall = leftWall.map(([x, y]) => [-x, y]).reverse();

  // 1. Tea: light amber body, then a deeper wash settling toward the bottom.
  // The left edge bows inward along the highlight so that strip stays unpainted (a white reserve).
  const hl = glass.highlight;
  const reserve = (y) => {
    if (y <= hl.from || y >= hl.to) return 0;
    const u = (y - hl.from) / (hl.to - hl.from);
    return (hl.w + 0.02) * Math.sin(Math.PI * u) ** 0.6;
  };
  const tea = (top, inset, keepReserve = true) => {
    const bottom = glass.base.cy - 0.015;
    const ys = (from, to) => Array.from({ length: n }, (_, i) => lerp(from, to, i / (n - 1)));
    const surface = ellipse({ cx: 0, cy: top, rx: wall(top) - inset, ry: 0.04 }, 18, Math.PI, Math.PI * 2); // left → right, back edge
    const right = ys(top, bottom).map((y) => [wall(y) - inset, y]); // down the right wall
    const base = ellipse({ cx: 0, cy: bottom, rx: wall(bottom) - inset, ry: 0.035 }, 14, 0, Math.PI); // right → left, front edge
    const left = ys(bottom, top).map((y) => [-wall(y) + inset + (keepReserve ? reserve(y) : 0), y]); // up the left wall
    return [...surface, ...right.slice(1), ...base.slice(1), ...left.slice(1, -1)];
  };
  for (let k = 0; k < m.layers; k++) { wash(palette.teaLight, Math.min(255, m.washOpacity + 25)); poly(tea(glass.liquidTop, 0.006)); }
  brush.render();
  wash(palette.teaDeep, Math.round(m.washOpacity * 0.8));
  poly(tea(0.6, 0.016));
  brush.render();

  // 2. Ice can't be painted lighter than the tea, so it is suggested: a cool shaded face and a few pencil edges.
  ice.slice(0, m.iceCount).forEach((c) => {
    const corner = (a) => [c.x + Math.cos(a + c.r) * c.s * 0.62, c.y + Math.sin(a + c.r) * c.s * 0.55];
    const cube = [0.8, 2.4, 3.9, 5.5].map(corner);
    wash(palette.iceShade, Math.round(m.washOpacity * 0.9), m.bleed * 0.3);
    poly([cube[1], cube[2], [c.x, c.y + c.s * 0.12]]);
    brush.render();
    brush.noFill();
    brush.set("HB", palette.contour, 0.7);
    brush.spline([...cube, cube[0]].map(P), 0.35);
  });
  brush.render();

  // 4. Lemon slices pressed against the glass: rind, paler pith, then a few segment marks.
  lemons.forEach((l) => {
    const disc = (r, k = 30) => Array.from({ length: k }, (_, i) => { const a = (i / k) * Math.PI * 2; return [l.x + Math.cos(a) * r, l.y + Math.sin(a) * r * 0.97]; });
    wash(palette.lemonDeep, Math.min(255, m.washOpacity + 40), m.bleed * 0.5);
    poly(disc(l.r));
    wash(palette.pith, Math.min(255, m.washOpacity + 60), m.bleed * 0.3);
    poly(disc(l.r * 0.82));
    wash(palette.lemon, Math.min(255, m.washOpacity + 30), m.bleed * 0.4);
    poly(disc(l.r * 0.72));
  });
  brush.render();
  brush.noFill();
  lemons.forEach((l, li) => {
    for (let i = 0; i < m.segmentLines; i++) {
      const a = (i / m.segmentLines) * Math.PI * 2 + li * 0.4;
      brush.set("cpencil", "#c98612", 0.85);
      brush.line(...P([l.x + Math.cos(a) * l.r * 0.12, l.y + Math.sin(a) * l.r * 0.12]), ...P([l.x + Math.cos(a) * l.r * 0.66, l.y + Math.sin(a) * l.r * 0.66]));
    }
  });
  brush.render();

  // 5. Straw: muted where it is seen through the tea, clear green above the rim.
  wash(palette.straw, Math.round(m.washOpacity * 0.55), m.bleed * 0.3);
  const band = (a, b, w) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L * w / 2, ny = dx / L * w / 2; return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]; };
  poly(band(straw.inside, straw.rimCross, straw.width));
  wash(palette.straw, Math.min(255, m.washOpacity + 70), m.bleed * 0.25);
  poly(band(straw.rimCross, straw.tip, straw.width));
  brush.render();
  brush.noFill();
  brush.set("cpencil", palette.strawDeep, 0.7);
  brush.line(...P([straw.rimCross[0] + straw.width * 0.45, straw.rimCross[1]]), ...P([straw.tip[0] + straw.width * 0.45, straw.tip[1]]));

  // 6. Interrupted glass contours: some stretches reinforced, others left lost.
  const rand = brush.random;
  const brokenStroke = (pts) => {
    const k = m.contourSegments, step = Math.max(2, Math.floor(pts.length / k));
    for (let i = 0; i < pts.length - 1; i += step) {
      if (rand() > m.contourKeep) continue;
      const seg = pts.slice(i, Math.min(pts.length, i + step + 1));
      if (seg.length > 1) brush.spline(seg.map(P), 0.4);
    }
  };
  brush.set("cpencil", palette.contour, 1.0);
  brokenStroke(leftWall);
  brokenStroke(rightWall.slice().reverse());
  brokenStroke(ellipse(glass.rim, n, Math.PI, Math.PI * 2)); // back of the rim
  brush.set("cpencil", palette.contour, 1.15);
  brokenStroke(ellipse(glass.rim, n, 0, Math.PI)); // front of the rim, a little firmer
  brokenStroke(ellipse(glass.base, n, 0, Math.PI));
  brush.set("HB", palette.contour, 0.7);
  brush.spline([[glass.highlight.x + 0.07, glass.highlight.from + 0.05], [glass.highlight.x + 0.075, glass.highlight.from + 0.25]].map(P), 0.2);
  brush.render();

  return canvas;
}

// The watercolor is simulated on white paper, so its faint bleed edges are near-white rather than transparent.
// For transparent output, unmix the white paper from every pixel ("color to alpha") so the pigment sits
// cleanly on any background with no white fringe.
function exportCanvas(glCanvas, s) {
  const out = document.createElement("canvas");
  out.width = glCanvas.width; out.height = glCanvas.height;
  const ctx = out.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(glCanvas, 0, 0);
  if (s.background === "white") return out;
  const img = ctx.getImageData(0, 0, out.width, out.height), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const a0 = d[i + 3] / 255;
    // Composite onto white, then remove white.
    const r = d[i] * a0 + 255 * (1 - a0), g = d[i + 1] * a0 + 255 * (1 - a0), b = d[i + 2] * a0 + 255 * (1 - a0);
    const a = Math.max(255 - r, 255 - g, 255 - b) / 255;
    if (a < 0.012) { d[i + 3] = 0; continue; }
    d[i] = Math.round(255 - (255 - r) / a);
    d[i + 1] = Math.round(255 - (255 - g) / a);
    d[i + 2] = Math.round(255 - (255 - b) / a);
    d[i + 3] = Math.round(a * 255);
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

paint().then((glCanvas) => {
  const out = exportCanvas(glCanvas, settings);
  glCanvas.replaceWith(out); // show exactly what gets exported
  const status = document.getElementById("status");
  status.textContent = `done · detail ${settings.detail} / transparency ${settings.transparency} / softness ${settings.softness}`;
  // Export hook (used by the render script): the painting is complete at this point.
  window.__png = () => out.toDataURL("image/png");
  window.__done = true;
}).catch((err) => {
  document.getElementById("status").textContent = "error: " + err.message;
  window.__error = err.message;
});
