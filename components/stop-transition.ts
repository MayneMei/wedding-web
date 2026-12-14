// One continuous shot between the map and a stop's card:
// a copy of the landmark peels up off the map (the cat stays with the real one),
// floats into the card's corner, and the card unfolds around it like a folded note.
// Closing plays the same shot backwards and the copy settles back onto the landmark.

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const mapSticker = () => document.querySelector<HTMLImageElement>('.pixel-landmark[data-state="current"] .lm-base');
// The copy is the whole sticker, as the card shows it (on the map, some of its parts may be off doing things).
const stickerSrc = (img: HTMLImageElement) => img.dataset.card || img.currentSrc || img.src;
const cardSticker = (card: HTMLElement) => card.querySelector<HTMLImageElement>(".journey-dialog-sticker");
const settle = (a: Animation) => a.finished.then(() => true, () => false);

type Shot = { timer?: number; anims: Animation[]; flyer?: HTMLImageElement };
const shots = new WeakMap<HTMLElement, Shot>();

// The visible picture inside an object-fit: contain image.
function pictureRect(img: HTMLImageElement) {
  const r = img.getBoundingClientRect();
  if (!img.naturalWidth || !img.naturalHeight) return r;
  const ratio = img.naturalWidth / img.naturalHeight;
  const w = Math.min(r.width, r.height * ratio), h = w / ratio;
  return new DOMRect(r.left + (r.width - w) / 2, r.top + (r.height - h) / 2, w, h);
}

function makeFlyer(src: string, box: DOMRect) {
  const img = document.createElement("img");
  img.src = src;
  img.alt = "";
  img.className = "sticker-flyer";
  img.setAttribute("aria-hidden", "true");
  Object.assign(img.style, { left: box.left + "px", top: box.top + "px", width: box.width + "px", height: box.height + "px" });
  document.body.appendChild(img);
  return img;
}

// A transform that lays the flyer (sitting on `box`) over `target`, lifted by `lift` px.
function over(box: DOMRect, target: DOMRect, lift = 0, grow = 1, turn = 0) {
  const sx = target.width / box.width * grow, sy = target.height / box.height * grow;
  const x = target.left + target.width / 2 - (box.left + box.width * sx / 2);
  const y = target.top + target.height / 2 - (box.top + box.height * sy / 2) - lift;
  return `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)}) rotate(${turn}deg)`;
}
function between(a: DOMRect, b: DOMRect, t: number) {
  return new DOMRect(a.left + (b.left - a.left) * t, a.top + (b.top - a.top) * t, a.width + (b.width - a.width) * t, a.height + (b.height - a.height) * t);
}
const SHADOW_DOWN = "drop-shadow(0 2px 1px rgba(89,71,46,.33))";
const SHADOW_UP = "drop-shadow(0 26px 16px rgba(43,54,37,.28))";

// The card's paper, folded down to a small tag behind the sticker, then opened out.
function folds(card: HTMLElement, sticker: DOMRect) {
  const r = card.getBoundingClientRect(), pad = 8;
  const top = Math.max(0, sticker.top - r.top - pad), bottom = Math.max(0, r.bottom - sticker.bottom - pad);
  const left = Math.max(0, sticker.left - r.left - pad), right = Math.max(0, r.right - sticker.right - pad);
  return {
    tag: `inset(${top}px ${right}px ${bottom}px ${left}px round 14px)`,
    band: `inset(${top}px 0px ${bottom}px 0px round 16px)`,
    page: "inset(0px 0px 0px 0px round 16px)",
    // Past the edges, so the card's shadow is never cut.
    open: "inset(-90px -90px -90px -90px round 106px)",
  };
}

function words(card: HTMLElement, sticker: HTMLElement | null) {
  return Array.from(card.querySelector("form")?.children ?? []).filter((el) => el !== sticker) as HTMLElement[];
}

function stop(card: HTMLElement) {
  const shot = shots.get(card);
  if (!shot) return;
  shots.delete(card);
  clearTimeout(shot.timer);
  shot.anims.forEach((a) => a.cancel());
  shot.flyer?.remove();
  card.style.opacity = "";
}

