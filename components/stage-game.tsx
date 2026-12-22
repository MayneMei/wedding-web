"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Pigeons } from "./pigeons";
import type { CSSProperties } from "react";
import { useCopy } from "./copy-context";

export type StopInfo = { key: string; title: string; x: number; y: number };
type Props = {
  stage: number; paused: boolean; zh: boolean;
  catImg: string; stops: StopInfo[]; onArrive: () => void;
};
/** x is a percentage of the map's width, y a percentage of its height. */
type Point = readonly [number, number];
type Phase = "ready" | "walking" | "reacting" | "settled";
type Size = { W: number; H: number; vw: number; vh: number };

// The map is 948×1659 units, drawn by scripts/draw-map.cjs; everything below is placed on that picture.
const MAP_RATIO = 1659 / 948;
const MAP_ART = "/map/world.webp", MAP_WIDE = "/map/world-wide.webp", WIDE = "(min-width: 641px)"; // the map is at most 640px wide
const poses = ["walk-0", "walk-1", "walk-2", "walk-3", "wave", "sip", "sniff", "chew", "climb", "sit", "idle", "jump"] as const;
const CAT_WIDTH = 11; // % of the map width; the cat sprite is square

// Every landmark sits in its own clearing. The cat always stops on the path that
// leads into the clearing, beside the landmark, so the two never cover each other.
const LANDMARKS = [
  { x: 25.5, y: 81.5, w: 22, ratio: 465 / 474 },
  { x: 72.5, y: 64, w: 22, ratio: 470 / 430 },
  { x: 23.5, y: 51.5, w: 23, ratio: 1342 / 1061 },
  { x: 71, y: 38.8, w: 23, ratio: 500 / 432 },
  { x: 26.5, y: 22.6, w: 21.5, ratio: 611 / 640 },
  { x: 72.5, y: 10.3, w: 24, ratio: 640 / 443 },
] as const;

// Walking routes follow the middle of the sandy path, from the last stop to the next.
const LEGS: Point[][] = [
  [[44, 99.2], [43.4, 96.6], [42.5, 93.5]],
  [[42.5, 93.5], [41.6, 88], [40.6, 82.5], [39.2, 77.6], [41.6, 74], [46, 72.4], [50.5, 71.5], [54, 70.9]],
  [[54, 70.9], [55.4, 67], [56.3, 63.2], [52.6, 60.8], [47.9, 59.8], [44.5, 59.1], [41.5, 58.6]],
  [[41.5, 58.6], [41.6, 54.5], [40.6, 50], [38.6, 46.2], [40.5, 43.6], [44, 42.4], [48.3, 41.6], [53, 41.2]],
  [[53, 41.2], [53.8, 37.5], [55, 34], [55.4, 31.5], [51.5, 30], [47.7, 29], [43.5, 28.2]],
  [[43.5, 28.2], [42.9, 24.5], [42, 20.5], [39.6, 16.6], [40.9, 13.7], [45, 12.9], [51.5, 12.5]],
];
const landing = (stage: number) => LEGS[stage][LEGS[stage].length - 1];
const reactions = ["maple", "tea", "steak", "croissant", "sunshine", "reunion"] as const;

// A spot inside a landmark's picture (fractions of its width and height), as a map point.
const onSticker = (i: number, fx: number, fy: number): Point => {
  const lm = LANDMARKS[i];
  return [lm.x + (fx - .5) * lm.w, lm.y + (fy - .5) * lm.w / lm.ratio / MAP_RATIO];
};

/**
 * Each stop has a little scene with its landmark before the card opens, told in beats.
 * A beat moves the cat from where it is to `to` (optionally hopping), and can change its size,
 * tilt, fade, sprite and facing; `cue` switches on effects in CSS. The landmark itself takes part:
 * `mark` changes how it looks from then on (a door opens, a bite goes missing, the tea goes down),
 * `door` hides whatever of the cat is past the hall's open door,
 * and `prop` moves one of its parts (the Bay Area's own sailboat), which the cat can `ride`.
 */
type Beat = {
  dur: number; to?: Point; hop?: number; frame?: "walk" | "1" | "r";
  scale?: number; rot?: number; alpha?: number; face?: 1 | -1;
  cue?: string; front?: boolean; attach?: boolean; boat?: boolean;
  mark?: string; unmark?: string; crumbs?: Point; prop?: { to: Point; scale: number }; ride?: boolean; meat?: number; door?: boolean; straw?: number; teaContact?: "grip" | "mouth";
};
type Box = readonly [number, number, number, number]; // left, top, right, bottom fractions
type Scene = { arrive: Beat[]; leave?: Beat[]; crumbs?: string[] };

/**
 * The parts of each landmark that move or change, cut from the sticker's own art by
 * scripts/landmark-layers.py (boxes are that script's pixel boxes, as fractions of the sticker).
 * `base` replaces the sticker on the map when a part had to be lifted off it.
 */
type Layer = { name: string; box?: Box; out?: boolean; front?: boolean }; // front: drawn over the cat
const px = (w: number, h: number, x0: number, y0: number, x1: number, y1: number): Box => [x0 / w, y0 / h, x1 / w, y1 / h];
const ART: Record<string, { base?: boolean; layers: Layer[] }> = {
  "ann-arbor": { base: true, layers: [
    { name: "door", box: px(465, 474, 233, 383, 283, 449) },
    { name: "lit", box: px(465, 474, 40, 250, 430, 450) },
    { name: "flag", box: px(465, 474, 255, 2, 398, 94), out: true },
    { name: "leaf-l", box: px(465, 474, 40, 95, 182, 232), out: true },
    { name: "leaf-r", box: px(465, 474, 335, 120, 452, 232), out: true },
  ] },
  china: { base: true, layers: [
    ...[0, 1, 2].map((i) => ({ name: "sip-" + i, box: px(470, 430, 150, 80, 320, 170) })),
    { name: "straw", box: px(470, 430, 250, 0, 304, 66), out: true },
  ] },
  japan: { layers: [{ name: "grill", out: true }] },
  europe: { layers: [{ name: "bitten", out: true }] },
  hollywood: { base: true, layers: [
    { name: "rays", box: px(611, 640, 335, 120, 450, 226), out: true },
    { name: "crown", box: px(611, 640, 378, 194, 608, 338), out: true },
  ] },
  "bay-area": { base: true, layers: [
    { name: "boat", box: px(640, 443, 370, 282, 492, 388), out: true },
    { name: "hull", box: px(640, 443, 370, 282, 492, 388), front: true },
  ] },
};
const layerSrc = (key: string, name: string) => `/pixel-walk/lm/${key}-${name}.webp`;
// The sailboat's waterline, where it floats in the picture, and the point of its layer it turns about.
const BOAT_HOME: Point = [431 / 640, 372 / 443];

// Where the cat's feet go so that its mouth meets a spot on a landmark (sprite mouth: right of and above the feet).
const MOUTH = [.42, -.385] as const; // in cat widths, facing right (measured on the sprites)
function feetFor(stop: number, fx: number, fy: number, scale: number, face: 1 | -1, rot = 0): Point {
  const [mx, my] = onSticker(stop, fx, fy), w = CAT_WIDTH * scale, r = rot * Math.PI / 180;
  const dx = face * MOUTH[0] * w, dy = MOUTH[1] * w;
  return [mx - (dx * Math.cos(r) - dy * Math.sin(r)), my - (dx * Math.sin(r) + dy * Math.cos(r)) / MAP_RATIO];
}

