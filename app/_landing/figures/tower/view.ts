import { boxCorners, fitProjection, iso, screenRise, type Plan, type Point3 } from "@/components/iso/iso-kit";
import { LIFT, UNITS } from "./model";

/* World units are about 1 px of the real thing: x and y on the floor, z up. */

export const WIDTH = 520;
export const HEIGHT = 440;

export const BASE: Plan = { x: -54, y: -54, w: 108, d: 108, r: 14 };
export const BASE_H = 7;
export const FOOT_H = 3;

/** One drive unit, and the short neck it stands on. */
export const UNIT: Plan = { x: -44, y: -44, w: 88, d: 88, r: 11 };
export const UNIT_H = 17;
export const NECK = 1.6;
export const unitZ = (index: number) => NECK + index * (UNIT_H + NECK);
export const TOP = unitZ(UNITS - 1) + UNIT_H;

/** Fitted to the tower taken apart, so nothing leaves the frame when it lifts. */
export const P = fitProjection([...boxCorners(BASE, -BASE_H - FOOT_H, 0), ...boxCorners(UNIT, 0, TOP + LIFT[UNITS - 1] + 2)], WIDTH, HEIGHT, { pad: 22 });

export const at = (point: Point3) => iso(point, P);

/** Screen height of one world unit of z, for the live code to lift things without the kit. */
export const RISE = screenRise(1, P);
