import {
  corners,
  cylinder,
  depthOf,
  haloOf,
  insetPlan,
  joinPaths,
  onTop,
  pathOf,
  planOutline,
  ring,
  segment,
  sideRing,
  sideSeam,
  slabOf,
  type Flat,
  type Plan,
  type Plane,
} from "@/components/iso/iso-kit";
import { UNITS } from "./model";
import { BASE, BASE_H, FOOT_H, NECK, P, UNIT, UNIT_H, at, unitZ } from "./view";

/* Every static path of the tower, computed once when the module loads. Units are built seated; the live code lifts them. */

const solid = (plan: Plan, z: number, h: number, steps = 6, bevel = 0) => slabOf(plan, z, h, P, steps, bevel);
const byDepth = (points: Plane[]) => [...points].sort((a, b) => depthOf([a[0], a[1], 0], P) - depthOf([b[0], b[1], 0], P));
/** A closed rectangle on a face that looks along +x, and one on a face that looks along +y. */
const onFaceX = (x: number, y0: number, y1: number, z0: number, z1: number) => pathOf([at([x, y0, z0]), at([x, y1, z0]), at([x, y1, z1]), at([x, y0, z1])], true);
const onFaceY = (y: number, x0: number, x1: number, z0: number, z1: number) => pathOf([at([x0, y, z0]), at([x1, y, z0]), at([x1, y, z1]), at([x0, y, z1])], true);

const FRONT_X = UNIT.x + UNIT.w;
const FRONT_Y = UNIT.y + UNIT.d;

export const BASE_ART = {
  halo: haloOf(BASE, -BASE_H - FOOT_H, BASE_H, P),
  feet: byDepth(corners(BASE, 17)).map(([x, y]) => cylinder(x, y, 6, -BASE_H - FOOT_H, FOOT_H, P, 24)),
  slab: solid(BASE, -BASE_H, BASE_H, 8, 1.4),
  groove: planOutline(insetPlan(BASE, 4.2), 0, P),
  /* The one port, on the base: whatever is stacked above leaves here as a single drive. */
  portRim: sideRing([0, BASE.y + BASE.d, -BASE_H / 2], 2.3, "y", P, 18),
  port: [at([0, BASE.y + BASE.d, -BASE_H / 2])],
};

function unitOf(index: number) {
  const z = unitZ(index);
  const top = z + UNIT_H;
  const lamp: [number, number, number] = [25, FRONT_Y, z + UNIT_H / 2];
  return {
    neck: solid(insetPlan(UNIT, 4), z - NECK, NECK, 6),
    body: solid(UNIT, z, UNIT_H, 6, 1.2),
    seam: sideSeam(UNIT, z + UNIT_H - 3.6, P, 6),
    /* Lit side: three vents, one pip for each account so far, and the lamp. */
    vents: joinPaths([0, 1, 2].map((row) => onFaceY(FRONT_Y, -30, -11, z + 4 + row * 3.4, z + 5.6 + row * 3.4))),
    pips: Array.from({ length: index + 1 }, (_, pip): Flat => at([-2 + pip * 3.4, FRONT_Y, z + UNIT_H / 2])),
    lampSeat: sideRing(lamp, 2.3, "y", P, 18),
    lamp: at(lamp),
    /* Shaded side: a label holder with two printed lines, and a finger pull. */
    holder: onFaceX(FRONT_X, -24, 4, z + 4.6, z + 12.4),
    rules: joinPaths([segment([FRONT_X, -20, z + 10], [FRONT_X, -4, z + 10], P), segment([FRONT_X, -20, z + 7.2], [FRONT_X, -10, z + 7.2], P)]),
    pull: onFaceX(FRONT_X, 16, 30, z + 7.2, z + 9.8),
    /* On top: a locating ring and four pins, seen when the unit above lifts off. */
    lid: planOutline(insetPlan(UNIT, 5), top, P, 6),
    seat: ring(0, 0, 10, top, P, 36),
    pins: corners(UNIT, 13).map(([x, y]) => at([x, y, top])),
  };
}

export const UNIT_ART = Array.from({ length: UNITS }, (_, index) => unitOf(index));

/* The top unit carries the gauge: a ring in four parts, one lit for each account that is seated. */

const RING_R = 24;
const RING_TOP = unitZ(UNITS - 1) + UNIT_H;
const arc = (from: number, to: number, radius: number) =>
  onTop(
    Array.from({ length: 19 }, (_, step): Plane => {
      const angle = ((from + ((to - from) * step) / 18) * Math.PI) / 180;
      return [radius * Math.sin(angle), -radius * Math.cos(angle)];
    }),
    RING_TOP,
    P,
  );

export const GAUGE_ART = {
  /* Clockwise from the corner that faces away, so the last part to light is the one nearest the reader. */
  parts: Array.from({ length: UNITS }, (_, part) => arc(-45 + part * 90 + 9, -45 + (part + 1) * 90 - 9, RING_R)),
  track: joinPaths([ring(0, 0, RING_R + 4.4, RING_TOP, P, 64), ring(0, 0, RING_R - 4.4, RING_TOP, P, 56)]),
  hub: ring(0, 0, 4, RING_TOP, P, 20),
  dot: [at([0, 0, RING_TOP])],
};
