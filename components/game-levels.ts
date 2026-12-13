// The wedding walk: route geometry between the stops and the world coordinates of the 3D map.

export type Point = { x: number; y: number };
export type CatId = "bride" | "groom";

// Trail segments between stops, drawn in a 1000×1000 viewBox (so 1 % of the board = 10 units).
export const route = [
  "M51 751 Q70 734 110 675",
  "M110 675 C183 675 167 482 270 435",
  "M270 435 C307 465 286 672 410 710",
  "M410 710 C481 721 470 450 560 430",
  "M560 430 C657 425 626 665 735 694",
  "M735 694 C824 718 837 465 906 449",
] as const;

export function pointOnRoute(stage: number, t: number): Point {
  const n = (route[stage].match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  const u = 1 - t;
  let x: number, y: number;
  if (n.length === 6) {
    x = u * u * n[0] + 2 * u * t * n[2] + t * t * n[4];
    y = u * u * n[1] + 2 * u * t * n[3] + t * t * n[5];
  } else {
    x = u ** 3 * n[0] + 3 * u * u * t * n[2] + 3 * u * t * t * n[4] + t ** 3 * n[6];
    y = u ** 3 * n[1] + 3 * u * u * t * n[3] + 3 * u * t * t * n[5] + t ** 3 * n[7];
  }
  return { x: x / 10, y: y / 10 };
}

export const clampY = (y: number) => Math.min(86, Math.max(19, y));

// The 3D world lies flat on the x/z plane: 1 unit = 1 % of the map's width, and the map is 75 % as deep as it is wide.
export type Vec = { x: number; z: number };
export const DEPTH = .75;
export const toWorld = (p: Point): Vec => ({ x: p.x, z: p.y * DEPTH });

// Kinds of things the 3D world can draw (the walk itself uses none of them).
export type HazardKind = "yarn" | "crab" | "pigeon" | "robot" | "seal" | "boss";
export type PowerKind = "speed" | "shield" | "bouquet";

// Walking speed of each cat, in map units per second.
export const cats = {
  bride: { speed: 16 },
  groom: { speed: 16 },
} as const;
