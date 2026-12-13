// A cozy, original pixel-art map of our story: grass, a dirt trail, a river, trees, flowers and little farm
// plots, with each stop's hand-drawn sticker shrunk down to pixel size. Drawn once into a small offscreen
// canvas and scaled up with nearest-neighbour sampling, so every pixel stays crisp.
import { pointOnRoute, route } from "./game-levels";

export type MapPos = { x: number; y: number }; // map percent: x 0–100, y 0–100

const W = 480, H = 360; // world size in art pixels
const px = (p: MapPos) => ({ x: (p.x / 100) * W, y: (p.y / 100) * H });

const C = {
  grass: ["#7fb85a", "#76ae52", "#86c062", "#7ab456"],
  tuft: "#5f9445",
  tuftLight: "#9fd172",
  path: "#e0bd82",
  pathEdge: "#b98f58",
  pathDot: "#c9a06a",
  water: "#5aa6d8",
  waterLight: "#9bd6f2",
  waterDark: "#3d84b8",
  sand: "#e9d39a",
  leaf: ["#4f8b3d", "#5a9944", "#447d35"],
  leafLight: "#77b356",
  leafDark: "#33612a",
  pine: "#3f7a46",
  pineDark: "#2c5a33",
  trunk: "#7b5332",
  soil: "#8b5c39",
  soilDark: "#6c4429",
  crop: "#6fbf4a",
  fence: "#a8794b",
  fenceDark: "#7b5332",
  flowers: ["#fbf6ea", "#f6d24a", "#ec7d9a", "#a98be6", "#f3a24b"],
  shadow: "rgba(40, 60, 30, .25)",
};

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shrinks an image to `height` art pixels with hard alpha and a reduced palette, so it reads as pixel art. */
function pixelate(img: HTMLImageElement, height: number, levels = 6) {
  const h = Math.max(4, Math.round(height));
  const w = Math.max(4, Math.round((img.width / img.height) * h));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h);
  const d = data.data, step = 255 / (levels - 1);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 110) { d[i + 3] = 0; continue; }
    d[i + 3] = 255;
    for (let k = 0; k < 3; k++) d[i + k] = Math.round(Math.round(d[i + k] / step) * step);
  }
  g.putImageData(data, 0, 0);
  return c;
}

