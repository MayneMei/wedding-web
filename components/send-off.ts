// The finale after the RSVP is sent: the RSVP card, folded into a paper plane, swoops down to the cat;
// the cat hops aboard and they take off out of the map. The invitation drops into view, the plane
// carries the cat across it, and the cat leaps into the picture, landing as its painted self.
// Then the camera dives into the painted cat, and the page behind turns into the "see you" page.
//
// Everything here is drawn on one fixed layer over the page; the map underneath is only read
// (where the cat is, which frame it shows), never driven.

type Cat = "toothless" | "coalball";
type Pt = { x: number; y: number };
type Pose = Pt & { r?: number; s?: number; o?: number; m?: number }; // m: -1 mirrors (a plane flying left)

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const INK = "#2c3a57";

// Where each painted cat (and the little marks drawn beside it) sits on the invitation, as
// fractions of the card: [left, top, width, height]. Cut by scripts/landmark-layers.py.
const PIECES: Record<string, [number, number, number, number]> = {
  coalball: [.0627, .7458, .2951, .2374],
  toothless: [.6245, .7331, .2716, .2388],
  "marks-coalball": [.0961, .7275, .0578, .0674],
  "marks-toothless": [.6049, .7542, .0706, .1081],
};
const CARD_RATIO = 1020 / 712;
const TILT = -2; // degrees the card rests at

// A paper plane, seen from the side, nose to the right. Seat is where the cat stands (viewBox units).
const SEAT = { x: 88, y: 50 };
const PLANE_BACK = `<svg viewBox="0 0 200 90" aria-hidden="true"><path d="M197 46 L20 12 L60 44 Z" fill="#efe2c9" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/></svg>`;
const PLANE_FRONT = `<svg viewBox="0 0 200 90" aria-hidden="true">
  <path d="M197 46 L46 57 L84 79 Z" fill="#e6d3b2" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
  <path d="M197 46 L6 40 L42 58 Z" fill="#fffaf0" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
  <path d="M188 46.6 L34 50.5" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" opacity=".38" fill="none"/>
  <path transform="translate(116 44.5) scale(.95)" d="M5 9 C2 6.6 0 5 0 2.6 C0 .2 3 -.9 5 1.6 C7 -.9 10 .2 10 2.6 C10 5 8 6.6 5 9 Z" fill="#cd235a" stroke="${INK}" stroke-width="1.2"/>
</svg>`;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

function bezier(p: Pt[], t: number): Pt {
  const u = 1 - t;
  return {
    x: u * u * u * p[0].x + 3 * u * u * t * p[1].x + 3 * u * t * t * p[2].x + t * t * t * p[3].x,
    y: u * u * u * p[0].y + 3 * u * u * t * p[1].y + 3 * u * t * t * p[2].y + t * t * t * p[3].y,
  };
}
// Heading along the curve, in degrees, kept to a plane's sensible range.
function heading(p: Pt[], t: number, dir = 1, lo = -38, hi = 26) {
  const a = bezier(p, clamp(t - .01, 0, 1)), b = bezier(p, clamp(t + .01, 0, 1));
  return clamp(Math.atan2((b.y - a.y) * dir, (b.x - a.x) * dir) * 180 / Math.PI, lo, hi);
}

const css = (p: Pose) => `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) rotate(${(p.r ?? 0).toFixed(2)}deg) scale(${(p.s ?? 1).toFixed(4)})${p.m === -1 ? " scaleX(-1)" : ""}`;

// Moves an element along f(t) (t already eased), sampled finely enough to look continuous.
function track(el: HTMLElement, f: (t: number) => Pose, duration: number, ease: (t: number) => number, delay = 0, n = 40) {
  const frames: Keyframe[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, p = f(ease(u));
    frames.push({ offset: u, transform: css(p), opacity: p.o ?? 1 });
  }
  return el.animate(frames, { duration, delay, easing: "linear", fill: "both" });
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: HTMLElement) {
  const e = document.createElement(tag);
  e.className = cls;
  parent.appendChild(e);
  return e;
}

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
const done = (a: Animation) => a.finished.then(() => undefined, () => undefined);

