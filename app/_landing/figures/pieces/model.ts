/*
 * The piece tray's model. The numbers are the README's measured test
 * (December 2026): a 647 MB file in 71 seconds over 16 connections, one piece
 * of the file for each connection. No DOM here.
 */

export const PIECES = 16;
export const FILE_MB = 647;
export const SECONDS = 71;
/** The clock runs this many times faster than the real download. */
export const PLAYBACK = 6;
/** Where the run stands before the clock starts, and under reduced motion. */
export const START = SECONDS * 0.55;

/*
 * How far each connection runs ahead of or behind the average, as two waves.
 * Each column sums to zero, so the pieces add up to the measured total at every
 * moment, and the waves are small enough that no piece ever goes backwards.
 */
const LEAD = [0.1, -0.08, 0.04, -0.11, 0.07, -0.03, 0.12, -0.06, -0.09, 0.05, -0.02, 0.11, -0.1, 0.03, 0.08, -0.11];
const SWAY = [-0.04, 0.05, 0.06, -0.03, -0.05, 0.04, -0.02, 0.06, 0.03, -0.06, 0.05, -0.04, 0.02, -0.05, -0.03, 0.01];

const shareAt = (seconds: number) => Math.min(Math.max(seconds / SECONDS, 0), 1);

/** How much of each piece has arrived, 0 to 1, `seconds` into the real download. */
export function piecesAt(seconds: number): number[] {
  const u = shareAt(seconds);
  return LEAD.map((lead, index) => Math.min(1, Math.max(0, u + lead * Math.sin(Math.PI * u) + SWAY[index] * Math.sin(2 * Math.PI * u))));
}

const percentAt = (seconds: number) => Math.floor(shareAt(seconds) * 100);
const megabytesAt = (seconds: number) => Math.round(shareAt(seconds) * FILE_MB);

export const runningText = (seconds: number) => `${PIECES} pieces · ${percentAt(seconds)}% · ${Math.ceil(SECONDS - Math.min(seconds, SECONDS))} s left`;

export const pausedText = (seconds: number) => `Paused at ${percentAt(seconds)}% · ${megabytesAt(seconds)} of ${FILE_MB} MB`;

export const DONE_TEXT = `${PIECES} pieces · one ${FILE_MB} MB file in ${SECONDS} s`;
