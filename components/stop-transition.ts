// The stop's card grows out of its landmark on the map, and folds back into it when it closes.

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function landmarkRect() {
  return document.querySelector<HTMLElement>('.pixel-landmark[data-state="current"] img')?.getBoundingClientRect() ?? null;
}

// Where the card has to sit so that it lies on top of the landmark, in the card's own coordinates.
function fromLandmark(card: HTMLElement) {
  const r = card.getBoundingClientRect(), a = landmarkRect();
  if (!a || !r.width) return null;
  return {
    x: a.left + a.width / 2 - (r.left + r.width / 2),
    y: a.top + a.height - (r.top + r.height),
    s: Math.min(.6, Math.max(.12, a.width / r.width)),
  };
}
const pose = (x: number, y: number, tilt: number, s: number) =>
  `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) perspective(900px) rotateX(${tilt}deg) scale(${s})`;

export function openCard(card: HTMLElement, delay = 320) {
  card.getAnimations().forEach((a) => a.cancel());
  delete card.dataset.closing;
  if (reduced()) { card.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 }); return; }
  const from = fromLandmark(card);
  card.style.transformOrigin = "50% 100%";
  if (from) {
    card.animate([
      { transform: pose(from.x, from.y, 62, from.s), opacity: 0, offset: 0 },
      { opacity: 1, offset: .28 },
      { transform: pose(from.x * .08, from.y * .08 - 10, -5, 1.012), offset: .74 },
      { transform: pose(0, 0, 0, 1), opacity: 1 },
    ], { duration: 940, delay, easing: "cubic-bezier(.22,.72,.18,1)", fill: "backwards" });
  } else {
    card.animate([{ opacity: 0, transform: pose(0, 26, 24, .96) }, { opacity: 1, transform: pose(0, 0, 0, 1) }],
      { duration: 620, delay, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
  }
  // The words settle in just after the page stands up.
  const form = card.querySelector("form");
  Array.from(form?.children ?? []).forEach((child, i) => {
    (child as HTMLElement).animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }],
      { duration: 420, delay: delay + 250 + Math.min(i, 8) * 40, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
  });
}

export async function closeCard(card: HTMLElement) {
  card.dataset.closing = "";
  if (reduced()) {
    await card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: "forwards" }).finished.catch(() => {});
    return;
  }
  card.style.transformOrigin = "50% 100%";
  const to = fromLandmark(card);
  const end = to ? pose(to.x, to.y, 64, to.s) : pose(0, 30, 28, .94);
  await card.animate([
    { transform: pose(0, 0, 0, 1), opacity: 1 },
    { transform: pose(0, -8, -4, 1.01), opacity: 1, offset: .2 },
    { transform: end, opacity: 0 },
  ], { duration: 560, easing: "cubic-bezier(.55,0,.7,.4)", fill: "forwards" }).finished.catch(() => {});
}