// The cat as the map shows it right now: its picture, where its feet are, its size and which way it faces.
function mapCat() {
  const cat = document.querySelector<HTMLElement>(".pixel-cat");
  if (!cat) return null;
  const shown = [...cat.querySelectorAll<HTMLImageElement>(".pixel-cat-body img")]
    .filter((img) => { const s = getComputedStyle(img); return s.visibility === "visible" && Number(s.opacity) > .5; });
  const img = shown.find((i) => i.classList.contains("art")) ?? shown[0];
  if (!img) return null;
  const r = img.getBoundingClientRect();
  if (!r.width) return null;
  const face = Number(getComputedStyle(cat).getPropertyValue("--face")) || 1;
  return { src: img.currentSrc || img.src, size: r.width, feet: { x: r.left + r.width / 2, y: r.bottom - r.width * .01 }, face };
}

function preload(srcs: string[]) {
  return Promise.all(srcs.map((src) => new Promise<void>((res) => {
    const i = new Image(); i.onload = i.onerror = () => res(); i.src = src;
    if (i.complete) res();
  })));
}

/** Fetches the finale's pictures ahead of time (while the guest reads the last card). */
export function warmSendOff(cat: Cat) {
  void preload(["/pixel-walk/invite-card.webp", ...Object.keys(PIECES).map((k) => `/pixel-walk/invite-${k}.webp`),
    `/pixel-walk/${cat}-art-walk-1.webp`, `/pixel-walk/${cat}-art-reaction-5.webp`]);
}

/** Plays the finale and resolves once the screen is a blank page of the invitation's paper.
 *  Call the returned function after the next page has rendered underneath, to lift the layer away. */
export async function sendOff({ cat, caption, zh }: { cat: Cat; caption: string; zh: boolean }): Promise<() => void> {
  const from = mapCat();
  if (reduced() || !from) return () => {};
  const art = (f: string) => `/pixel-walk/${cat}-art-${f}.webp`;
  await Promise.race([preload(["/pixel-walk/invite-card.webp", ...Object.keys(PIECES).map((k) => `/pixel-walk/invite-${k}.webp`),
    art("walk-1"), art("reaction-5")]), wait(1500)]);

  const walk = document.querySelector<HTMLElement>(".pixel-walk");
  const root = el("div", "sendoff", document.body);
  root.setAttribute("aria-hidden", "true");
  const lift = () => {
    walk?.removeAttribute("data-sendoff");
    root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: "ease-out", fill: "forwards" })
      .finished.finally(() => root.remove());
  };
  try { await play(root, walk, from, cat, caption, zh); }
  catch { root.remove(); walk?.removeAttribute("data-sendoff"); return () => {}; }
  return lift;
}