const step = (p: Point, dx: number, dy: number): Point => [p[0] + dx, p[1] + dy];
// Ann Arbor's doorway: its sill, and the open leaf at its left edge, behind which the cat walks out of sight.
const DOOR = onSticker(0, .554, .945), DOOR_LEAF = onSticker(0, 243 / 465, .9)[0];
const PORCH = step(DOOR, 3.7, 1.1), HALL = step(DOOR, -3.7, -.1);
// Paw contact points trace the outside edge of the right palm (611×640 sticker).
// The regular walking sprites are rotated about their feet, tangent to the curve.
// Facing left walks uphill with the body outside the trunk; facing right walks back down.
const PALM_SCALE = .46;
const PALM = [[536, 510], [550, 475], [555, 435], [552, 393], [541, 355], [525, 326]]
  .map(([x, y]) => onSticker(4, (x - 5) / 611, y / 640)); // claws in the bark, not beside it
const PALM_SEAT = onSticker(4, 495 / 611, 258 / 640);
const PALM_ANGLES = [112, 105, 93, 80, 72, 62];
const palmWalk = (up: boolean): Beat[] => {
  const order = up ? [1, 2, 3, 4, 5] : [4, 3, 2, 1, 0];
  return order.map(i => ({
    dur: .48, to: PALM[i], frame: "walk", face: up ? -1 : 1,
    scale: PALM_SCALE, rot: PALM_ANGLES[i], cue: "tree-walk",
  }));
};
// Guangzhou: the straw pivots at the glass rim. Its tip, paw and mouth share the scene clock,
// so the cat cannot lose contact while pulling or sipping. Coordinates are measured on the existing
// 470×430 sticker and the square crayon sprites (relative to the cat's foot anchor).
const STRAW_PIVOT: Point = [267, 63], STRAW_TIP: Point = [280, 8];
const TEA_SCALE = .58, STRAW_BEND = -50;
const TEA_CONTACT = {
  toothless: { grip: [.35, -.345], mouth: [.25, -.44] },
  coalball: { grip: [.35, -.32], mouth: [.30, -.42] },
} as const;
const teaFeet = (x: number, y: number, at: readonly number[]): Point => {
  const w = TEA_SCALE * CAT_WIDTH / LANDMARKS[1].w * 470;
  return onSticker(1, (x - at[0] * w) / 470, (y - at[1] * w) / 430);
};
function teaPoint(cat: keyof typeof TEA_CONTACT, contact: "grip" | "mouth", angle: number): Point {
  const r = angle * Math.PI / 180;
  // The paw wraps just below the tip; the mouth meets the lip of the straw itself.
  const reach = contact === "grip" ? .68 : 1;
  const dx = (STRAW_TIP[0] - STRAW_PIVOT[0]) * reach, dy = (STRAW_TIP[1] - STRAW_PIVOT[1]) * reach;
  return teaFeet(STRAW_PIVOT[0] + dx * Math.cos(r) - dy * Math.sin(r) + (contact === "grip" ? 2 : 0),
    STRAW_PIVOT[1] + dx * Math.sin(r) + dy * Math.cos(r), TEA_CONTACT[cat][contact]);
}
// Where the cat stands: the picnic cloth behind the plate, then the glass's back rim (all four paws on it).
const CLOTH_EDGE = onSticker(1, .045, .93), CLOTH = onSticker(1, .155, .68), GLASS_RIM = onSticker(1, .428, .178);
const STRAW_GRAB = teaPoint("toothless", "grip", 0);
// Japan: from the top of the sushi roll the cat stretches up, pulls the front steak off the grill,
// carries it down and eats it.
const STEAK_ANCHOR: Point = [.678, .395];
const ROLL_SCALE = .56, ROLL_FEET: Point = [985 / 1342, 778 / 1061];
const ROLL = onSticker(2, ...ROLL_FEET);
// Mouth offsets relative to the square sprites' foot anchor (current main artwork).
const STEAK_MOUTH = {
  toothless: { sniff: [.25, -.12], "walk-0": [.36, -.37], "walk-1": [.35, -.37], "walk-2": [.36, -.37], "walk-3": [.35, -.37], jump: [.33, -.50] },
  coalball: { sniff: [.26, -.10], "walk-0": [.36, -.36], "walk-1": [.35, -.36], "walk-2": [.36, -.36], "walk-3": [.35, -.36], jump: [.33, -.49] },
} as const;
// The steak still on the grill, as the cat on the roll sees it (offset from its feet, facing left).
const STEAK_AT: Point = (() => {
  const w = CAT_WIDTH * ROLL_SCALE / LANDMARKS[2].w * 1342;
  return [(ROLL_FEET[0] - STEAK_ANCHOR[0]) * 1342 / w, (STEAK_ANCHOR[1] - ROLL_FEET[1]) * 1061 / w];
})();
const GRILL_GROUND = onSticker(2, 1.03, 1.06);
const GRILL_EAT = step(GRILL_GROUND, 2.4, .5);
// Europe: up onto the croissant, leaning down over its shoulder.
const CRUST = onSticker(3, 212 / 500, 316 / 432);
const CROISSANT = feetFor(3, .655, .675, .48, 1, 28);
// Bay Area: the beach, where the boat comes in, and out under the bridge.
const BEACH = onSticker(5, .44, .925), DOCK: Point = [.7, .925], SAIL: Point = [.84, .865];
// The boat comes in big enough to carry the cat, who sits in the stern, clear of the sails.
const BOAT_NEAR = 1.8, BOAT_OUT = 1.65, STERN = -27 / 640;

