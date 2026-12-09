import { boxCorners, fitProjection, iso, screenRise, type Plan, type Point3 } from "@/components/iso/iso-kit";

/* World units are about 1 px of the real thing: x and y on the floor, z up. */

export const WIDTH = 520;
export const HEIGHT = 440;

/** Sixteen pieces stand in four rows of four. */
export const SIDE = 4;
export const CELL = 21;
export const GAP = 5;
const PITCH = CELL + GAP;
const SPAN = SIDE * CELL + (SIDE - 1) * GAP;

/** How tall a piece stands once all of it has arrived. */
export const FULL = 58;

export const GRID: Plan = { x: -SPAN / 2, y: -SPAN / 2, w: SPAN, d: SPAN, r: 0 };
export const TRAY: Plan = { x: -SPAN / 2 - 14, y: -SPAN / 2 - 14, w: SPAN + 28, d: SPAN + 28, r: 15 };
export const TRAY_H = 7;
export const FOOT_H = 3;

/** The floor plan of one piece. Pieces are numbered along x, then along y. */
export const cellOf = (index: number): Plan => ({
  x: GRID.x + (index % SIDE) * PITCH,
  y: GRID.y + Math.floor(index / SIDE) * PITCH,
  w: CELL,
  d: CELL,
  r: 3.5,
});

export const P = fitProjection([...boxCorners(TRAY, -TRAY_H - FOOT_H, 0), ...boxCorners(GRID, 0, FULL)], WIDTH, HEIGHT, { pad: 22 });

export const at = (point: Point3) => iso(point, P);

/** The screen height of one world unit of z. */
export const RISE = screenRise(1, P);
