/*
 * The filling bench's model. Every number is from the README's measured test
 * (December 2026, two free accounts, a line that carries about 10 MB/s):
 * a link asked for the way the phone app asks gives about 1 MB/s for each
 * connection, and a 647 MB file took 71 seconds over 16 of them. No DOM here.
 */

export const TAPS = 16;
export const FILE_MB = 647;
export const MEASURED_SECONDS = 71;
/** About what one connection carries, in MB/s. */
export const PER_CONNECTION = 1;
/** What the line let through in the test: 647 MB in 71 s, about 9.1 MB/s. */
export const LINE = FILE_MB / MEASURED_SECONDS;
/** The clock runs this many times faster than the real download, and the caption says so. */
export const PLAYBACK = 12;
/** Where the tank stands before the clock starts, and under reduced motion. */
export const REST_LEVEL = 0.55;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export const connectionsOf = (position: number) => clamp(Math.round(position), 1, TAPS);

/** Connections add up until the line is full; past that, more of them add nothing. */
export const speedOf = (connections: number) => Math.min(connections * PER_CONNECTION, LINE);

/** What each open tap carries, as a share of a full one: they thin out once the line is the limit. */
export const shareOf = (connections: number) => speedOf(connections) / (connections * PER_CONNECTION);

export const secondsFor = (connections: number) => FILE_MB / speedOf(connections);

export function durationText(seconds: number) {
  const whole = Math.round(seconds);
  if (whole < 60) return `${whole} s`;
  const rest = whole % 60;
  return rest ? `${Math.floor(whole / 60)} min ${rest} s` : `${Math.floor(whole / 60)} min`;
}

const named = (connections: number) => `${connections} ${connections === 1 ? "connection" : "connections"}`;

/** While the tank fills. */
export const fillingText = (connections: number, level: number) =>
  `${named(connections)} · ${speedOf(connections).toFixed(1)} MB/s · ${Math.round(clamp(level, 0, 1) * FILE_MB)} of ${FILE_MB} MB`;

/** Once it is full, and for a figure that stands still. */
export const doneText = (connections: number) => `${named(connections)} · ${FILE_MB} MB in ${durationText(secondsFor(connections))}`;

export const spokenOf = (connections: number) =>
  `${named(connections)}, about ${speedOf(connections).toFixed(1)} megabytes a second, ${FILE_MB} megabytes in ${durationText(secondsFor(connections))}`;

export const LOOP = 16;

/** The idle tour: one whole file at 16, then 1, 4 and 9 connections, and back. */
export function tourAt(time: number) {
  const t = time % LOOP;
  if (t < 6.6) return 16;
  if (t < 9.4) return 1;
  if (t < 11.6) return 4;
  if (t < 13.8) return 9;
  return 16;
}