const SCENES: Scene[] = [
  { // Ann Arbor: the cat asks to be let in, walks through the front door, puts the lights on and comes back out.
    arrive: [
      { dur: .95, to: [34, 90.8], frame: "walk", scale: .86, front: true },
      { dur: .85, to: PORCH, frame: "walk", scale: .6 },
      { dur: .3, frame: "1", face: -1, cue: "inspect" },
      { dur: .6, frame: "1", cue: "door-wait", mark: "open" },
      { dur: 1.15, to: HALL, frame: "walk", face: -1, scale: .44, cue: "", door: true },
      { dur: .75, mark: "lit", door: true },
      { dur: 1.15, to: PORCH, frame: "walk", face: 1, scale: .6, door: true },
      { dur: .3, frame: "1", unmark: "open" },
      { dur: 1.1, cue: "sit" },
    ],
    leave: [
      { dur: .2, frame: "1", face: 1, cue: "" },
      { dur: .85, to: [34, 90.8], frame: "walk", scale: .86 },
      { dur: .8, to: landing(0), frame: "walk", scale: 1, front: false },
    ],
  },
  { // Guangzhou: hop up onto the glass of lemon tea, pull its straw down and drink it.
    arrive: [
      { dur: .7, to: CLOTH_EDGE, frame: "walk", scale: .7, front: true },
      { dur: .6, to: CLOTH, frame: "walk", scale: .62 },
      { dur: .24, frame: "1", face: 1, cue: "brace" },
      { dur: .6, cue: "", to: GLASS_RIM, hop: 2.2, scale: TEA_SCALE, attach: true },
      { dur: .18, cue: "land" },
      { dur: .5, cue: "", to: STRAW_GRAB, frame: "walk", face: 1 },
      { dur: .28, frame: "1" },
      { dur: .3, cue: "tug", teaContact: "grip", straw: 0 },
      { dur: .72, cue: "tug", teaContact: "grip", straw: STRAW_BEND },
      // A draw, release, swallow. Liquid drops *after* each draw, not before it.
      { dur: .62, cue: "sip", teaContact: "mouth", straw: STRAW_BEND - 2 },
      { dur: .16, cue: "sip", teaContact: "mouth", straw: STRAW_BEND, mark: "sip1" },
      { dur: .36, cue: "swallow", straw: -40 },
      { dur: .22, cue: "tug", teaContact: "grip", straw: STRAW_BEND },
      { dur: .72, cue: "sip", teaContact: "mouth", straw: STRAW_BEND - 2 },
      { dur: .16, cue: "sip", teaContact: "mouth", straw: STRAW_BEND, mark: "sip2" },
      { dur: .42, cue: "swallow", straw: -41 },
      { dur: .2, cue: "tug", teaContact: "grip", straw: STRAW_BEND },
      { dur: .56, cue: "sip", teaContact: "mouth", straw: STRAW_BEND - 2 },
      { dur: .18, cue: "sip", teaContact: "mouth", straw: STRAW_BEND, mark: "sip3" },
      // Let go: a small, damped spring-back rather than teleporting the straw.
      { dur: .24, cue: "swallow", straw: -18 },
      { dur: .27, cue: "swallow", straw: 5 },
      { dur: .17, cue: "", frame: "1", straw: -2 },
      { dur: .18, straw: 0 },
      { dur: .25 },
    ],
    leave: [
      { dur: .3, face: 1, frame: "1" },
      { dur: .5, to: GLASS_RIM, frame: "walk", face: -1 },
      { dur: .55, to: CLOTH, hop: 1.2, scale: .62, frame: "1", attach: false },
      { dur: .2, cue: "land" },
      { dur: .6, to: CLOTH_EDGE, frame: "walk", scale: .7, cue: "" },
      { dur: .8, to: landing(1), frame: "walk", scale: 1, front: false },
    ],
  },
  { // Japan: a real piece of the grilled meat leaves the grill and goes with the cat.
    crumbs: ["#b95626", "#e9904e", "#f3c18b"],
    arrive: [
      { dur: .8, to: GRILL_GROUND, frame: "walk", scale: .7, front: true },
      { dur: .22, frame: "1", face: -1, cue: "steak-sniff" },
      { dur: .62, to: ROLL, hop: 1.6, scale: ROLL_SCALE, frame: "1", cue: "" },
      { dur: .22, cue: "land" },
      { dur: .55, cue: "stretch" },
      { dur: .3, cue: "stretch", mark: "steak-taken", meat: 1 },
      { dur: .4, cue: "carry", meat: .61 },
      { dur: .3, frame: "1", face: 1, cue: "carry" },
      { dur: .6, to: GRILL_GROUND, hop: 1.4, scale: .7, frame: "1" },
      { dur: .50, to: GRILL_EAT, frame: "walk", face: 1 },
      { dur: .32, frame: "1", cue: "steak-sniff" },
      { dur: .32, cue: "steak-bite", meat: .39, crumbs: step(GRILL_EAT, 2.1, -.4) },
      { dur: .30, cue: "steak-sniff" },
      { dur: .32, cue: "steak-bite", meat: .18, crumbs: step(GRILL_EAT, 2.1, -.4) },
      { dur: .30, cue: "steak-sniff" },
      { dur: .30, cue: "steak-bite", meat: 0 },
      { dur: .92, cue: "chew" },
      { dur: .30, frame: "1", cue: "" },
    ],
    leave: [
      { dur: .85, to: landing(2), frame: "walk", scale: 1, front: false },
    ],
  },
  { // Europe: climb onto the croissant and take a bite out of its shoulder.
    crumbs: ["#eaa83a", "#f7d68b", "#c47a28", "#fbe7b4"],
    arrive: [
      { dur: .8, to: onSticker(3, .16, 1.01), frame: "walk", scale: .62, front: true },
      { dur: .18, frame: "1", cue: "brace" },
      { dur: .5, cue: "", to: CRUST, hop: 1.6, scale: .5, rot: -16, frame: "1", face: 1, attach: true },
      { dur: .5, to: CROISSANT, frame: "walk", scale: .48, rot: 0 },
      { dur: .4, frame: "1", rot: 28, cue: "reach" },
      { dur: .22, cue: "chomp" },
      { dur: .28, mark: "bitten", crumbs: onSticker(3, .66, .68) },
      { dur: .5, rot: 0, cue: "chew" },
      { dur: .55, cue: "chew" },
      { dur: .38, cue: "swallow" },
      { dur: .4, cue: "" },
    ],
    leave: [
      { dur: .5, to: CRUST, frame: "walk", face: -1, rot: -16 },
      { dur: .45, to: onSticker(3, .16, 1.01), hop: 1.2, scale: .62, rot: 0, frame: "1", attach: false },
      { dur: .7, to: landing(3), frame: "walk", scale: 1, front: false },
    ],
  },
  { // Los Angeles: climb the palm tree; its crown dips under the cat, who sits on top in sunglasses.
    arrive: [
      { dur: 1, to: step(PALM[0], 1.8, .45), frame: "walk", scale: .72, front: true },
      { dur: .48, to: PALM[0], frame: "walk", scale: PALM_SCALE, face: -1, rot: PALM_ANGLES[0], cue: "tree-walk" },
      ...palmWalk(true),
      { dur: .19, frame: "1", cue: "brace" },
      { dur: .55, to: PALM_SEAT, hop: .65, scale: .5, rot: 0, face: -1, frame: "1", cue: "" },
      { dur: 1.5, attach: true, cue: "palm" },
    ],
    leave: [
      { dur: .3, face: 1 },
      { dur: .55, to: PALM[5], hop: .55, scale: PALM_SCALE, rot: PALM_ANGLES[5], face: 1, frame: "1", attach: false, cue: "tree-walk" },
      ...palmWalk(false),
      { dur: .48, to: step(PALM[0], 1.8, .45), rot: 0, scale: .72, face: 1, frame: "walk", cue: "tree-walk" },
      { dur: .9, to: landing(4), frame: "walk", scale: 1, front: false, cue: "" },
    ],
  },
  { // Bay Area: the sailboat in the bay comes in to the beach, the cat hops aboard and sails under the Golden Gate.
    arrive: [
      { dur: .6, to: [59, 14.6], frame: "walk", scale: .84, front: true, prop: { to: [.68, .87], scale: 1.2 } },
      { dur: .6, to: onSticker(5, .2, .99), frame: "walk", scale: .7, prop: { to: [.71, .9], scale: 1.5 } },
      { dur: 1, to: BEACH, frame: "walk", scale: .56, prop: { to: DOCK, scale: BOAT_NEAR } },
      { dur: .35, frame: "1", face: 1, cue: "brace" },
      { dur: .55, cue: "", hop: 1.7, scale: .46, frame: "1", boat: true, attach: true, ride: true },
      { dur: .22, cue: "land", ride: true },
      { dur: 2.4, cue: "", frame: "r", prop: { to: SAIL, scale: BOAT_OUT }, ride: true },
      { dur: 1.2, frame: "r", ride: true },
    ],
    leave: [
      { dur: 1.6, frame: "1", face: -1, prop: { to: DOCK, scale: BOAT_NEAR }, ride: true },
      { dur: .55, to: BEACH, hop: 1.7, scale: .56, boat: false, attach: false, ride: false },
      { dur: .8, to: onSticker(5, .2, .99), frame: "walk", scale: .7 },
      { dur: .9, to: landing(5), frame: "walk", scale: 1, front: false, prop: { to: BOAT_HOME, scale: 1 } },
    ],
  },
];