// Wrap a sprite in a 1-px dark outline so it reads clearly against grass and trail.
function outline(sprite: HTMLCanvasElement, color: string) {
  const w = sprite.width + 2, h = sprite.height + 2;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(sprite, dx, dy);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = "source-over";
  g.drawImage(sprite, 1, 1);
  return c;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export function createPixelMap(canvas: HTMLCanvasElement, setup: { stops: { key: string; x: number; y: number }[]; catImg: string }) {
  const world = document.createElement("canvas");
  world.width = W; world.height = H;
  const g = world.getContext("2d")!;
  const rand = seeded(20270423);
  const dot = (x: number, y: number, color: string, w = 1, h = 1) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const disc = (cx: number, cy: number, r: number, color: string) => {
    g.fillStyle = color;
    for (let y = -r; y <= r; y++) {
      const half = Math.floor(Math.sqrt(r * r - y * y));
      g.fillRect(Math.round(cx - half), Math.round(cy + y), half * 2 + 1, 1);
    }
  };

  // ---- Grass: tile-sized patches of slightly different greens, then tufts.
  for (let ty = 0; ty < H; ty += 8) for (let tx = 0; tx < W; tx += 8) {
    g.fillStyle = C.grass[Math.floor(rand() * C.grass.length)];
    g.fillRect(tx, ty, 8, 8);
  }
  for (let i = 0; i < 1400; i++) {
    const x = rand() * W, y = rand() * H;
    dot(x, y, C.tuft, 1, 2);
    if (rand() < .4) dot(x + 1, y + 1, C.tuftLight);
  }

  // ---- River along the top and a pond in the bottom-right corner.
  const water: { x: number; y: number; r: number }[] = [];
  for (let x = -10; x <= W + 10; x += 2) water.push({ x, y: H * .16 + Math.sin(x / 38) * 9 + Math.sin(x / 13) * 2, r: 10 });
  water.push({ x: W * .9, y: H * .9, r: 22 }, { x: W * .84, y: H * .94, r: 16 });
  const inWater = (x: number, y: number, pad = 0) => water.some((w) => Math.hypot(w.x - x, w.y - y) < w.r + pad);
  water.forEach((w) => disc(w.x, w.y, w.r + 2, C.sand));
  water.forEach((w) => disc(w.x, w.y, w.r, C.water));
  for (let i = 0; i < 260; i++) {
    const x = rand() * W, y = rand() * H;
    if (inWater(x, y, -3)) dot(x, y, rand() < .5 ? C.waterLight : C.waterDark, 3, 1);
  }

  // ---- The trail between the stops.
  const trail: { x: number; y: number }[] = [];
  route.forEach((_, seg) => { for (let i = 0; i <= 160; i++) trail.push(px(pointOnRoute(seg, i / 160))); });
  trail.forEach((p) => disc(p.x, p.y, 5, C.pathEdge));
  trail.forEach((p) => disc(p.x, p.y, 4, C.path));
  trail.forEach((p, i) => { if (i % 9 === 0) dot(p.x + (rand() - .5) * 5, p.y + (rand() - .5) * 5, C.pathDot); });
  const nearTrail = (x: number, y: number, d: number) => trail.some((p) => Math.abs(p.x - x) < d && Math.abs(p.y - y) < d && Math.hypot(p.x - x, p.y - y) < d);

  const stopsPx = setup.stops.map(px);
  const nearStop = (x: number, y: number, d: number) => stopsPx.some((s) => Math.hypot(s.x - x, (s.y - 18) - y) < d);
  const free = (x: number, y: number, d: number) => !nearTrail(x, y, d) && !nearStop(x, y, d + 18) && !inWater(x, y, 4) && x > 4 && x < W - 4 && y > 4 && y < H - 4;

  // ---- Little farm plots with a fence, Stardew-ish but our own.
  const plots: { x: number; y: number; w: number; h: number }[] = [];
  for (let tries = 0; tries < 400 && plots.length < 3; tries++) {
    const w = 26 + Math.floor(rand() * 10), h = 18 + Math.floor(rand() * 6);
    const x = 10 + rand() * (W - w - 20), y = 70 + rand() * (H - h - 80);
    let ok = true;
    for (let yy = y - 4; yy <= y + h + 4 && ok; yy += 4) for (let xx = x - 4; xx <= x + w + 4 && ok; xx += 4) if (!free(xx, yy, 8)) ok = false;
    if (ok && !plots.some((p) => Math.abs(p.x - x) < 50 && Math.abs(p.y - y) < 40)) plots.push({ x, y, w, h });
  }
  plots.forEach(({ x, y, w, h }) => {
    g.fillStyle = C.soil; g.fillRect(Math.round(x), Math.round(y), w, h);
    for (let r = 2; r < h; r += 4) { dot(x, y + r, C.soilDark, w, 1); for (let c = 3; c < w - 2; c += 5) { dot(x + c, y + r - 2, C.crop, 1, 2); dot(x + c - 1, y + r - 1, C.crop); dot(x + c + 1, y + r - 1, C.crop); } }
    for (let c = -2; c <= w + 1; c += 4) { dot(x + c, y - 4, C.fence, 1, 4); dot(x + c, y + h + 1, C.fence, 1, 4); }
    dot(x - 2, y - 3, C.fenceDark, w + 4, 1); dot(x - 2, y + h + 2, C.fenceDark, w + 4, 1);
  });
  const inPlot = (x: number, y: number) => plots.some((p) => x > p.x - 8 && x < p.x + p.w + 8 && y > p.y - 10 && y < p.y + p.h + 8);

  // ---- Flowers.
  for (let i = 0; i < 220; i++) {
    const x = rand() * W, y = rand() * H;
    if (!free(x, y, 6) || inPlot(x, y)) continue;
    const color = C.flowers[Math.floor(rand() * C.flowers.length)];
    dot(x, y, color); dot(x + 1, y + 1, color); dot(x - 1, y + 1, color); dot(x, y + 2, "#f6e27a");
  }

  // ---- Trees, drawn back to front.
  const trees: { x: number; y: number; pine: boolean; r: number }[] = [];
  for (let tries = 0; tries < 2600 && trees.length < 150; tries++) {
    const x = rand() * W, y = rand() * H;
    if (!free(x, y, 11) || inPlot(x, y) || trees.some((t) => Math.hypot(t.x - x, t.y - y) < 10)) continue;
    trees.push({ x, y, pine: rand() < .35, r: 5 + Math.floor(rand() * 3) });
  }
  trees.sort((a, b) => a.y - b.y).forEach(({ x, y, pine, r }) => {
    g.fillStyle = C.shadow; g.fillRect(Math.round(x - r + 1), Math.round(y + 1), r * 2, 2);
    dot(x - 1, y - 3, C.trunk, 3, 4);
    if (pine) {
      for (let k = 0; k < 4; k++) {
        const ww = (4 - k) * 2 + 1, yy = y - 4 - k * 3;
        dot(x - ww, yy, C.pineDark, ww * 2 + 1, 2);
        dot(x - ww + 1, yy - 1, C.pine, ww * 2 - 1, 2);
      }
    } else {
      disc(x, y - r - 2, r, C.leafDark);
      disc(x - .5, y - r - 3, r - 1, C.leaf[Math.floor(rand() * 3)]);
      dot(x - r / 2, y - r * 1.5 - 2, C.leafLight, 2, 2);
    }
  });

  // ---- Stops: their hand-drawn stickers, pixelated, standing on a little sandy pad.
  let ready = false;
  const draws: Promise<void>[] = setup.stops.map((s, i) =>
    loadImage(`/waypoint-${s.key}.webp`).then((img) => {
      const p = stopsPx[i];
      // The sticker stands just behind the pad, so the cat arriving on the pad is in front of it.
      disc(p.x, p.y - 4, 10, C.pathEdge); disc(p.x, p.y - 4, 9, C.path);
      const sprite = pixelate(img, 44);
      const top = Math.round(p.y - sprite.height - 12);
      g.fillStyle = C.shadow; g.fillRect(Math.round(p.x - sprite.width / 2 + 4), top + sprite.height - 2, sprite.width - 8, 3);
      g.drawImage(sprite, Math.round(p.x - sprite.width / 2), top);
    }).catch(() => { /* a missing sticker just leaves the pad */ }));

  let cat: HTMLCanvasElement | null = null;
  draws.push(loadImage(setup.catImg).then((img) => { cat = outline(pixelate(img, 20, 9), "#2a1f1a"); }).catch(() => {}));
  const loaded = Promise.all(draws).then(() => { ready = true; });

  // ---- Screen rendering.
  const ctx = canvas.getContext("2d")!;
  let scale = 3, camX = W / 2, camY = H / 2, snapped = false, time = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const cssW = canvas.clientWidth || 1, cssH = canvas.clientHeight || 1;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    // An integer number of screen pixels per art pixel keeps the pixel art crisp.
    const perArt = cssW < 700 ? 2.6 : 3.6;
    scale = Math.max(2, Math.round(perArt * dpr));
    // Never zoom out past the edges of the map.
    scale = Math.max(scale, Math.ceil(Math.max(canvas.width / W, canvas.height / H)));
  }
  resize();

  function frame(f: { dt: number; cat: MapPos; face: number; walking: boolean }) {
    time += f.dt;
    const c = px(f.cat);
    const viewW = canvas.width / scale, viewH = canvas.height / scale;
    const tx = Math.min(W - viewW / 2, Math.max(viewW / 2, c.x));
    const ty = Math.min(H - viewH / 2, Math.max(viewH / 2, c.y - 10));
    if (!snapped) { camX = tx; camY = ty; snapped = true; }
    const k = 1 - Math.exp(-f.dt * 4);
    camX += (tx - camX) * k; camY += (ty - camY) * k;
    const ox = Math.round(camX - viewW / 2), oy = Math.round(camY - viewH / 2);

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = C.grass[0];
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(world, -ox * scale, -oy * scale, W * scale, H * scale);

    // Gentle water shimmer.
    ctx.fillStyle = "rgba(255,255,255,.55)";
    for (let i = 0; i < 14; i++) {
      const wx = ((i * 37 + time * 12) % (W + 20)) - 10, wy = H * .16 + Math.sin(wx / 38) * 9 + ((i % 3) - 1) * 4;
      ctx.fillRect(Math.round((wx - ox) * scale), Math.round((wy - oy) * scale), 3 * scale, scale);
    }

    if (cat) {
      const bob = f.walking ? (Math.floor(time * 8) % 2) : 0;
      const sx = Math.round(c.x - cat.width / 2), sy = Math.round(c.y - cat.height + 1 - bob);
      ctx.fillStyle = C.shadow;
      ctx.fillRect((sx + 2 - ox) * scale, (Math.round(c.y) + 1 - oy) * scale, (cat.width - 4) * scale, 2 * scale);
      ctx.save();
      if (f.face < 0) {
        ctx.translate((sx - ox + cat.width) * scale, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(cat, 0, (sy - oy) * scale, cat.width * scale, cat.height * scale);
      } else {
        ctx.drawImage(cat, (sx - ox) * scale, (sy - oy) * scale, cat.width * scale, cat.height * scale);
      }
      ctx.restore();
    }
    return { ox, oy };
  }

  /** Map position → CSS pixel position on the canvas (for HTML labels and sparkles). */
  function project(p: MapPos, lift = 0) {
    const dpr = canvas.width / (canvas.clientWidth || 1);
    const viewW = canvas.width / scale, viewH = canvas.height / scale;
    const ox = Math.round(camX - viewW / 2), oy = Math.round(camY - viewH / 2);
    const q = px(p);
    return { x: ((q.x - ox) * scale) / dpr, y: ((q.y - lift - oy) * scale) / dpr };
  }

  return { frame, project, resize, loaded, isReady: () => ready };
}

export type PixelMap = ReturnType<typeof createPixelMap>;