export function openCard(card: HTMLElement, delay = 240) {
  stop(card);
  card.getAnimations().forEach((a) => a.cancel());
  const sticker = cardSticker(card), home = mapSticker();
  if (reduced() || !sticker || !home) {
    card.dataset.phase = "reveal";
    card.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }],
      { duration: reduced() ? 180 : 520, easing: "cubic-bezier(.2,.8,.2,1)" });
    return;
  }
  const shot: Shot = { anims: [] };
  shots.set(card, shot);
  const live = () => shots.get(card) === shot;
  card.dataset.phase = "flight";
  card.style.opacity = "0";

  // Let the map start tilting first, then the landmark lifts off it.
  shot.timer = window.setTimeout(async () => {
    const from = home.getBoundingClientRect();
    const to = pictureRect(sticker);
    const flyer = shot.flyer = makeFlyer(stickerSrc(home), to);
    const peak = between(from, to, .55);
    const flight = flyer.animate([
      { transform: over(to, from), filter: SHADOW_DOWN, easing: "cubic-bezier(.4,0,.3,1)" },
      { transform: over(to, from, 26, 1.08, -2), filter: SHADOW_UP, offset: .22, easing: "cubic-bezier(.45,0,.25,1)" },
      { transform: over(to, peak, 46, 1.14, -4), filter: SHADOW_UP, offset: .58, easing: "cubic-bezier(.3,0,.2,1)" },
      { transform: over(to, to, 0, 1, 0), filter: "drop-shadow(0 1px 1px rgba(89,71,46,.2))" },
    ], { duration: 1250, fill: "both" });
    shot.anims.push(flight);
    if (!(await settle(flight)) || !live()) return;

    // Hand over to the card's own sticker (a crossfade over the identical flyer), then unfold the paper around it.
    card.style.opacity = "";
    card.dataset.phase = "reveal";
    const f = folds(card, to);
    shot.timer = window.setTimeout(() => { flyer.remove(); if (shot.flyer === flyer) shot.flyer = undefined; }, 180);
    const reveal = card.animate([
      { clipPath: f.tag, opacity: 0, easing: "cubic-bezier(.55,0,.25,1)" },
      { opacity: 1, offset: .14 },
      { clipPath: f.band, offset: .4, easing: "cubic-bezier(.5,0,.2,1)" },
      { clipPath: f.page, offset: .86, easing: "ease-out" },
      { clipPath: f.open },
    ], { duration: 860 });
    const sheen = document.createElement("span");
    sheen.className = "card-sheen";
    sheen.setAttribute("aria-hidden", "true");
    card.appendChild(sheen);
    const shine = sheen.animate([{ backgroundPosition: "130% 0", opacity: 0 }, { opacity: 1, offset: .3 }, { backgroundPosition: "-30% 0", opacity: 0 }],
      { duration: 1100, delay: 180, easing: "ease-in-out", fill: "both" });
    shine.finished.finally(() => sheen.remove()).catch(() => {});
    shot.anims.push(reveal, shine);
    words(card, sticker).forEach((el, i) => shot.anims.push(el.animate(
      [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }],
      { duration: 460, delay: 330 + Math.min(i, 8) * 50, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" })));
    await settle(reveal);
    if (live()) shots.delete(card);
  }, delay);
}

export async function closeCard(card: HTMLElement) {
  // If the card is still opening, jump to its end so the reverse starts from a clean state.
  const pending = shots.get(card);
  if (pending) {
    clearTimeout(pending.timer);
    pending.anims.forEach((a) => { try { a.finish(); } catch { a.cancel(); } });
    stop(card);
  }
  card.dataset.phase = "fold";
  const sticker = cardSticker(card), home = mapSticker();
  if (reduced() || !sticker || !home || card.scrollTop > 4) {
    const fade = card.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: reduced() ? "none" : "translateY(14px) scale(.98)" }],
      { duration: reduced() ? 140 : 320, easing: "cubic-bezier(.5,0,.75,0)", fill: "forwards" });
    await settle(fade);
    return;
  }
  const shot: Shot = { anims: [] };
  shots.set(card, shot);
  const to = pictureRect(sticker);
  const f = folds(card, to);
  words(card, sticker).forEach((el) => shot.anims.push(el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" })));
  const fold = card.animate([
    { clipPath: f.open, easing: "ease-in" },
    { clipPath: f.page, offset: .12, easing: "cubic-bezier(.6,0,.4,1)" },
    { clipPath: f.band, offset: .58, easing: "cubic-bezier(.6,0,.4,1)" },
    { clipPath: f.tag },
  ], { duration: 520, delay: 70, fill: "forwards" });
  shot.anims.push(fold);
  // The identical flyer waits underneath, so the card can simply fade off it.
  const flyer = shot.flyer = makeFlyer(sticker.currentSrc || sticker.src, to);
  await settle(fold);
  shot.anims.push(card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: "ease-out", fill: "forwards" }));

  // The sticker leaves the card and flies home to its clearing.
  const target = home.getBoundingClientRect();
  const peak = between(to, target, .45);
  const flight = flyer.animate([
    { transform: over(to, to), filter: "drop-shadow(0 1px 1px rgba(89,71,46,.2))", easing: "cubic-bezier(.4,0,.3,1)" },
    { transform: over(to, peak, 46, 1.14, -4), filter: SHADOW_UP, offset: .42, easing: "cubic-bezier(.45,0,.3,1)" },
    { transform: over(to, target, 18, 1.05, -1), filter: SHADOW_UP, offset: .8, easing: "cubic-bezier(.3,0,.3,1)" },
    { transform: over(to, target), filter: SHADOW_DOWN },
  ], { duration: 1000, delay: 50, fill: "forwards" });
  shot.anims.push(flight);
  await settle(flight);
  flyer.remove();
  if (shots.get(card) === shot) shots.delete(card);
}