const WALK_SPEED = 12; // map-width percent per second
const STRIDE = 1.75; // distance per sprite frame, so paws don't slide
const DUST_EVERY = 3.4;

// Arc-length helpers work in units where the map is 100 wide and 175 tall.
const unit = ([x, y]: Point): Point => [x, y * MAP_RATIO];
function smoothRoute(points: Point[]): Point[] {
  const result: Point[] = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(points.length - 1, i + 2)];
    for (let j = 1; j <= 20; j++) {
      const t = j / 20, tt = t * t, ttt = tt * t;
      const v = (k: 0 | 1) => .5 * ((2 * b[k]) + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * tt + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * ttt);
      result.push([v(0), v(1)]);
    }
  }
  return result;
}
type Route = { points: Point[]; lengths: number[]; total: number };
function makeRoute(points: Point[]): Route {
  const smooth = smoothRoute(points);
  const lengths = smooth.slice(1).map((p, i) => { const a = unit(smooth[i]), b = unit(p); return Math.hypot(b[0] - a[0], b[1] - a[1]); });
  return { points: smooth, lengths, total: lengths.reduce((s, n) => s + n, 0) };
}
function pointAt({ points, lengths }: Route, distance: number): Point {
  for (let i = 0; i < lengths.length; i++) {
    if (distance <= lengths[i]) {
      const f = lengths[i] ? distance / lengths[i] : 0;
      return [points[i][0] + (points[i + 1][0] - points[i][0]) * f, points[i][1] + (points[i + 1][1] - points[i][1]) * f];
    }
    distance -= lengths[i];
  }
  return points[points.length - 1];
}
// Gentle start and stop, steady walk in between.
function walkEase(p: number) {
  const r = .16, k = 1 / (1 - r);
  if (p < r) return p * p / (2 * r) * k;
  if (p > 1 - r) return 1 - (1 - p) * (1 - p) / (2 * r) * k;
  return (p - r / 2) * k;
}
const easeInOut = (t: number) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Large enough to feel like a world the camera travels through, never so large the art gets blurry.
function measure(vw: number, vh: number): Size {
  const W = Math.round(Math.min(vw * 1.6, Math.max(vw, vh * 1.3 / MAP_RATIO), 640));
  return { W, H: Math.round(W * MAP_RATIO), vw, vh };
}

function preload(urls: string[]) {
  return Promise.all(urls.map((src) => new Promise<void>((resolve) => {
    const img = new Image();
    img.src = src;
    img.decode().then(() => resolve(), () => resolve());
  })));
}

