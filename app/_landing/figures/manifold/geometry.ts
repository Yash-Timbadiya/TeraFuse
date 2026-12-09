import {
  corners,
  cylinder,
  depthOf,
  haloOf,
  insetPlan,
  joinPaths,
  lineOnTop,
  planOutline,
  ring,
  ringOf,
  ringSeam,
  segment,
  sideRing,
  sideSeam,
  slabOf,
  type Plan,
  type Plane,
} from "@/components/iso/iso-kit";
import { TAPS } from "./model";
import {
  BASE,
  BASE_H,
  FLOOR,
  FOOT_H,
  FULL,
  GLASS,
  GLASS_H,
  GLASS_TOP,
  HEADER,
  HEADER_H,
  HEADER_TOP,
  HEADER_Z,
  NOZZLE_TIP,
  P,
  PLINTH,
  PLINTH_H,
  POST_X,
  WALL,
  at,
  tapX,
} from "./view";

/* Every static path of the filling bench, computed once when the module loads. */

const solid = (plan: Plan, z: number, h: number, steps = 4, bevel = 0) => slabOf(plan, z, h, P, steps, bevel);
const byDepth = (points: Plane[]) => [...points].sort((a, b) => depthOf([a[0], a[1], 0], P) - depthOf([b[0], b[1], 0], P));
const XS = Array.from({ length: TAPS }, (_, index) => tapX(index));

const SCREWS = corners(BASE, 9);

export const BASE_ART = {
  halo: haloOf(BASE, -BASE_H - FOOT_H, BASE_H, P),
  feet: byDepth(corners(BASE, 16)).map(([x, y]) => [cylinder(x, y, 7, -BASE_H - FOOT_H, 1.6, P, 28), cylinder(x, y, 5.4, -BASE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28)]),
  slab: solid(BASE, -BASE_H, BASE_H, 8, 1.6),
  groove: planOutline(insetPlan(BASE, 4.5), 0, P),
  screwRings: joinPaths(SCREWS.map(([x, y]) => ring(x, y, 2.2, 0, P, 16))),
  screws: SCREWS.map(([x, y]) => at([x, y, 0])),
};

/* The tank. The liquid is one full-height solid that rises out of the floor: the live code slides it down and a clip hides what is below. */

const INSIDE = insetPlan(GLASS, WALL);
const FRONT = GLASS.y + GLASS.d;
const SCALE_X = -57;
const LIQUID = solid(INSIDE, FLOOR, FULL, 6);
const GLASS_BODY = solid(GLASS, PLINTH_H, GLASS_H, 6);

export const TANK_ART = {
  plinth: solid(PLINTH, 0, PLINTH_H, 5, 0.6),
  rims: joinPaths([planOutline(GLASS, GLASS_TOP, P, 6), planOutline(INSIDE, GLASS_TOP, P, 6)]),
  floor: planOutline(INSIDE, FLOOR, P, 6),
  liquid: LIQUID,
  /* The silhouette of the full tank's liquid: the window the sliding solid shows through. */
  clip: LIQUID.fill,
  waterline: ringSeam(ringOf(INSIDE, 6), FLOOR, P),
  glass: GLASS_BODY,
  /* The near half of the inner rim: it passes in front of the liquid and the streams. */
  rimFront: ringSeam(ringOf(INSIDE, 6), GLASS_TOP, P),
  /* A scale on the long face: a spine from edge to edge, with a mark at each tenth of the file. */
  spine: segment([SCALE_X, FRONT, PLINTH_H], [SCALE_X, FRONT, GLASS_TOP], P),
  marks: joinPaths([1, 2, 3, 4, 6, 7, 8, 9].map((tenth) => segment([SCALE_X, FRONT, FLOOR + (FULL * tenth) / 10], [SCALE_X + 2.6, FRONT, FLOOR + (FULL * tenth) / 10], P))),
  marksMajor: joinPaths([5, 10].map((tenth) => segment([SCALE_X, FRONT, FLOOR + (FULL * tenth) / 10], [SCALE_X + 5.4, FRONT, FLOOR + (FULL * tenth) / 10], P))),
};

/* The gantry: two posts and the header they carry, with a nozzle under it and a tap on it for each connection. */

const postOf = (x: number) => {
  const post: Plan = { x: x - 4, y: -5, w: 8, d: 10, r: 1.5 };
  const foot: Plan = { x: x - 6.5, y: -7.5, w: 13, d: 15, r: 2 };
  const cap: Plan = { x: x - 6, y: -5, w: 12, d: 10, r: 1 };
  return {
    foot: solid(foot, 0, 2, 3),
    footScrews: [at([x - 4.6, 5.6, 2]), at([x + 4.6, 5.6, 2])],
    post: solid(post, 2, HEADER_Z - 2, 3, 0),
    seams: joinPaths([sideSeam(post, 7, P, 3), sideSeam(post, HEADER_Z - 5, P, 3)]),
    cap: solid(cap, HEADER_TOP, 0.8, 3),
    capScrews: [at([x - 3.6, 0, HEADER_TOP + 0.8]), at([x + 3.6, 0, HEADER_TOP + 0.8])],
  };
};

export const POSTS = { back: postOf(-POST_X), front: postOf(POST_X) };

export const HEADER_ART = {
  body: solid(HEADER, HEADER_Z, HEADER_H, 5, 0.8),
  seam: sideSeam(HEADER, HEADER_Z + 3, P, 5),
  plug: joinPaths([sideRing([HEADER.x + HEADER.w, 0, HEADER_Z + HEADER_H / 2], 3.2, "x", P, 20), sideRing([HEADER.x + HEADER.w, 0, HEADER_Z + HEADER_H / 2], 1.5, "x", P, 12)]),
  nozzles: XS.map((x) => cylinder(x, 0, 2, NOZZLE_TIP, HEADER_Z - NOZZLE_TIP, P, 16)),
  taps: XS.map((x) => ({
    body: cylinder(x, 0, 2.5, HEADER_TOP, 3, P, 18),
    /* The lever lies across the header when the tap is shut and along the flow when it is open. */
    open: lineOnTop([x, -2.1], [x, 2.1], HEADER_TOP + 3, P),
    shut: lineOnTop([x - 2.1, 0], [x + 2.1, 0], HEADER_TOP + 3, P),
  })),
};

/** What the live code needs, as plain numbers, so the kit stays on the server. */
export const STREAMS = {
  tops: XS.map((x) => at([x, 0, NOZZLE_TIP])),
  floors: XS.map((x) => at([x, 0, FLOOR])),
  /** Where x = 0 on the header sits on screen, for turning a pointer into a tap. */
  origin: at([0, 0, NOZZLE_TIP])[0],
};
