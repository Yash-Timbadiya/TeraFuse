import { axisVector, boxCorners, fitProjection, iso, screenRise, type Plan, type Point3 } from "@/components/iso/iso-kit";
import { TAPS } from "./model";

/* World units are about 1 px of the real thing: x and y on the floor, z up. */

export const WIDTH = 600;
export const HEIGHT = 420;
/** Turned so the long side of the tank, with its scale, faces the reader. */
export const AZIMUTH = 57;

export const BASE: Plan = { x: -106, y: -30, w: 212, d: 60, r: 9 };
export const BASE_H = 8;
export const FOOT_H = 5;

/** The tank: a glass trough on a plinth. One tank is one file. */
export const PLINTH: Plan = { x: -76, y: -19, w: 152, d: 38, r: 5 };
export const PLINTH_H = 4;
export const GLASS: Plan = { x: -72, y: -16, w: 144, d: 32, r: 6 };
export const GLASS_H = 42;
export const GLASS_TOP = PLINTH_H + GLASS_H;
export const WALL = 1.6;
/** Inside floor of the glass, and how far the liquid rises above it when the file is whole. */
export const FLOOR = PLINTH_H + 1.2;
export const FULL = 36;

/** Sixteen taps along the header, one for each connection. */
export const PITCH = 8.5;
export const tapX = (index: number) => (index - (TAPS - 1) / 2) * PITCH;

export const POST_X = 88;
export const HEADER: Plan = { x: -97, y: -6, w: 194, d: 12, r: 3 };
export const HEADER_Z = 60;
export const HEADER_H = 11;
export const HEADER_TOP = HEADER_Z + HEADER_H;
export const NOZZLE_TIP = 54;

export const P = fitProjection(
  [...boxCorners(BASE, -BASE_H - FOOT_H, 0), ...boxCorners(HEADER, HEADER_Z, HEADER_TOP + 5)],
  WIDTH,
  HEIGHT,
  { pad: 22, azimuth: AZIMUTH },
);

export const at = (point: Point3) => iso(point, P);

/** The screen x of one world unit along the header, and the screen height of one unit of z. */
export const EX = axisVector(P, [1, 0, 0]);
export const RISE = screenRise(1, P);
