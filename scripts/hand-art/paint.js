// Runs inside a browser page: paints the hand-drawn terrain from the pixel terrain's layout.
// window.TERRAIN = data URL of terrain.png. Returns a webp data URL.
async function paint({ S = 7, quality = 0.82, seed = 7 } = {}) {
  const W0 = 237, H0 = 415, W = W0 * S, H = H0 * S;
  let st = seed >>> 0;
  const rnd = () => { st = (st + 0x6D2B79F5) >>> 0; let t = st; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const rr = (a, b) => a + (b - a) * rnd();
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

  // value noise
  const G = 64, grid = new Float32Array((G + 1) * (G + 1)).map(() => rnd());
  const vn = (x, y) => { // x,y in grid units
    x = ((x % G) + G) % G; y = ((y % G) + G) % G;
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const s = (t) => t * t * (3 - 2 * t), u = s(xf), v = s(yf);
    const a = grid[yi * (G + 1) + xi], b = grid[yi * (G + 1) + xi + 1], c = grid[(yi + 1) * (G + 1) + xi], d = grid[(yi + 1) * (G + 1) + xi + 1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (x, y) => vn(x, y) * .55 + vn(x * 2.1 + 9, y * 2.1 + 3) * .3 + vn(x * 4.3 + 1, y * 4.3 + 7) * .15;

  const canvas = (w = W, h = H) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const img = await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = window.TERRAIN; });
  const small = canvas(W0, H0), sctx = small.getContext("2d"); sctx.drawImage(img, 0, 0);
  const px = sctx.getImageData(0, 0, W0, H0).data;
  const cls = (pred) => { const c = canvas(W0, H0), x = c.getContext("2d"), d = x.createImageData(W0, H0);
    for (let i = 0; i < W0 * H0; i++) { const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2]; if (pred(r, g, b)) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = d.data[i * 4 + 3] = 255; } }
    x.putImageData(d, 0, 0); return c; };
  const sandSmall = cls((r, g, b) => r > 228 && g > 190 && g < 228 && b > 160 && b < 205);
  const waterSmall = cls((r, g, b) => b > 170 && b > r + 50 && g > 120);
  // Smooth field from a small mask: upscale, blur.
  const field = (m, blur) => { const c = canvas(), x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.filter = `blur(${blur}px)`; x.drawImage(m, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data, f = new Float32Array(W * H); for (let i = 0; i < W * H; i++) f[i] = d[i * 4 + 3] / 255; return f; };
  const sandF = field(sandSmall, S * 1.6), waterF = field(waterSmall, S * 1.3);
  // A wobbly mask canvas: alpha where field > threshold (+ noise), with a 1.5px soft edge.
  const maskCanvas = (f, th, wob, nscale) => { const c = canvas(), x = c.getContext("2d"), d = x.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) { const i = y * W + xx; const n = (fbm(xx / nscale, y / nscale) - .5) * wob;
      const v = (f[i] - th - n) * 9; const a = Math.max(0, Math.min(1, v + .5)); d.data[i * 4 + 3] = a * 255; }
    x.putImageData(d, 0, 0); return c; };

  const out = canvas(), ctx = out.getContext("2d");
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  const NAVY = "#2f3a56";

  // ---- Grass ----
  ctx.fillStyle = "#adc382"; ctx.fillRect(0, 0, W, H);
  // big soft patches of lighter and deeper green
  for (let i = 0; i < 70; i++) { const x = rr(0, W), y = rr(0, H), r = rr(30, 90) * S / 3; const light = rnd() < .55;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r); const col = light ? [214, 226, 150, .3] : [128, 166, 96, .16]; gr.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${col[3]})`); gr.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
  // colored-pencil strokes
  const pencil = (x2d, count, colors, len, width, alpha, angle, spread, region) => {
    for (let i = 0; i < count; i++) { const x = rr(0, W), y = rr(0, H); if (region && !region(x, y)) continue;
      const a = angle + rr(-spread, spread), l = rr(len[0], len[1]); x2d.strokeStyle = pick(colors); x2d.globalAlpha = rr(alpha[0], alpha[1]); x2d.lineWidth = rr(width[0], width[1]);
      x2d.beginPath(); x2d.moveTo(x, y); x2d.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); x2d.stroke(); }
    x2d.globalAlpha = 1; };
  pencil(ctx, 160000, ["#8fb06a", "#9dbb73", "#c3d494", "#7fa35e", "#b9cf8b", "#a7c27a"], [S * .4, S * 1.1], [S * .16, S * .3], [.14, .34], -1.0, .6);
  pencil(ctx, 40000, ["#d7e2a6", "#e3e9b4"], [S * .3, S * .9], [S * .12, S * .22], [.15, .35], -1.0, .7);

  const at = (f, x, y) => f[Math.min(H - 1, Math.max(0, Math.round(y))) * W + Math.min(W - 1, Math.max(0, Math.round(x)))];
  const open = (x, y, m = .05) => at(sandF, x, y) < m && at(waterF, x, y) < m;

  // ---- Sand path ----
  const sandOuter = maskCanvas(sandF, .40, .16, S * 6), sandInner = maskCanvas(sandF, .50, .16, S * 6);
  const edge = canvas(), ex = edge.getContext("2d"); ex.fillStyle = "#c98f6e"; ex.fillRect(0, 0, W, H);
  pencil(ex, 30000, ["#b97c5d", "#d6a283", "#a96f55"], [S * .6, S * 1.6], [S * .15, S * .3], [.3, .6], -1.0, .5);
  ex.globalCompositeOperation = "destination-in"; ex.drawImage(sandOuter, 0, 0); ctx.drawImage(edge, 0, 0);
  const sand = canvas(), sx = sand.getContext("2d"); sx.lineCap = "round"; sx.fillStyle = "#f4dcc5"; sx.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { const x = rr(0, W), y = rr(0, H), r = rr(20, 70) * S / 3; const gr = sx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(255,243,228,.45)"); gr.addColorStop(1, "rgba(255,243,228,0)"); sx.fillStyle = gr; sx.beginPath(); sx.arc(x, y, r, 0, 7); sx.fill(); }
  pencil(sx, 110000, ["#ecc9ad", "#e6bfa1", "#f9e8d6", "#efd0b6"], [S * .35, S * 1.1], [S * .14, S * .26], [.18, .42], -0.9, .7);
  // pebbles
  for (let i = 0; i < 900; i++) { const x = rr(0, W), y = rr(0, H); if (at(sandF, x, y) < .62) continue; const r = rr(.25, .6) * S;
    sx.fillStyle = pick(["#d9b495", "#cfa98a", "#e4c3a6"]); sx.strokeStyle = "rgba(150,105,80,.55)"; sx.lineWidth = S * .1;
    sx.beginPath(); sx.ellipse(x, y, r * 1.3, r, rr(0, 3), 0, 7); sx.fill(); sx.stroke(); }
  // inner shade along the edge
  sx.globalCompositeOperation = "destination-in"; sx.drawImage(sandInner, 0, 0); ctx.drawImage(sand, 0, 0);

  // ---- Water ----
  const waterOuter = maskCanvas(waterF, .38, .12, S * 5), waterInner = maskCanvas(waterF, .5, .12, S * 5);
  const wedge = canvas(), wex = wedge.getContext("2d"); wex.fillStyle = "#3f6f9a"; wex.fillRect(0, 0, W, H);
  wex.globalCompositeOperation = "destination-in"; wex.drawImage(waterOuter, 0, 0); ctx.drawImage(wedge, 0, 0);
  const water = canvas(), wx = water.getContext("2d"); wx.lineCap = "round"; const wg = wx.createLinearGradient(0, 0, W, H); wg.addColorStop(0, "#8cc6e4"); wg.addColorStop(1, "#6fb0d8");
  wx.fillStyle = wg; wx.fillRect(0, 0, W, H);
  pencil(wx, 30000, ["#7db9dc", "#a5d4ec", "#5f9fcb"], [S * .8, S * 2], [S * .12, S * .25], [.2, .45], -0.5, .3);
  for (let i = 0; i < 1400; i++) { const x = rr(0, W), y = rr(0, H); if (at(waterF, x, y) < .7) continue;
    wx.strokeStyle = "rgba(255,255,255,.85)"; wx.lineWidth = S * .28; const l = rr(1.2, 2.6) * S; wx.beginPath(); wx.moveTo(x, y); wx.quadraticCurveTo(x + l / 2, y - S * .5, x + l, y); wx.stroke(); i += 6; }
  wx.globalCompositeOperation = "destination-in"; wx.drawImage(waterInner, 0, 0); ctx.drawImage(water, 0, 0);
  // reeds by the water
  for (let i = 0; i < 2600; i++) { const x = rr(0, W), y = rr(0, H); const f = at(waterF, x, y); if (f < .12 || f > .32) continue;
    for (let k = 0; k < 3; k++) { const h = rr(1.8, 3.4) * S, dx = rr(-.5, .5) * S; ctx.strokeStyle = pick(["#5d8a45", "#4b7a3d", "#6f9a4e"]); ctx.lineWidth = S * .28;
      ctx.beginPath(); ctx.moveTo(x + k * S * .5, y); ctx.quadraticCurveTo(x + k * S * .5 + dx, y - h * .6, x + k * S * .5 + dx * 2, y - h); ctx.stroke(); } i += 30; }

  // ---- Grass tufts & flowers (on open grass) ----
  const trees = window.TREES, fences = window.FENCES;
  const nearTree = (x, y) => trees.some((t) => Math.hypot(x / S - t.x, (y / S - (t.y - t.h * .45)) * .8) < t.r * 1.05 + 2);
  for (let i = 0; i < 1300; i++) { const x = rr(0, W), y = rr(0, H); if (!open(x, y, .02) || nearTree(x, y)) continue;
    ctx.strokeStyle = pick(["#6f9852", "#7ea65c", "#5f8a48"]); ctx.lineWidth = S * .26;
    for (const a of [-.5, 0, .5]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + a * S, y - S * .9, x + a * S * 2, y - S * rr(1.4, 2)); ctx.stroke(); } }
  const flower = (x, y, r, petal, center) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rr(0, 6));
    ctx.fillStyle = petal; ctx.strokeStyle = "rgba(47,58,86,.75)"; ctx.lineWidth = S * .14;
    for (let k = 0; k < 5; k++) { ctx.save(); ctx.rotate(k * 1.2566); ctx.beginPath(); ctx.ellipse(0, -r * .9, r * .55, r * .8, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); }
    ctx.fillStyle = center; ctx.beginPath(); ctx.arc(0, 0, r * .45, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); };
  for (let i = 0; i < 210; i++) { const x = rr(0, W), y = rr(0, H); if (!open(x, y, .01) || nearTree(x, y)) continue;
    const kind = rnd(); const [petal, center] = kind < .45 ? ["#fffaf0", "#f2c14e"] : kind < .8 ? ["#e3506b", "#ffd36e"] : ["#f3a6c0", "#fff2b0"];
    const n = 2 + Math.floor(rnd() * 3); for (let k = 0; k < n; k++) { const fx = x + rr(-2.2, 2.2) * S, fy = y + rr(-1.6, 1.6) * S; if (open(fx, fy, .01)) {
      ctx.strokeStyle = "#5f8a48"; ctx.lineWidth = S * .2; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + rr(-.3, .3) * S, fy + S * 1.3); ctx.stroke();
      flower(fx, fy, S * rr(.75, 1), petal, center); } } }

  // ---- Fences ----
  const wobble = (pts, amt) => pts.map(([x, y]) => [x + rr(-amt, amt), y + rr(-amt, amt)]);
  const poly = (pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); };
  for (const f of fences) { const y = f.y * S, x0 = f.x0 * S, x1 = f.x1 * S;
    ctx.lineWidth = S * .38; ctx.strokeStyle = NAVY;
    for (const ry of [y - S * 3.2, y - S * 1.4]) { ctx.fillStyle = "#b07a52"; poly(wobble([[x0, ry - S * .55], [x1, ry - S * .55], [x1, ry + S * .55], [x0, ry + S * .55]], S * .2)); ctx.fill(); ctx.stroke(); }
    const n = Math.max(2, Math.round((f.x1 - f.x0) / 9)); for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n;
      ctx.fillStyle = "#9a6643"; poly(wobble([[x - S * .9, y - S * 4.6], [x + S * .9, y - S * 4.6], [x + S * .9, y + S * .3], [x - S * .9, y + S * .3]], S * .15)); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "rgba(255,230,200,.35)"; ctx.lineWidth = S * .2; ctx.beginPath(); ctx.moveTo(x - S * .4, y - S * 4); ctx.lineTo(x - S * .4, y - S * .4); ctx.stroke(); ctx.strokeStyle = NAVY; ctx.lineWidth = S * .38; } }

  // ---- Trees (drawn top to bottom so nearer trees overlap) ----
  const blob = (cx, cy, r, n = 28, amt = .07) => { const pts = []; const ph = rr(0, 6);
    for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; const rad = r * (1 + Math.sin(a * 3 + ph) * amt * .6 + rr(-amt, amt) * .5); pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]); } return pts; };
  const smoothPath = (pts) => { ctx.beginPath(); const n = pts.length; for (let k = 0; k <= n; k++) { const p = pts[k % n], q = pts[(k + 1) % n]; const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; if (!k) ctx.moveTo(mx, my); else ctx.quadraticCurveTo(p[0], p[1], mx, my); } ctx.closePath(); };
  const hatch = (clip, colors, count, w, alpha, bias) => { ctx.save(); clip(); ctx.clip(); const b = bias; pencil(ctx, 0);
    for (let i = 0; i < count; i++) { const x = rr(b.x0, b.x1), y = rr(b.y0, b.y1); if (b.keep && !b.keep(x, y)) continue; const a = -1 + rr(-.6, .6), l = rr(S * .35, S * 1.1);
      ctx.strokeStyle = pick(colors); ctx.globalAlpha = rr(alpha[0], alpha[1]); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.restore(); };
  for (const t of [...trees].sort((a, b) => a.y - b.y)) {
    const bx = t.x * S, by = t.y * S, r = t.r * S;
    // shadow
    ctx.fillStyle = "rgba(52,78,48,.28)"; ctx.beginPath(); ctx.ellipse(bx + r * .15, by, r * .95, r * .32, 0, 0, 7); ctx.fill();
    if (t.kind === "round") {
      const tw = r * .26, th = r * .75; ctx.fillStyle = "#8a5a3b"; ctx.strokeStyle = NAVY; ctx.lineWidth = S * .42;
      const trunk = wobble([[bx - tw, by - th], [bx + tw, by - th], [bx + tw * 1.25, by], [bx - tw * 1.25, by]], S * .2); poly(trunk); ctx.fill();
      hatch(() => poly(trunk), ["#6e4329", "#5e3922"], 260, S * .24, [.3, .55], { x0: bx - tw * 1.3, x1: bx + tw * 1.3, y0: by - th, y1: by, keep: (x) => x > bx - tw * .2 });
      hatch(() => poly(trunk), ["#b07a52"], 120, S * .24, [.3, .55], { x0: bx - tw * 1.3, x1: bx + tw * 1.3, y0: by - th, y1: by, keep: (x) => x < bx - tw * .3 });
      poly(trunk); ctx.stroke();
      const cy = by - th - r * .55; const lobes = [[0, 0, 1], [-.55, .15, .62], [.55, .12, .64], [-.3, -.45, .6], [.32, -.42, .6], [0, .35, .62]].map(([dx, dy, s]) => blob(bx + dx * r, cy + dy * r, r * s * .78));
      ctx.lineWidth = S * .5; ctx.strokeStyle = NAVY; for (const l of lobes) { smoothPath(l); ctx.stroke(); }
      const base = pick(["#6c9d47", "#78a84d", "#669a49"]); ctx.fillStyle = base; for (const l of lobes) { smoothPath(l); ctx.fill(); }
      const clip = () => { ctx.beginPath(); for (const l of lobes) { const n = l.length; for (let k = 0; k <= n; k++) { const p = l[k % n]; k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.closePath(); } };
      const box = { x0: bx - r * 1.2, x1: bx + r * 1.2, y0: cy - r * 1.2, y1: cy + r * 1.1 };
      hatch(clip, ["#4f8237", "#5a8d3e", "#46772f"], 2600, S * .26, [.3, .6], { ...box, keep: (x, y) => (x - bx) * .6 + (y - cy) > -r * .1 });
      hatch(clip, ["#a7cf6c", "#b9da7d", "#93c05f"], 1800, S * .26, [.35, .7], { ...box, keep: (x, y) => (x - bx) * .6 + (y - cy) < -r * .25 });
      // a few leaf curls
      ctx.strokeStyle = "rgba(47,58,86,.55)"; ctx.lineWidth = S * .22; for (let k = 0; k < 5; k++) { const a = rr(0, 6), d = rr(.2, .7) * r, x = bx + Math.cos(a) * d, y = cy + Math.sin(a) * d * .8; ctx.beginPath(); ctx.arc(x, y, S * .9, .3, 2.4); ctx.stroke(); }
    } else {
      const tw = r * .16, th = r * .35; ctx.fillStyle = "#7a4e34"; ctx.strokeStyle = NAVY; ctx.lineWidth = S * .42;
      poly(wobble([[bx - tw, by - th], [bx + tw, by - th], [bx + tw, by], [bx - tw, by]], S * .15)); ctx.fill(); ctx.stroke();
      const tiers = [[0, 1], [.36, .82], [.68, .62]]; const hgt = t.h * S;
      const shapes = tiers.map(([o, s]) => { const top = by - th - hgt * (o + .42), bot = by - th - hgt * o * .92; const half = r * s;
        const pts = [[bx, top]]; for (let k = 0; k <= 6; k++) { const f = k / 6; pts.push([bx + half * f + rr(-.3, .3) * S, top + (bot - top) * f + (k % 2 ? -S * .8 : 0)]); }
        for (let k = 6; k >= 0; k--) { const f = k / 6; pts.push([bx - half * f + rr(-.3, .3) * S, top + (bot - top) * f + (k % 2 ? -S * .8 : 0)]); } return pts; });
      for (const p of shapes) { ctx.fillStyle = pick(["#3f7a4e", "#3b7449", "#46815a"]); ctx.strokeStyle = NAVY; ctx.lineWidth = S * .45; poly(p); ctx.fill(); ctx.stroke();
        const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
        hatch(() => poly(p), ["#2f6040", "#2b5a3b"], 700, S * .22, [.25, .5], { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), keep: (x) => x > bx });
        hatch(() => poly(p), ["#7fb07a", "#8dbb82"], 500, S * .22, [.25, .5], { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), keep: (x) => x < bx - r * .1 }); }
    }
  }
  return out.toDataURL("image/webp", quality);
}
