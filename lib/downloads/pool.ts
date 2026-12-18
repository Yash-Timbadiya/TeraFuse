import { RELAY_CONNECTIONS, RELAY_LIMIT, RELAY_TOTAL } from "../config";

/**
 * Shares the server's connections to TeraBox between the visitors who are
 * downloading: one visitor alone may use them all, two get half each, and a
 * visitor's part is split over that visitor's own files. Shares are worked out
 * afresh each time they are asked for, so they follow people coming and going.
 *
 * Each connection holds one block of a file in memory, so the total is also
 * what keeps the server from running out. A file may always have one
 * connection, which makes RELAY_TOTAL + RELAY_LIMIT the most there can be.
 */
export type Seat = {
  /** Whose download it is. */
  who: string;
  /** Connections, or the blocks they left behind, that this file holds now. */
  held: number;
};

const seats = new Set<Seat>();
let held = 0;

export function sit(who: string): Seat {
  const seat: Seat = { who, held: 0 };
  seats.add(seat);
  return seat;
}

export function leave(seat: Seat): void {
  held -= seat.held;
  seat.held = 0;
  seats.delete(seat);
}

/** The most connections this file may have right now. */
export function shareOf(seat: Seat): number {
  const people = new Set<string>([seat.who]);
  let files = 0;
  for (const other of seats) {
    people.add(other.who);
    if (other.who === seat.who) files++;
  }
  return Math.min(Math.max(Math.floor(RELAY_TOTAL / people.size / Math.max(files, 1)), 1), RELAY_CONNECTIONS);
}

/** Takes one connection, or says no: the file has its share, or all are taken until others have given theirs back. */
export function grab(seat: Seat): boolean {
  if (seat.held > 0 && (seat.held >= shareOf(seat) || held >= RELAY_TOTAL)) return false;
  seat.held++;
  held++;
  return true;
}

export function giveBack(seat: Seat): void {
  if (seat.held === 0) return;
  seat.held--;
  held--;
}

const places = new Map<string, number>();
let taken = 0;
/** One visitor may fill half of the places, so there is always room for somebody else. */
const PLACES_EACH = Math.max(Math.ceil(RELAY_LIMIT / 2), 1);

/**
 * Takes one of the places for files passed through at the same time, or returns
 * null when there is none for this visitor. The function that comes back gives
 * the place up again; calling it twice is harmless.
 */
export function takeRelayPlace(who: string): (() => void) | null {
  const mine = places.get(who) ?? 0;
  if (taken >= RELAY_LIMIT || mine >= PLACES_EACH) return null;
  taken++;
  places.set(who, mine + 1);
  let holding = true;
  return () => {
    if (!holding) return;
    holding = false;
    taken--;
    const left = (places.get(who) ?? 1) - 1;
    if (left > 0) places.set(who, left);
    else places.delete(who);
  };
}