export function StageGame({ stage, paused, zh, catImg, stops, onArrive }: Props) {
  const t = (en: string, cn: string) => zh ? cn : en;
  const c = useCopy(zh);
  const cat = catImg.includes("toothless") ? "toothless" : "coalball";
  const stopKeys = stops.map((s) => s.key).join(",");
  const [size, setSize] = useState<Size | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [phase, setPhaseState] = useState<Phase>("ready");
  const [shownStage, setShownStage] = useState(stage);

  const viewport = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const catEl = useRef<HTMLButtonElement>(null);
  const poseEl = useRef<HTMLSpanElement>(null);
  const bodyEl = useRef<HTMLSpanElement>(null);
  const meatEl = useRef<HTMLSpanElement>(null);
  const rootEl = useRef<HTMLDivElement>(null);
  const groundEl = useRef<HTMLElement>(null);
  const callback = useRef(onArrive);
  useEffect(() => { callback.current = onArrive; }, [onArrive]);

  // Everything that moves every frame lives here, outside React, so a walk never re-renders the page.
  const sim = useRef({
    phase: "ready" as Phase,
    stage,
    paused,
    pos: (stage === 0 ? LEGS[0][0] : landing(stage - 1)) as Point,
    facing: 1,
    frame: "1",
    size: null as Size | null,
    walk: null as null | { route: Route; elapsed: number; duration: number; travelled: number; lastDust: number; done: () => void },
    scene: null as null | { beats: Beat[]; stop: number; i: number; t: number; started: boolean; stride: number; from: { pos: Point; scale: number; rot: number; alpha: number; meat: number; straw: number }; done: () => void },
    pose: { scale: 1, rot: 0, alpha: 1, front: false, attach: false, boat: false, ride: false },
    meatSize: 0,
    meatAt: STEAK_AT, // eases from the grill to the mouth
    teaAngle: 0,
    // The Bay Area's sailboat: where its waterline is in its picture, how big it is, and its bob on the water.
    prop: { pos: BOAT_HOME as Point, scale: 1, from: { pos: BOAT_HOME as Point, scale: 1 }, bob: 0 },
    marks: [[], [], [], [], [], []] as string[][],
    // Where the cat's shadow falls (under a hop it stays on the surface below) and how high the cat is above it.
    ground: (stage === 0 ? LEGS[0][0] : landing(stage - 1)) as Point,
    lift: 0,
    close: false,
    moving: false,
    cam: { x: 0, y: 0, ready: false },
    intro: null as null | { elapsed: number; duration: number; from: { x: number; y: number } },
    timers: [] as number[],
  });
  const setPhase = (next: Phase) => { sim.current.phase = next; setPhaseState(next); };

  // Size the world from the screen.
  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const update = () => {
      if (!el.clientWidth || !el.clientHeight) return;
      setSize((old) => old && old.vw === el.clientWidth && old.vh === el.clientHeight ? old : measure(el.clientWidth, el.clientHeight));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Decode every picture before the first frame, so nothing pops in or flickers mid-walk.
  useEffect(() => {
    let live = true;
    const keys = stopKeys.split(",");
    const urls = [window.matchMedia(WIDE).matches ? MAP_WIDE : MAP_ART, ...keys.map((key) => "/waypoint-" + key + ".webp"),
      ...keys.flatMap((key) => [...(ART[key]?.base ? [layerSrc(key, "base")] : []), ...(ART[key]?.layers ?? []).map((l) => layerSrc(key, l.name))]),
      ...poses.map(pose => `/crayon/${cat}-${pose}.webp`)];
    const fallback = window.setTimeout(() => live && setLoaded(true), 3500);
    preload(urls).then(() => {
      if (!live) return;
      setLoaded(true);
    });
    return () => { live = false; clearTimeout(fallback); };
  }, [cat, stopKeys]);

  // Write the cat's spot to the DOM directly.
  const placeCat = () => {
    const s = sim.current, el = catEl.current, sz = s.size;
    if (!el || !sz) return;
    const [x, y] = s.pos, px = x / 100 * sz.W, py = y / 100 * sz.H, pose = s.pose;
    el.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0)`;
    el.style.zIndex = pose.front ? "300" : String(10 + Math.round(y * 2));
    if (el.style.getPropertyValue("--face") !== String(s.facing)) {
      el.style.setProperty("--face", String(s.facing));
      // A turn is a quick half-squeeze: the cat never thins away to nothing on the way round.
      if (!reducedMotion()) bodyEl.current?.animate([{ scale: ".6 1" }, { scale: "1 1" }], { duration: 150, easing: "ease-out" });
    }
    const leaf = s.scene?.beats[s.scene.i]?.door ? DOOR_LEAF / 100 * sz.W - px + CAT_WIDTH / 200 * sz.W : null;
    el.style.clipPath = leaf === null ? "" : `inset(-50% -50% -50% ${leaf.toFixed(1)}px)`;
    const [mouthX, mouthY] = TEA_CONTACT[cat].mouth;
    el.style.setProperty("--tea-mouth-x", (50 + mouthX * 100) + "%");
    el.style.setProperty("--tea-mouth-y", (96 + mouthY * 100) + "%");
    const cue = rootEl.current?.dataset.cue;
    const beat = s.scene?.beats[s.scene.i];
    const frame = s.frame.startsWith("r") ? poses[4 + Number(s.frame.slice(1))] : poses[Number(s.frame)];
    el.dataset.frame = beat?.hop && s.lift > .25 ? "jump"
      : cue === "sip" ? "sip"
      : cue === "tug" ? "wave"
      : cue === "swallow" ? "chew"
      : cue === "door-wait" ? "wave"
      : cue === "brace" || cue === "inspect" || cue === "reach" || cue === "chomp" || cue === "steak-sniff" || cue === "steak-bite" ? "sniff"
      : cue === "chew" ? "chew"
      : cue === "palm" || cue === "sit" ? "sit"
      : beat?.mark === "open" && s.pose.alpha > .5 ? "wave"
      : cue === "stretch" ? "climb"
      : !s.moving && !s.scene ? "idle" : frame;
    el.dataset.walking = String(s.moving);
    // Steak is inside the flipped cat body, so it follows the mouth in both directions.
    const meat = meatEl.current;
    if (meat) {
      const visible = s.meatSize > .001 && !(rootEl.current?.hasAttribute("data-sendoff"));
      meat.style.visibility = visible ? "visible" : "hidden";
      if (visible) {
        const offsets = STEAK_MOUTH[cat];
        const goal = cue === "stretch" ? STEAK_AT : offsets[el.dataset.frame as keyof typeof offsets] ?? offsets["walk-1"];
        const pull = reducedMotion() ? 1 : .22;
        s.meatAt = [s.meatAt[0] + (goal[0] - s.meatAt[0]) * pull, s.meatAt[1] + (goal[1] - s.meatAt[1]) * pull];
        const [mx, my] = s.meatAt;
        meat.style.left = (50 + mx * 100) + "%";
        meat.style.top = (96 + my * 100) + "%";
        meat.style.width = (LANDMARKS[2].w / (CAT_WIDTH * pose.scale) * 100) + "%";
        meat.style.setProperty("--meat-scale", String(s.meatSize));
      }
    }
    const reacting = s.frame[0] === "r";
    if (reacting) el.dataset.reaction = reactions[Number(s.frame.slice(1))]; else delete el.dataset.reaction;
    toggle(el, "idle", !s.moving && !reacting && !s.scene);
    toggle(el, "boat", pose.boat);
    // Inside a landmark's scene the cat is drawn the way the stickers are.
    toggle(el, "inart", pose.front);
    if (rootEl.current) toggle(rootEl.current, "aboard", pose.boat);
    toggle(el, "away", pose.alpha < .5); // inside a building: not there to be tapped
    // A cat sitting on a landmark rises with it when the landmark stands up in 3D.
    toggle(el, "attached", pose.attach);
    if (pose.attach) {
      const lm = LANDMARKS[s.scene?.stop ?? s.stage], lw = lm.w / 100 * sz.W;
      el.style.setProperty("--ax", (px - lm.x / 100 * sz.W).toFixed(1) + "px");
      el.style.setProperty("--ay", (lm.y / 100 * sz.H + .42 * lw / lm.ratio - py).toFixed(1) + "px");
    }
    // Its shadow lies on whatever it stands on: path, croissant, plate or glass rim.
    const g = groundEl.current;
    if (g) {
      if (s.scene === null || !s.pose.front) { s.ground = s.pos; s.lift = 0; }
      const lift = s.lift, k = Math.max(0, 1 - lift / 7);
      g.style.transform = `translate3d(${(s.ground[0] / 100 * sz.W).toFixed(2)}px, ${(s.ground[1] / 100 * sz.H).toFixed(2)}px, 0) scale(${(pose.scale * (.55 + .45 * k)).toFixed(4)})`;
      g.style.opacity = (k * pose.alpha).toFixed(3);
      g.style.zIndex = String(Number(el.style.zIndex) - 1);
      toggle(g, "hidden", s.moving || cue === "tree-walk" || pose.boat || Math.abs(pose.rot) > 30 || el.dataset.frame === "climb");
      toggle(g, "attached", pose.attach);
      if (pose.attach) { g.style.setProperty("--ax", el.style.getPropertyValue("--ax")); g.style.setProperty("--ay", el.style.getPropertyValue("--ay")); }
    }
    if (poseEl.current) {
      poseEl.current.style.transform = `rotate(${(pose.rot + (pose.boat && s.lift < .25 ? s.prop.bob * 1.6 : 0)).toFixed(2)}deg) scale(${pose.scale.toFixed(4)})`;
      poseEl.current.style.opacity = pose.alpha.toFixed(3);
    }
  };
  const toggle = (el: HTMLElement, key: string, on: boolean) => { if (on) el.dataset[key] = ""; else delete el.dataset[key]; };
  const setCue = (cue: string) => { if (rootEl.current) rootEl.current.dataset.cue = cue; };
  const resetPose = () => {
    Object.assign(sim.current.pose, { scale: 1, rot: 0, alpha: 1, front: false, attach: false, boat: false, ride: false });
    Object.assign(sim.current.prop, { pos: BOAT_HOME, scale: 1 });
    sim.current.meatSize = 0;
    sim.current.teaAngle = 0;
    placeStraw();
    if (meatEl.current) meatEl.current.style.visibility = "hidden";
    setCue("");
    closeUp(false);
  };
  // Push the camera in on a stop's little scene; it pulls back out once the cat walks on.
  const closeUp = (on: boolean) => {
    const root = rootEl.current, s = sim.current, sz = s.size;
    if (!root) return;
    s.close = on && !!sz && !reducedMotion();
    if (!s.close || !sz) { delete root.dataset.close; return; }
    const tilt = root.querySelector<HTMLElement>(".pixel-tilt");
    const lm = LANDMARKS[s.stage], cam = cameraTarget();
    // Zoom about where the landmark will sit on screen, so it stays put while everything grows.
    const fx = ((s.pos[0] + lm.x) / 2) / 100 * sz.W - cam.x, fy = ((s.pos[1] + lm.y) / 2) / 100 * sz.H - CAT_WIDTH / 400 * sz.W - cam.y;
    if (tilt) tilt.style.transformOrigin = `${Math.max(sz.vw * .12, Math.min(sz.vw * .88, fx)).toFixed(0)}px ${Math.max(sz.vh * .15, Math.min(sz.vh * .85, fy)).toFixed(0)}px`;
    root.dataset.close = "";
  };

  // How a landmark looks now (door open, lights on, a bite gone, tea drunk) lives on the landmark itself.
  const landmarkEl = (stop: number) => world.current?.querySelector<HTMLElement>(`.pixel-landmark[data-stop="${stop}"]`);
  const setMarks = (stop: number, marks: string[]) => {
    sim.current.marks[stop] = marks;
    const el = landmarkEl(stop);
    if (el) el.dataset.marks = marks.join(" ");
  };
  const placeStraw = () => {
    const straw = landmarkEl(1)?.querySelector<HTMLElement>('[data-layer="straw"]');
    if (straw) straw.style.rotate = sim.current.teaAngle.toFixed(2) + "deg";
  };
  const mark = (stop: number, add?: string, remove?: string) => {
    const marks = sim.current.marks[stop].filter((m) => m !== remove && m !== add);
    setMarks(stop, add ? [...marks, add] : marks);
  };
  // A few crumbs fall where the cat took its bite.
  const crumbs = (stop: number, at: Point) => {
    const host = world.current, sz = sim.current.size, colors = SCENES[stop].crumbs;
    if (!host || !sz || !colors || reducedMotion()) return;
    const size = Math.max(2, sz.W * .006);
    colors.concat(colors).forEach((color, i) => {
      const bit = document.createElement("i");
      bit.className = "pixel-crumb";
      const dx = (i % 2 ? 1 : -1) * (3 + i * 2.2), dy = 10 + (i * 7) % 9;
      bit.style.cssText = `transform:translate3d(${at[0] / 100 * sz.W}px,${at[1] / 100 * sz.H}px,0);width:${size}px;height:${size}px;background:${color};--dx:${dx * size / 3}px;--dy:${dy * size / 3}px;animation-delay:${i * 18}ms`;
      bit.addEventListener("animationend", () => bit.remove(), { once: true });
      host.appendChild(bit);
    });
  };
  // The sailboat floats on its own: it rides the swell, and scene beats sail it about the bay.
  const placeProp = (now: number) => {
    const s = sim.current, sz = s.size;
    const els = world.current?.querySelectorAll<HTMLElement>('[data-layer="boat"], [data-layer="hull"]');
    if (!els?.length || !sz) return;
    const lm = LANDMARKS[5], lw = lm.w / 100 * sz.W, lh = lw / lm.ratio, p = s.prop;
    p.bob = reducedMotion() ? 0 : Math.sin(now / 1000 * 2.4);
    const dx = (p.pos[0] - BOAT_HOME[0]) * lw, dy = (p.pos[1] - BOAT_HOME[1]) * lh + p.bob * lh * .006 * p.scale;
    const transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) rotate(${(p.bob * 1.6).toFixed(2)}deg) scale(${p.scale.toFixed(4)})`;
    els.forEach((el) => { el.style.transform = transform; });
  };
  // Where the cat sits in the boat: feet just below the gunwale, so the hull hides them.
  const ridePoint = (): Point => {
    const p = sim.current.prop;
    return onSticker(5, p.pos[0] + STERN * p.scale, p.pos[1] + (-.014 + p.bob * .006) * p.scale);
  };

  const runScene = (beats: Beat[] | undefined, stop: number, done: () => void) => {
    const s = sim.current;
    if (!beats?.length) { done(); return; }
    s.scene = { beats, stop, i: 0, t: 0, started: false, stride: 0, from: { pos: s.pos, scale: 1, rot: 0, alpha: 1, meat: s.meatSize, straw: s.teaAngle }, done };
  };
  const startBeat = (beat: Beat) => {
    const s = sim.current, sc = s.scene!;
    sc.from = { pos: s.pos, scale: s.pose.scale, rot: s.pose.rot, alpha: s.pose.alpha, meat: s.meatSize, straw: s.teaAngle };
    if (beat.face) s.facing = beat.face;
    if (beat.frame === "1") s.frame = "1";
    if (beat.frame === "r") s.frame = "r" + sc.stop;
    if (beat.cue !== undefined) {
      if (beat.cue === "tree-walk" && rootEl.current?.dataset.cue !== "tree-walk") sc.stride = 0;
      setCue(beat.cue);
    }
    if (beat.front !== undefined) s.pose.front = beat.front;
    if (beat.attach !== undefined) s.pose.attach = beat.attach;
    if (beat.boat !== undefined) s.pose.boat = beat.boat;
    if (beat.ride !== undefined) s.pose.ride = beat.ride;
    if (beat.mark === "steak-taken") { s.meatSize = 1; sc.from.meat = 1; s.meatAt = STEAK_AT; }
    if (beat.mark || beat.unmark) mark(sc.stop, beat.mark, beat.unmark);
    if (beat.crumbs) crumbs(sc.stop, beat.crumbs);
    s.prop.from = { pos: s.prop.pos, scale: s.prop.scale };
  };
  const stepScene = (dt: number) => {
    const s = sim.current, sc = s.scene!;
    const beat = sc.beats[sc.i];
    if (!sc.started) { sc.started = true; startBeat(beat); }
    sc.t += dt;
    const dur = reducedMotion() ? 0 : beat.dur;
    const k = dur ? Math.min(1, sc.t / dur) : 1;
    const walking = beat.frame === "walk";
    const e = beat.cue === "tree-walk" || beat.hop ? k : walking ? walkEase(k) : easeInOut(k);
    const f = sc.from;
    let to = beat.to ?? f.pos;
    if (sc.stop === 1 && beat.to === STRAW_GRAB) to = teaPoint(cat, "grip", 0);
    if (beat.straw !== undefined) {
      s.teaAngle = f.straw + (beat.straw - f.straw) * e;
      placeStraw();
    }
    const lift = (beat.hop ?? 0) * 4 * e * (1 - e);
    s.ground = [f.pos[0] + (to[0] - f.pos[0]) * e, f.pos[1] + (to[1] - f.pos[1]) * e];
    s.lift = lift * MAP_RATIO;
    if (beat.teaContact) s.ground = teaPoint(cat, beat.teaContact, s.teaAngle);
    const next: Point = [s.ground[0], s.ground[1] - lift];
    const dx = next[0] - s.pos[0], dist = Math.hypot(dx, (next[1] - s.pos[1]) * MAP_RATIO);
    s.pos = next;
    const mix = (a: number, b: number | undefined) => b === undefined ? a : a + (b - a) * e;
    if (beat.prop) {
      const pf = s.prop.from, pt = beat.prop.to, pe = easeInOut(k);
      s.prop.pos = [pf.pos[0] + (pt[0] - pf.pos[0]) * pe, pf.pos[1] + (pt[1] - pf.pos[1]) * pe];
      s.prop.scale = pf.scale + (beat.prop.scale - pf.scale) * pe;
    }
    if (s.pose.ride) {
      // Aboard (or hopping aboard): the cat goes wherever the boat goes.
      const r = ridePoint(), hop = beat.hop ?? 0;
      s.pos = hop ? [f.pos[0] + (r[0] - f.pos[0]) * e, f.pos[1] + (r[1] - f.pos[1]) * e - hop * 4 * e * (1 - e)] : r;
    }
    s.pose.scale = mix(f.scale, beat.scale);
    s.pose.rot = mix(f.rot, beat.rot);
    s.pose.alpha = mix(f.alpha, beat.alpha);
    s.meatSize = mix(f.meat, beat.meat);
    s.moving = walking;
    if (walking) {
      sc.stride += dist / Math.max(.35, s.pose.scale);
      // Shorter paw steps on the steep trunk keep the small cat's gait matched to its travel.
      const stride = beat.cue === "tree-walk" ? .8 : STRIDE;
      s.frame = String(Math.floor(sc.stride / stride) % 4);
      if (!beat.face && Math.abs(dx) > .004 && Math.abs(s.pose.rot) < 1) s.facing = dx < 0 ? -1 : 1;
    }
    placeCat();
    if (k >= 1) {
      sc.i++; sc.t = 0; sc.started = false;
      if (sc.i >= sc.beats.length) { s.scene = null; s.moving = false; sc.done(); return; }
    }
  };

  const cameraTarget = () => {
    const s = sim.current, sz = s.size!;
    const [cx, cy] = s.pos;
    const catX = cx / 100 * sz.W, catY = cy / 100 * sz.H - CAT_WIDTH / 200 * sz.W;
    let fx = catX, fy = catY, anchor = .5;
    if (s.walk) {
      // Look a little ahead along the road, keeping the cat in the lower part of the frame.
      const ahead = pointAt(s.walk.route, Math.min(s.walk.route.total, s.walk.travelled + 16));
      fx = catX + (ahead[0] / 100 * sz.W - catX) * .7;
      fy = catY + (ahead[1] / 100 * sz.H - catY) * .7;
      anchor = .52;
    } else {
      const lm = LANDMARKS[s.scene?.stop ?? s.stage];
      fx = (catX + lm.x / 100 * sz.W) / 2;
      fy = (catY + lm.y / 100 * sz.H) / 2;
      anchor = s.paused ? .46 : .5;
    }
    // Whatever the framing, the cat itself always stays fully in shot (short landscape screens too).
    const half = CAT_WIDTH / 200 * sz.W, feet = cy / 100 * sz.H;
    const keep = (v: number, lo: number, hi: number) => lo > hi ? lo : Math.max(lo, Math.min(hi, v));
    const x = keep(fx - sz.vw / 2, catX + half + 16 - sz.vw, catX - half - 16);
    const y = keep(fy - sz.vh * anchor, feet + Math.min(28, sz.vh * .05) - sz.vh, feet - 2 * half - Math.min(70, sz.vh * .12));
    return clampCam(x, y, sz, s.close ? sz.vh * .28 : 0);
  };
  // In a close-up the camera may look a little past the map's top or bottom, where the picture carries on.
  const clampCam = (x: number, y: number, sz: Size, slack = 0) => ({
    x: sz.W <= sz.vw ? (sz.W - sz.vw) / 2 : Math.max(0, Math.min(sz.W - sz.vw, x)),
    y: sz.H <= sz.vh ? (sz.H - sz.vh) / 2 : Math.max(-slack, Math.min(sz.H - sz.vh + slack, y)),
  });

  const dust = (p: Point) => {
    const host = world.current, sz = sim.current.size;
    if (!host || !sz || reducedMotion()) return;
    const puff = document.createElement("i");
    puff.className = "pixel-dust";
    puff.style.transform = `translate3d(${p[0] / 100 * sz.W}px, ${p[1] / 100 * sz.H}px, 0)`;
    puff.addEventListener("animationend", () => puff.remove(), { once: true });
    host.appendChild(puff);
  };

  const startWalk = (points: Point[], done: () => void) => {
    const route = makeRoute(points);
    const s = sim.current;
    s.pos = route.points[0];
    s.scene = null;
    s.moving = true;
    const duration = reducedMotion() ? .35 : Math.max(1.2, route.total / WALK_SPEED);
    s.walk = { route, elapsed: 0, duration, travelled: 0, lastDust: 0, done };
    setPhase("walking");
  };

  const arrive = (target: number) => {
    const s = sim.current;
    s.walk = null;
    s.moving = false;
    s.pos = landing(target);
    s.facing = LANDMARKS[target].x < s.pos[0] ? -1 : 1;
    s.frame = "1";
    placeCat();
    setMarks(target, []);
    setPhase("reacting");
    closeUp(true);
    runScene(SCENES[target].arrive, target, () => {
      setPhase("settled");
      callback.current();
    });
  };

  // Finish whatever the cat was doing at a stop before it heads off.
  const leave = (stop: number, then: () => void) => {
    setPhase("walking");
    runScene(SCENES[stop].leave, stop, () => { resetPose(); then(); });
  };

  const settleAt = (target: number) => {
    const s = sim.current;
    s.walk = null;
    s.scene = null;
    s.moving = false;
    resetPose();
    s.pos = landing(target);
    s.frame = "1";
    s.facing = LANDMARKS[target].x < s.pos[0] ? -1 : 1;
    placeCat();
    setPhase("settled");
  };

  const walkToStage = (target: number) => startWalk(LEGS[target], () => arrive(target));

  // One loop drives the walk and the camera, with real elapsed time so a slow frame never makes the cat jump.
  useEffect(() => {
    let raf = 0, last = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min(.1, (now - last) / 1000) : 0;
      last = now;
      const s = sim.current, sz = s.size, w = s.walk;
      if (w && !s.paused) {
        w.elapsed += dt;
        const p = Math.min(1, w.elapsed / w.duration);
        const travelled = w.route.total * (reducedMotion() ? p : walkEase(p));
        const next = pointAt(w.route, travelled);
        const dx = next[0] - s.pos[0];
        if (Math.abs(dx) > .02) s.facing = dx < 0 ? -1 : 1;
        s.pos = next;
        w.travelled = travelled;
        s.frame = String(Math.floor(travelled / STRIDE) % 4);
        if (travelled - w.lastDust > DUST_EVERY && p < .96) { w.lastDust = travelled; dust(next); }
        placeCat();
        if (p >= 1) { s.moving = false; w.done(); }
      }
      placeProp(now);
      if (s.scene && !s.paused) stepScene(dt);
      else if (s.pose.ride) { s.pos = ridePoint(); placeCat(); }
      if (sz && world.current) {
        const target = cameraTarget();
        const cam = s.cam;
        if (!cam.ready) { Object.assign(cam, target, { ready: true }); }
        else if (s.intro) {
          const intro = s.intro;
          intro.elapsed += dt;
          const k = easeInOut(Math.max(0, Math.min(1, intro.elapsed / intro.duration)));
          cam.x = intro.from.x + (target.x - intro.from.x) * k;
          cam.y = intro.from.y + (target.y - intro.from.y) * k;
          if (intro.elapsed >= intro.duration || s.walk) s.intro = null;
        } else {
          // Critically damped follow: the camera eases like a dolly, never snaps.
          const stiffness = s.walk ? 3.2 : 2.1;
          const f = 1 - Math.exp(-dt * stiffness);
          cam.x += (target.x - cam.x) * f;
          cam.y += (target.y - cam.y) * f;
        }
        world.current.style.transform = `translate3d(${(-cam.x).toFixed(2)}px, ${(-cam.y).toFixed(2)}px, 0)`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // The loop reads everything through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => { sim.current.timers.forEach(clearTimeout); }, []);

  useLayoutEffect(() => {
    sim.current.size = size;
    if (size && sim.current.cam.ready) Object.assign(sim.current.cam, clampCam(sim.current.cam.x, sim.current.cam.y, size));
    placeCat();
  }, [size]);

  // Opening shot: start on the whole road, then glide down to the cat.
  useEffect(() => {
    if (!loaded || !size) return;
    const s = sim.current;
    if (s.stage === 0 && s.phase === "ready" && !reducedMotion() && size.H > size.vh) {
      const from = clampCam((size.W - size.vw) / 2, 0, size);
      Object.assign(s.cam, from, { ready: true });
      s.intro = { elapsed: -.5, duration: 2.8, from };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  // The card is open while paused. Once it closes on a new stop, the cat wraps up its scene here
  // (out of the hall, off the boat…) and waits on the road; the guest taps the next stop to go on.
  useEffect(() => {
    const s = sim.current;
    s.paused = paused;
    const prev = s.stage;
    if (stage === prev) return;
    s.stage = stage;
    s.timers.forEach(clearTimeout);
    s.timers = [];
    s.walk = null;
    // The landmark being left stays "current" until the cat has finished with it.
    const finished = (then: () => void) => () => { if (sim.current.stage !== stage) return; setShownStage(stage); then(); };
    if (stage === prev + 1 && s.phase === "settled") {
      setPhase("walking");
      s.timers.push(window.setTimeout(() => leave(prev, finished(() => setPhase("ready"))), reducedMotion() ? 0 : 380));
    } else if (stage === prev - 1 && s.phase === "settled") {
      // Going back: wrap up at this stop, then walk the same road in reverse.
      leave(prev, finished(() => startWalk([...LEGS[prev]].reverse(), () => settleAt(stage))));
    } else if (stage < prev) {
      setShownStage(stage);
      settleAt(stage);
    } else {
      setShownStage(stage);
      s.scene = null;
      s.moving = false;
      resetPose();
      s.marks.forEach((_, i) => i >= stage && setMarks(i, []));
      s.pos = stage === 0 ? LEGS[0][0] : landing(stage - 1);
      s.frame = "1";
      placeCat();
      setPhase("ready");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);
  useEffect(() => { sim.current.paused = paused; }, [paused]);

  const active = loaded && !paused && (phase === "ready" || phase === "settled");
  const tap = () => {
    if (!active) return;
    const s = sim.current;
    s.intro = null;
    if (s.phase === "ready") walkToStage(s.stage);
    else callback.current();
  };

  const st = shownStage;
  const styleVars = size ? { width: size.W + "px", height: size.H + "px" } : undefined;
  return <div className="pixel-walk" ref={rootEl} data-loaded={loaded} data-focus={paused}>
    <div className="pixel-map-viewport" ref={viewport}>
      <div className="pixel-tilt">
        <div className="pixel-map-scene" ref={world} style={styleVars} aria-label={t("Countryside wedding journey. Tap the glowing landmark to walk there.", "婚礼旅程地图，点击发光的地标前往下一站。")}>
          {/* The picture runs on past the map's top and bottom, and on wide screens past its sides too. */}
          <picture>
            <source media={WIDE} srcSet={MAP_WIDE} />
            <img className="pixel-terrain" src={MAP_ART} alt="" draggable={false} />
          </picture>
          <Pigeons />
          {[[13, 17], [83, 33], [43, 54], [17, 75], [84, 91], [56, 12]].map(([x, y], i) => <i key={i} className="pixel-pollen" style={{ left: x + "%", top: y + "%", "--delay": -i * 1.7 + "s" } as CSSProperties} />)}
          {stops.map((stop, index) => {
            const lm = LANDMARKS[index];
            const current = index === st;
            const art = ART[stop.key] ?? { layers: [] };
            return <button type="button" className="pixel-landmark" data-stop={index} data-state={current ? "current" : index < st ? "done" : "next"} data-ready={current && active} key={stop.key}
              aria-label={phase === "settled" && current ? t("Open " + stop.title, "查看" + stop.title) : t("Walk to " + stop.title, "前往" + stop.title)} aria-current={current ? "step" : undefined}
              disabled={!current || !active} onClick={tap}
              style={{ left: lm.x + "%", top: lm.y + "%", width: lm.w + "%", aspectRatio: String(lm.ratio), zIndex: 10 + Math.round((lm.y + lm.w / lm.ratio / MAP_RATIO / 2) * 2), "--rise": Math.abs(index - st) } as CSSProperties}>
              {/* Light around the sticker's own outline: this is the one to tap. */}
              {current && active && <img className="pixel-halo" src={"/waypoint-" + stop.key + ".webp"} alt="" draggable={false} />}
              {/* The sticker, with the parts of it that move laid exactly over where they were drawn. */}
              <span className="lm-art">
                <img className="lm-base" src={art.base ? layerSrc(stop.key, "base") : "/waypoint-" + stop.key + ".webp"} data-card={"/waypoint-" + stop.key + ".webp"} alt="" draggable={false} />
                {art.layers.filter((l) => !l.front).map(({ name, box, out }) => <img key={name} className="lm-layer" data-layer={name} data-out={out || undefined} src={layerSrc(stop.key, name)} alt="" draggable={false}
                  style={box ? { left: box[0] * 100 + "%", top: box[1] * 100 + "%", width: (box[2] - box[0]) * 100 + "%", height: (box[3] - box[1]) * 100 + "%" } : undefined} />)}
              </span>
              {current && active && <span className="pixel-destination-glint" aria-hidden="true" />}
            </button>;
          })}
          {/* Bits of landmarks that pass in front of the cat (a doorway, a hull), over the cat but in the same place. */}
          {stops.map((stop, index) => {
            const lm = LANDMARKS[index], front = (ART[stop.key]?.layers ?? []).filter((l) => l.front);
            if (!front.length) return null;
            return <span key={stop.key} className="lm-front" data-state={index === st ? "current" : undefined} aria-hidden="true"
              style={{ left: lm.x + "%", top: lm.y + "%", width: lm.w + "%", aspectRatio: String(lm.ratio), "--rise": Math.abs(index - st) } as CSSProperties}>
              <span className="lm-art">
                {front.map(({ name, box }) => box && <img key={name} className="lm-layer" data-layer={name} src={layerSrc(stop.key, name)} alt="" draggable={false}
                  style={{ left: box[0] * 100 + "%", top: box[1] * 100 + "%", width: (box[2] - box[0]) * 100 + "%", height: (box[3] - box[1]) * 100 + "%" }} />)}
              </span>
            </span>;
          })}
          <i className="pixel-cat-ground" ref={groundEl} aria-hidden="true" style={{ width: CAT_WIDTH * .62 + "%" }} />
          <button type="button" ref={catEl} className="pixel-cat" data-frame="idle"
            aria-label={t("Walk with " + (cat === "toothless" ? "Toothless" : "Coalball"), "和" + (cat === "toothless" ? "无牙" : "煤球") + "一起出发")} disabled={!active} onClick={tap}
            style={{ width: CAT_WIDTH + "%" }}>
            <span className="pixel-cat-pose" ref={poseEl} aria-hidden="true">
              <span className="pixel-cat-body" ref={bodyEl}>
                {poses.map(pose => <img key={pose} data-f={pose} src={`/crayon/${cat}-${pose}.webp`} alt="" draggable={false} />)}
                <span className="pixel-steak" ref={meatEl} aria-hidden="true" />
              </span>
            </span>
          </button>
        </div>
      </div>
    </div>
    {active && phase === "ready" && <p className="pixel-hint" aria-hidden="true">{st === 0 ? c("map.start") : c("map.next", { place: stops[st].title })}</p>}
    {active && phase === "settled" && <p className="pixel-hint" aria-hidden="true">{c("map.again", { place: stops[st].title })}</p>}
    <span role="status" className="pixel-sr-only">{phase === "walking" && st < stage ? t("Leaving " + stops[st].title, "离开" + stops[st].title) : phase === "walking" ? t("Walking to " + stops[st].title, "正在前往" + stops[st].title) : phase === "reacting" || phase === "settled" ? t("Arrived at " + stops[st].title, "到达" + stops[st].title) : t("Next: " + stops[st].title, "下一站：" + stops[st].title)}</span>
  </div>;
}
