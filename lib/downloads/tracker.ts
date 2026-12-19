import { createHash, randomBytes } from "node:crypto";
import type { DownloadJob, DownloadState } from "../types";

/**
 * Hosted mode: what the server is passing through to browsers right now, so
 * the site's Downloads page can show progress and speed while the browser
 * saves the file in its own download list.
 *
 * A transfer belongs to the TeraBox account it reads from, and a browser is
 * shown the transfers of the accounts it holds. The list lives in memory only
 * and is gone after a restart of the server.
 */

type Transfer = {
  id: string;
  /** A hash of the account's session: which browsers may see this transfer. */
  owner: string;
  source?: string;
  path: string;
  name: string;
  /** Bytes of the whole file. For a .zip, the files' sizes added up: the archive is a little larger. */
  size: number;
  /** Whether size is exact. */
  exact: boolean;
  /** Bytes the browser had before this request: where a resumed download starts. */
  start: number;
  sent: number;
  state: Extract<DownloadState, "downloading" | "done" | "failed">;
  error?: string;
  addedAt: number;
  finishedAt?: number;
  /** Bytes sent at a few recent moments, for the speed. */
  samples: { at: number; sent: number }[];
  stop?: () => void;
};

const transfers = new Map<string, Transfer>();

/** A finished transfer stays on the list this long, unless it is cleared. */
const KEEP_MS = 6 * 60 * 60 * 1000;
const MAX_PER_OWNER = 100;
const MAX_TOTAL = 5000;
const SAMPLE_EVERY_MS = 500;
/** Speed is the bytes sent over this last stretch. */
const SPEED_WINDOW_MS = 3000;

export function ownerOf(ndus: string): string {
  return createHash("sha256").update(ndus).digest("base64url").slice(0, 22);
}

function tidy(): void {
  const now = Date.now();
  for (const [id, transfer] of transfers) {
    if (transfer.state !== "downloading" && now - (transfer.finishedAt ?? now) > KEEP_MS) transfers.delete(id);
  }
  // Oldest finished ones go first when there are too many.
  const finished = [...transfers.values()].filter((t) => t.state !== "downloading").sort((a, b) => a.addedAt - b.addedAt);
  while (transfers.size > MAX_TOTAL && finished.length > 0) transfers.delete(finished.shift()!.id);
}

function speedOf(transfer: Transfer, now: number): number {
  if (transfer.state !== "downloading") return 0;
  const recent = transfer.samples.filter((sample) => now - sample.at <= SPEED_WINDOW_MS + SAMPLE_EVERY_MS);
  const oldest = recent[0];
  if (!oldest) return 0;
  const seconds = (now - oldest.at) / 1000;
  return seconds > 0.25 ? Math.max(transfer.sent - oldest.sent, 0) / seconds : 0;
}

/**
 * Counts what goes through `body` on its way to a browser and lists it as a
 * transfer. A download the browser resumes, which asks for the rest of the same
 * file, carries on the transfer it stopped in rather than adding another.
 */
export function track(
  body: ReadableStream<Uint8Array>,
  info: { owner: string; path: string; name: string; size: number; exact: boolean; start: number; source?: string },
): ReadableStream<Uint8Array> {
  tidy();
  const now = Date.now();
  const resumed = [...transfers.values()].find(
    (t) => t.owner === info.owner && t.path === info.path && t.name === info.name && t.state === "failed",
  );
  const transfer: Transfer = resumed ?? {
    id: randomBytes(6).toString("base64url"),
    owner: info.owner,
    source: info.source,
    path: info.path,
    name: info.name,
    size: info.size,
    exact: info.exact,
    start: info.start,
    sent: 0,
    state: "downloading",
    addedAt: now,
    samples: [],
  };
  Object.assign(transfer, { size: info.size, exact: info.exact, start: info.start, sent: 0, state: "downloading", samples: [{ at: now, sent: 0 }] });
  delete transfer.error;
  delete transfer.finishedAt;
  transfers.set(transfer.id, transfer);

  const own = [...transfers.values()].filter((t) => t.owner === info.owner && t.state !== "downloading");
  own.sort((a, b) => a.addedAt - b.addedAt);
  while (own.length > MAX_PER_OWNER) transfers.delete(own.shift()!.id);

  const reader = body.getReader();
  let over = false;

  function finish(state: "done" | "failed", error?: string) {
    if (over) return;
    over = true;
    transfer.state = state;
    transfer.error = error;
    transfer.finishedAt = Date.now();
    transfer.stop = undefined;
    if (state === "done" && !transfer.exact) transfer.size = transfer.start + transfer.sent;
  }

  return new ReadableStream<Uint8Array>({
    start(controller) {
      transfer.stop = () => {
        finish("failed", "Stopped from this site.");
        controller.error(new Error("stopped"));
        reader.cancel().catch(() => {});
      };
    },
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (over) return;
        if (done) {
          finish("done");
          controller.close();
          return;
        }
        transfer.sent += value.byteLength;
        const at = Date.now();
        const last = transfer.samples.at(-1);
        if (!last || at - last.at >= SAMPLE_EVERY_MS) {
          transfer.samples.push({ at, sent: transfer.sent });
          if (transfer.samples.length > 20) transfer.samples.shift();
        }
        controller.enqueue(value);
      } catch (error) {
        finish("failed", error instanceof Error && error.message ? error.message : "TeraBox stopped sending the file.");
        controller.error(error);
      }
    },
    cancel(reason) {
      finish("failed", "Stopped before it finished. Your browser's download list can try it again.");
      return reader.cancel(reason);
    },
  });
}

/** The transfers of these accounts, as download-list rows. `owners` maps an owner hash to the account's id in this browser. */
export function transfersOf(owners: Map<string, string>): DownloadJob[] {
  tidy();
  const now = Date.now();
  const jobs: DownloadJob[] = [];
  for (const transfer of transfers.values()) {
    const accountId = owners.get(transfer.owner);
    if (!accountId) continue;
    const received = transfer.start + transfer.sent;
    jobs.push({
      id: transfer.id,
      accountId,
      path: transfer.path,
      source: transfer.source,
      name: transfer.name,
      size: Math.max(transfer.size, transfer.state === "done" ? received : 0),
      target: "",
      state: transfer.state,
      received,
      speed: speedOf(transfer, now),
      // The relay widens and narrows as it goes; a count here would only be a guess.
      connections: 0,
      servers: 0,
      error: transfer.error,
      addedAt: transfer.addedAt,
      finishedAt: transfer.finishedAt,
    });
  }
  return jobs;
}

/** Stops a running transfer (the browser's download fails) or takes a finished one off the list. */
export function dropTransfer(owners: Map<string, string>, id: string): boolean {
  const transfer = transfers.get(id);
  if (!transfer || !owners.has(transfer.owner)) return false;
  transfer.stop?.();
  transfers.delete(id);
  return true;
}

export function clearFinishedTransfers(owners: Map<string, string>): void {
  for (const [id, transfer] of transfers) {
    if (owners.has(transfer.owner) && transfer.state !== "downloading") transfers.delete(id);
  }
}
