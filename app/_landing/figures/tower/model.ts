/*
 * The drive tower's model: four free TeraBox accounts, 1 TB each, as the page's
 * other demo data has them (4 TB across 4 accounts). A unit is an account; the
 * tower they stack into is the one drive. No DOM here.
 */

export const UNITS = 4;
/** A free TeraBox account holds 1 TB (1,024 GB). */
export const EACH_TB = 1;
/** How far each unit lifts off when the tower is apart, bottom to top, in world units. */
export const LIFT = [9, 21, 33, 45];
/** A unit counts as seated once it is this close to home, in world units. */
export const SEATED = 0.5;

export const readoutOf = (seated: number) =>
  seated ? `${seated} ${seated === 1 ? "account" : "accounts"} · ${seated * EACH_TB} TB in one drive` : `${UNITS} accounts · ${EACH_TB} TB each`;

const LIFT_AT = 2.4;
const LIFT_GAP = 0.12;
const SEAT_AT = 4.6;
const SEAT_GAP = 0.8;
export const LOOP = 10;

/** The idle tour: whole, then lifted apart from the top, then set back one unit at a time from the bottom. 1 is apart. */
export function tourAt(time: number): number[] {
  const t = time % LOOP;
  return LIFT.map((_, index) => (t >= LIFT_AT + (UNITS - 1 - index) * LIFT_GAP && t < SEAT_AT + index * SEAT_GAP ? 1 : 0));
}

export const allAt = (share: number): number[] => LIFT.map(() => share);
