import { corners, cylinder, depthOf, haloOf, insetPlan, joinPaths, planOutline, slabOf, type Plane } from "@/components/iso/iso-kit";
import { PIECES } from "./model";
import { FOOT_H, FULL, P, TRAY, TRAY_H, cellOf } from "./view";

/* Every static path of the piece tray, computed once when the module loads. */

const depth = ([x, y]: Plane) => depthOf([x, y, 0], P);
const CELLS = Array.from({ length: PIECES }, (_, index) => cellOf(index));

export const TRAY_ART = {
  halo: haloOf(TRAY, -TRAY_H - FOOT_H, TRAY_H, P),
  feet: corners(TRAY, 19)
    .sort((a, b) => depth(a) - depth(b))
    .map(([x, y]) => cylinder(x, y, 6, -TRAY_H - FOOT_H, FOOT_H, P, 24)),
  slab: slabOf(TRAY, -TRAY_H, TRAY_H, P, 8, 1.4),
  groove: planOutline(insetPlan(TRAY, 4.5), 0, P),
  /* Where each piece stands, so an empty tray still shows sixteen places. */
  slots: joinPaths(CELLS.map((cell) => planOutline(cell, 0, P, 4))),
};

/*
 * The pieces, back to front. Each is drawn at its full height: the live code
 * slides it down and a clip the shape of the full piece hides what is below
 * the tray, so a piece appears to grow out of its slot.
 */
export const PIECE_ART = CELLS.map((cell, lane) => ({ lane, cell }))
  .sort((a, b) => depth([a.cell.x + a.cell.w / 2, a.cell.y + a.cell.d / 2]) - depth([b.cell.x + b.cell.w / 2, b.cell.y + b.cell.d / 2]))
  .map(({ lane, cell }) => {
    const body = slabOf(cell, 0, FULL, P, 4);
    return { lane, body, clip: body.fill };
  });