async function play(root: HTMLElement, walk: HTMLElement | null, from: NonNullable<ReturnType<typeof mapCat>>, cat: Cat, caption: string, zh: boolean) {
  const art = (f: string) => `/pixel-walk/${cat}-art-${f}.webp`;
  const other: Cat = cat === "toothless" ? "coalball" : "toothless";
  const vw = window.innerWidth, vh = window.innerHeight;
  const sky = el("div", "so-sky", root);

  // The card, laid out where it will rest.
  const cw = Math.min(vw * .9, 640, vh * .6 * CARD_RATIO), ch = cw / CARD_RATIO;
  const c = { x: vw / 2, y: Math.min(vh * .46, vh / 2 - 20) };
  const card = el("div", "so-card", root);
  Object.assign(card.style, { left: c.x - cw / 2 + "px", top: c.y - ch / 2 + "px", width: cw + "px", height: ch + "px" });
  const base = el("img", "so-card-base", card); base.src = "/pixel-walk/invite-card.webp"; base.alt = "";
  const pieces: Record<string, HTMLImageElement> = {};
  for (const [name, [l, t, w, h]] of Object.entries(PIECES)) {
    const p = el("img", "so-piece", card);
    p.src = `/pixel-walk/invite-${name}.webp`; p.alt = ""; p.dataset.piece = name;
    Object.assign(p.style, { left: l * 100 + "%", top: t * 100 + "%", width: w * 100 + "%", height: h * 100 + "%" });
    pieces[name] = p;
  }
  const words = el("p", "so-caption", root);
  words.textContent = caption;
  if (zh) words.dataset.zh = "";
  Object.assign(words.style, { top: c.y + ch / 2 + Math.min(34, vh * .04) + "px" });
  card.style.opacity = "0";
  // A point on the resting card (fractions of it) on screen.
  const rad = TILT * Math.PI / 180;
  const onCard = (fx: number, fy: number): Pt => {
    const dx = (fx - .5) * cw, dy = (fy - .5) * ch;
    return { x: c.x + dx * Math.cos(rad) - dy * Math.sin(rad), y: c.y + dx * Math.sin(rad) + dy * Math.cos(rad) };
  };

  // The plane and its rider. The craft's origin is the seat; the cat sits between the far and near wings.
  const C0 = from.size, PW = C0 * 2.1, unit = PW / 200;
  const craft = el("div", "so-craft", root);
  const back = el("div", "so-wing", craft); back.innerHTML = PLANE_BACK;
  const slot = el("div", "so-slot", craft);
  const front = el("div", "so-wing", craft); front.innerHTML = PLANE_FRONT;
  for (const w of [back, front]) Object.assign(w.style, { left: -SEAT.x * unit + "px", top: -SEAT.y * unit + "px", width: PW + "px", height: 90 * unit + "px" });

  const rider = el("div", "so-cat", root);
  const look = el("img", "", rider); look.alt = ""; look.src = from.src;
  Object.assign(look.style, { width: C0 + "px", height: C0 + "px", left: -C0 / 2 + "px", top: -C0 * .99 + "px" });
  look.style.transform = `scaleX(${from.face})`;
  rider.style.transform = css(from.feet);
  walk?.setAttribute("data-sendoff", "");

  const trail = (path: (t: number) => Pose, duration: number, delay: number, count: number) => {
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1), p = path(t), s = p.s ?? 1, r = (p.r ?? 0) * Math.PI / 180;
      // From the plane's tail.
      const tx = -78 * unit * s * (p.m ?? 1), ty = -6 * unit * s;
      const dot = el("i", "so-spark", root);
      const at = { x: p.x + tx * Math.cos(r) - ty * Math.sin(r), y: p.y + tx * Math.sin(r) + ty * Math.cos(r) };
      dot.style.transform = css(at);
      dot.animate([{ opacity: 0, scale: .4 }, { opacity: 1, scale: 1, offset: .15 }, { opacity: 0, scale: .2 }],
        { duration: 700, delay: delay + duration * t, fill: "both", easing: "ease-out" });
    }
  };

  // 1. The plane swoops down and hovers just above and behind the cat.
  const hover = { x: from.feet.x - C0 * .15, y: from.feet.y - C0 * .55 };
  const inPath = [{ x: hover.x - vw * .65, y: hover.y - vh * .12 }, { x: hover.x - vw * .3, y: hover.y + vh * .1 },
    { x: hover.x - vw * .1, y: hover.y + C0 * .2 }, hover];
  const swoop = (t: number): Pose => ({ ...bezier(inPath, t), r: heading(inPath, t) * (1 - t * t) });
  craft.style.opacity = "1";
  const a1 = track(craft, swoop, 1000, easeOut);
  trail(swoop, 1000 * .6, 0, 5);
  await wait(760);

  // 2. The cat hops aboard, turning to face the way the plane flies.
  look.src = art("walk-1");
  look.style.transform = "scaleX(1)";
  const hop = (t: number): Pose => ({
    x: lerp(from.feet.x, hover.x, t), y: lerp(from.feet.y, hover.y, t) - C0 * .7 * 4 * t * (1 - t),
  });
  await Promise.all([done(track(rider, hop, 440, easeInOut)), done(a1)]);
  slot.appendChild(rider);
  rider.getAnimations().forEach((a) => a.cancel());
  rider.style.transform = "none";
  look.animate([{ scale: "1.06 .9" }, { scale: "1 1" }], { duration: 260, easing: "ease-out" });
  // A short bob before take-off.
  await done(craft.animate([{ transform: css(hover) }, { transform: css({ ...hover, y: hover.y + C0 * .08 }) }, { transform: css(hover) }],
    { duration: 380, easing: "ease-in-out", fill: "both" }));

  // 3. Take-off: up and out of the top of the map, growing as it comes past the camera.
  const sEnd = Math.max(2.2, vw * .5 / PW);
  const upPath = [hover, { x: hover.x + vw * .18, y: hover.y + C0 * .3 }, { x: hover.x + vw * .32, y: hover.y - vh * .25 },
    { x: Math.min(hover.x + vw * .4, vw * .85), y: -vh * .3 }];
  const climb = (t: number): Pose => ({ ...bezier(upPath, t), r: heading(upPath, t), s: lerp(1, sEnd, t * t) });
  const a3 = track(craft, climb, 1150, (t) => t * t * (3 - 2 * t) * .35 + t * t * .65);
  trail(climb, 1150, 0, 9);
  sky.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 620, delay: 560, easing: "ease-in", fill: "both" });
  await wait(900);

  // 4. The invitation drops into view, as if falling onto the table.
  card.style.opacity = "";
  const restCard = `rotate(${TILT}deg)`;
  const a4 = card.animate([
    { transform: `translateY(${-vh * .42}px) rotateX(58deg) rotate(-9deg) scale(.92)`, opacity: 0 },
    { opacity: 1, offset: .3 },
    { transform: `translateY(${ch * .03}px) rotateX(-6deg) rotate(${TILT - .6}deg) scale(1.01)`, offset: .78 },
    { transform: restCard, opacity: 1 },
  ], { duration: 820, easing: "cubic-bezier(.2,.75,.3,1)", fill: "both" });
  await done(a3);
  await wait(420);

  // 5. The plane comes back in, smaller, carrying the cat across the card: from the left to the cat on
  //    the right of the picture, from the right to the one on the left, so there's room to fly in.
  const [pl, pt, pw2, ph] = PIECES[cat];
  const land = onCard(pl + pw2 * .47, pt + ph * .985);
  const dir = land.x > c.x ? 1 : -1;
  const side = (x: number) => dir > 0 ? x : vw - x; // a distance from the edge the plane comes in at
  const C2 = pw2 * cw * .82, s2 = C2 / C0;
  const leapFrom = { x: land.x - dir * C2 * .95, y: land.y - C2 * 1.45 };
  // Low across the card, under the couple's faces.
  const flyPath = [{ x: side(-PW * s2 * 1.3), y: c.y + ch * .3 }, { x: side(vw * .14), y: leapFrom.y + ch * .1 },
    { x: leapFrom.x - dir * vw * .26, y: leapFrom.y + C2 * .05 }, leapFrom];
  const glide = (t: number): Pose => ({ ...bezier(flyPath, t), r: heading(flyPath, t, dir) * (1 - t), s: lerp(s2 * 1.5, s2, easeOut(t)), m: dir });
  const a5 = track(craft, glide, 1050, (t) => 1 - (1 - t) ** 2.2);
  trail(glide, 1050, 0, 7);
  await Promise.all([done(a5), done(a4)]);

  // 6. The cat leaps off into the picture; the plane flies on. As the cat touches down it becomes the
  //    painted cat, which takes the landing; the marks drawn beside both cats pop up.
  root.appendChild(rider);
  look.src = art("reaction-5");
  look.style.transform = `scaleX(${dir})`;
  const leap = (t: number): Pose => ({
    x: lerp(leapFrom.x, land.x, t), y: lerp(leapFrom.y, land.y, t) - C2 * .85 * 4 * t * (1 - t),
    s: s2 * lerp(1, .94, t), r: dir * lerp(-8, 4, t), o: t < .84 ? 1 : 1 - (t - .84) / .16,
  });
  const a6 = track(rider, leap, 620, (t) => t);
  // It flattens into the painted cat's lying pose as it lands.
  look.animate([{ scale: "1 1" }, { scale: "1 1", offset: .8 }, { scale: "1.12 .72" }], { duration: 620, fill: "both" });
  const outPath = [leapFrom, { x: leapFrom.x + dir * vw * .25, y: leapFrom.y + C2 * .15 }, { x: leapFrom.x + dir * vw * .5, y: leapFrom.y - vh * .22 },
    { x: side(vw + PW * s2 * 1.4), y: -vh * .12 }];
  const away = (t: number): Pose => ({ ...bezier(outPath, t), r: heading(outPath, t, dir), s: lerp(s2, s2 * 1.25, t), m: dir });
  track(craft, away, 1100, (t) => t * t);
  trail(away, 1100, 0, 6);
  await wait(560);
  const boing = [
    { transform: "scale(1, 1)" }, { transform: "scale(1.09, .84)", offset: .18 }, { transform: "scale(.95, 1.12)", offset: .45 },
    { transform: "scale(1.02, .97)", offset: .72 }, { transform: "scale(1, 1)" },
  ];
  pieces[cat].animate(boing, { duration: 760, easing: "ease-out" });
  const pop = [{ opacity: 0, transform: "scale(.2)" }, { opacity: 1, transform: "scale(1.28)", offset: .55 }, { opacity: 1, transform: "scale(1)" }];
  pieces["marks-" + cat].animate(pop, { duration: 420, delay: 60, easing: "ease-out", fill: "both" });
  // The other cat notices: a smaller start, and its own marks.
  pieces[other].animate([{ transform: "scale(1, 1)" }, { transform: "scale(1.03, .95)", offset: .3 }, { transform: "scale(.99, 1.05)", offset: .6 }, { transform: "scale(1, 1)" }],
    { duration: 640, delay: 300, easing: "ease-out" });
  pieces["marks-" + other].animate(pop, { duration: 420, delay: 360, easing: "ease-out", fill: "both" });
  // Crayon dust where it lands.
  const dustColors = ["#f2b632", "#f2b632", INK, "#cd235a", "#f2b632", INK, "#e9a23b"];
  dustColors.forEach((color, i) => {
    const d = el("i", "so-dust", root);
    const ang = Math.PI * (1.08 + i / (dustColors.length - 1) * .84), dist = C2 * (.35 + (i % 3) * .12);
    d.style.background = color;
    d.style.transform = css(land);
    d.animate([{ transform: css(land), opacity: 1 }, { transform: css({ x: land.x + Math.cos(ang) * dist, y: land.y + Math.sin(ang) * dist * .7, s: .4 }), opacity: 0 }],
      { duration: 520, easing: "cubic-bezier(.2,.7,.3,1)", fill: "both" });
  });
  words.animate([{ opacity: 0, transform: "translate(-50%, 8px)" }, { opacity: 1, transform: "translate(-50%, 0)" }],
    { duration: 500, delay: 250, easing: "ease-out", fill: "both" });
  await done(a6);
  rider.remove();
  await wait(900);

  // 7. The camera dives into the painted cat, and the page turns to paper.
  // The painted cat comes to the middle of the screen as it fills it.
  const focus = onCard(pl + pw2 * .45, pt + ph * .5);
  const k = 3.6, to = { x: vw / 2 - c.x - k * (focus.x - c.x), y: vh * .5 - c.y - k * (focus.y - c.y) };
  const dive = card.animate([
    { transform: restCard },
    { transform: `translate(${to.x}px, ${to.y}px) scale(${k}) ${restCard}` },
  ], { duration: 950, easing: "cubic-bezier(.55,0,.8,.45)", fill: "both" });
  words.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" });
  const veil = el("div", "so-veil", root);
  veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 560, easing: "ease-in", fill: "both" });
  await done(dive);
  await wait(40);
}
