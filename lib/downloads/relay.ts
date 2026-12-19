import https from "node:https";
import type { IncomingMessage } from "node:http";
import { ERRNO_BAD_RESPONSE, planDownload, TeraboxError, type DownloadPlan, type Session } from "../terabox";
import { giveBack, grab, leave, shareOf, sit, type Seat } from "./pool";

/**
 * Passes a TeraBox file through to a browser as it downloads.
 *
 * A browser cannot fetch the file itself: TeraBox's fast links only work for
 * its phone app, and its file servers do not allow other websites to read from
 * them. So the server fetches and the browser receives.
 *
 * The file is cut into blocks that are fetched a few at a time over separate
 * connections and handed on in order; the block that is due next goes out as
 * it arrives. Nothing touches the disk, and at most one block per connection
 * waits in memory.
 *
 * What TeraBox gives varies a lot, measured in December 2026 on a free
 * account: one file server sent 900 KB/s and the other one listed for the same
 * file 60 KB/s; and of several connections to the fast one, now and then one
 * crawled. An ordered stream is only as fast as its slowest block, so the
 * relay keeps a note of what each server delivers, sends work to the best one,
 * asks again for a block that is holding everything up, and only widens while
 * that makes the stream faster, up to its share of the server's connections
 * (see pool.ts).
 */

const MIB = 1024 * 1024;
const BLOCK_BYTES = 2 * MIB;
/** Connections a stream starts with. More are added only while they make it faster. */
const STARTING_WIDTH = 2;
const STALLED_MS = 20_000;
const ATTEMPTS = 6;
/** How often a stream looks at its own speed. */
const TICK_MS = 500;
/** A stream runs this long at one width before it judges whether another connection helped. */
const TRIAL_MS = 3_000;
/** Each trial widens by half. By one at a time, the gain past six connections would be too small to tell from noise. */
const WIDEN_BY = 1.5;
/** A wider stream has to be this much faster to be worth its extra connections. */
const WORTH_IT = 1.15;
/** The block that is due next is asked for again when its connection has, for this long, been this many times slower than the best server is known to be. */
const STRAGGLER_AFTER_MS = 2_500;
const STRAGGLER_FACTOR = 3;
const MAX_RESTARTS = 2;
/** Too little to judge a server by: the wait for the first byte would outweigh the bytes. */
const MIN_SAMPLE_BYTES = 256 * 1024;
const SPEED_TTL_MS = 120_000;
/** Blocks a stream delivers before it tries a server it knows nothing about. */
const PROVEN_AFTER = 3;
const PLAN_TTL_MS = 5 * 60_000;
const MAX_PLANS = 2000;
/** Links are asked for again at most this often per stream, however many blocks are refused. */
const REPLAN_EVERY_MS = 15_000;

// The file's bytes are fetched with node:https, not fetch: Next.js wraps fetch
// for its own caching and logging, which is not meant for streams like these.
const agent = new https.Agent({ keepAlive: true, maxSockets: 512, maxFreeSockets: 64 });

type Cached = { plan: Promise<DownloadPlan>; at: number };
const plans = new Map<string, Cached>();

/**
 * Where a file can be fetched from. A video player asks for the same file many
 * times over, one range at a time, so the answer is kept for a few minutes.
 */
export function planFor(session: Session, path: string, fresh = false): Promise<DownloadPlan> {
  const key = `${session.ndus}\n${path}`;
  const known = plans.get(key);
  if (known && !fresh && Date.now() - known.at < PLAN_TTL_MS) return known.plan;

  const plan = planDownload(session, path);
  plans.delete(key);
  plans.set(key, { plan, at: Date.now() });
  if (plans.size > MAX_PLANS) plans.delete(plans.keys().next().value as string);
  plan.catch(() => {
    if (plans.get(key)?.plan === plan) plans.delete(key);
  });
  return plan;
}

/** The link was refused or has run out: a fresh one may work. */
class Refused extends Error {}

function request(url: string, headers: Record<string, string>, signal: AbortSignal, hops = 0): Promise<IncomingMessage> {
  return new Promise<IncomingMessage>((resolve, reject) => {
    const outgoing = https.get(url, { agent, signal, headers }, (response) => {
      const status = response.statusCode ?? 0;
      const location = response.headers.location;
      if (status >= 300 && status < 400 && location && hops < 3 && URL.canParse(location, url)) {
        response.resume();
        const next = new URL(location, url);
        if (next.protocol !== "https:") reject(new Error("redirected off https"));
        else request(next.toString(), headers, signal, hops + 1).then(resolve, reject);
        return;
      }
      resolve(response);
    });
    // Covers a connection that never opens as well as one that goes quiet half way.
    outgoing.setTimeout(STALLED_MS, () => outgoing.destroy(new Error("stalled")));
    outgoing.on("error", reject);
  });
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => (clearTimeout(timer), resolve()), { once: true });
  });
}

// What each file server last delivered per connection, in bytes per second.
// Shared by all streams: a video player's next range starts on the right server.
type Speed = { rate: number; at: number };
const speeds = new Map<string, Speed>();

function speedOf(host: string): number | undefined {
  const speed = speeds.get(host);
  return speed && Date.now() - speed.at < SPEED_TTL_MS ? speed.rate : undefined;
}

function learn(host: string, rate: number): void {
  const before = speedOf(host);
  speeds.delete(host);
  speeds.set(host, { rate: before === undefined ? rate : (before + rate) / 2, at: Date.now() });
  if (speeds.size > 1000) speeds.delete(speeds.keys().next().value as string);
}

type Server = { url: string; host: string };

type Block = {
  start: number;
  /** Last byte, inclusive. */
  stop: number;
  /** Given up to make room for other visitors; its bytes are asked for again later. */
  dropped: boolean;
  /** Received and not yet handed on. */
  pieces: Uint8Array[];
  /** Bytes received so far, handed on or not. A request that is cut short is taken up again from here. */
  got: number;
  done: boolean;
  error?: unknown;
  /** Set while something waits for this block to move. */
  wake?: () => void;
  /** The request in flight: its server, when it began and what the block had then, and how to cut it short. */
  host: string;
  since: number;
  sinceGot: number;
  restart?: () => void;
  restarts: number;
};

/**
 * Bytes `from` to `to` (inclusive) of a file, as a stream. `first` is a plan
 * the caller already has, which also fixes the size the stream must deliver.
 * `who` is the visitor it is for, whose share of the connections it uses.
 * `onEnd` runs once, however the stream ends.
 */
export function relay(
  session: Session | undefined,
  path: string,
  first: DownloadPlan,
  from: number,
  to: number,
  who: string,
  onEnd?: () => void,
  direct?: { connections: number; request: typeof request },
): ReadableStream<Uint8Array> {
  let plan = first;
  let servers: Server[] = [];
  const busy = new Map<string, number>();
  const resting = new Map<string, number>();
  let replanned = 0;
  let replanning: Promise<void> | undefined;
  const halt = new AbortController();
  /** Blocks asked for and not yet handed on in full, in the order they are due. */
  const ahead: Block[] = [];
  let cursor = from;
  let delivered = 0;
  let received = 0;
  let ended = false;

  let seat: Seat | undefined;
  let width = Math.min(STARTING_WIDTH, direct?.connections ?? Infinity);
  /** The width before the trial that is running, to go back to if it was no faster. */
  let narrower = width;
  let settled = false;
  let trialStart = 0;
  let trialBytes = 0;
  let lastRate = 0;

  function adopt(next: DownloadPlan) {
    plan = next;
    servers = next.urls.map((url) => ({ url, host: new URL(url).host }));
  }
  adopt(first);

  function end() {
    if (ended) return;
    ended = true;
    clearInterval(ticker);
    halt.abort();
    if (seat) leave(seat);
    onEnd?.();
  }

  function nudge(block: Block) {
    const wake = block.wake;
    block.wake = undefined;
    wake?.();
  }

  function replan(): Promise<void> {
    if (!session) return Promise.resolve();
    if (replanning) return replanning;
    if (Date.now() - replanned < REPLAN_EVERY_MS) return Promise.resolve();
    replanned = Date.now();
    replanning = planFor(session, path, true)
      .then((fresh) => {
        if (fresh.size !== first.size) {
          throw new TeraboxError("The file changed on TeraBox while it was being sent. Start the download again.", ERRNO_BAD_RESPONSE);
        }
        adopt(fresh);
      })
      .finally(() => {
        replanning = undefined;
      });
    return replanning;
  }

  /** The server to ask next: the one that has been delivering the most per connection. */
  function pick(): Server {
    const now = Date.now();
    const rested = servers.filter((server) => (resting.get(server.host) ?? 0) <= now);
    const pool = rested.length > 0 ? rested : servers;
    let best = pool[0];
    let bestRate = -1;
    let untried: Server | undefined;
    for (const server of pool) {
      const rate = speedOf(server.host);
      if (rate === undefined) untried ??= server;
      else if (rate > bestRate) [best, bestRate] = [server, rate];
    }
    // Nothing is known yet: TeraBox lists the server it prefers first.
    if (bestRate < 0) return pool[0];
    // A server nobody has measured gets one block to show what it can do, once the stream is under way.
    if (untried && delivered >= PROVEN_AFTER && !busy.get(untried.host)) return untried;
    return best;
  }

  /** Asks one server for what the block still lacks and takes the bytes as they come. */
  async function read(block: Block, server: Server, signal: AbortSignal): Promise<void> {
    const response = await (direct?.request ?? request)(server.url, { ...plan.headers, Range: `bytes=${block.start + block.got}-${block.stop}` }, signal);
    const status = response.statusCode ?? 0;
    if (status !== 206) {
      response.resume();
      if (status === 401 || status === 403 || status === 404 || status === 410) throw new Refused(`status ${status}`);
      if (status === 416) throw new TeraboxError("The file changed on TeraBox while it was being sent. Start the download again.", ERRNO_BAD_RESPONSE);
      throw new Error(`status ${status}`);
    }
    const range = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(String(response.headers["content-range"] ?? ""));
    if (!range || Number(range[1]) !== block.start + block.got ||
        (direct && (Number(range[2]) !== block.stop || (response.headers["content-encoding"] ?? "identity") !== "identity"))) {
      response.destroy();
      throw new Error("wrong range");
    }
    if (Number(range[3]) !== first.size) {
      response.destroy();
      throw new TeraboxError("The file changed on TeraBox while it was being sent. Start the download again.", ERRNO_BAD_RESPONSE);
    }
    const size = block.stop - block.start + 1;
    for await (const piece of response as AsyncIterable<Buffer>) {
      const room = size - block.got;
      if (room === 0) break;
      const chunk = piece.length > room ? piece.subarray(0, room) : piece;
      block.pieces.push(chunk);
      block.got += chunk.length;
      received += chunk.length;
      if (trialStart === 0) [trialStart, trialBytes] = [Date.now(), received];
      nudge(block);
    }
    if (block.got !== size) throw new Error("cut short");
  }

  async function fetchBlock(block: Block): Promise<void> {
    let failure: unknown;
    for (let attempt = 0; attempt < ATTEMPTS && !halt.signal.aborted && !block.dropped; ) {
      const server = pick();
      const local = new AbortController();
      const stop = () => local.abort();
      halt.signal.addEventListener("abort", stop, { once: true });
      let restarted = false;
      block.host = server.host;
      block.since = Date.now();
      block.sinceGot = block.got;
      block.restart = () => {
        restarted = true;
        local.abort();
      };
      busy.set(server.host, (busy.get(server.host) ?? 0) + 1);
      try {
        await read(block, server, local.signal);
        const bytes = block.got - block.sinceGot;
        if (bytes >= MIN_SAMPLE_BYTES) learn(server.host, (bytes / Math.max(Date.now() - block.since, 1)) * 1000);
        block.done = true;
        nudge(block);
        return;
      } catch (error) {
        if (error instanceof TeraboxError) throw error;
        // Cut short on purpose, because it was holding the stream up: not a failure, and the next request takes up where this one stopped.
        if (!restarted) {
          failure = error;
          attempt++;
          resting.set(server.host, Date.now() + 5_000);
          if (error instanceof Refused) await replan();
          await sleep(150 * attempt, halt.signal);
        }
      } finally {
        busy.set(server.host, (busy.get(server.host) ?? 1) - 1);
        halt.signal.removeEventListener("abort", stop);
        block.restart = undefined;
      }
    }
    if (halt.signal.aborted || block.dropped) throw new Error("stopped");
    console.error("relay: a block could not be fetched:", failure instanceof Error ? failure.message : failure);
    throw new TeraboxError("TeraBox stopped sending this file. Try the download again.", ERRNO_BAD_RESPONSE);
  }

  function fill() {
    while (!ended && seat && ahead.length < width && cursor <= to && grab(seat)) {
      const block: Block = {
        start: cursor,
        stop: Math.min(cursor + BLOCK_BYTES - 1, to),
        pieces: [],
        got: 0,
        done: false,
        dropped: false,
        host: "",
        since: 0,
        sinceGot: 0,
        restarts: 0,
      };
      cursor = block.stop + 1;
      ahead.push(block);
      fetchBlock(block).catch((error) => {
        block.error = error;
        nudge(block);
      });
    }
  }

  /**
   * Gives up the blocks furthest ahead until the stream is within its share.
   * Waiting for them to be handed on would not do: a browser that has paused
   * its download takes nothing, and would keep the connections from everyone.
   */
  function shrink(share: number) {
    while (ahead.length > share) {
      const last = ahead.pop() as Block;
      last.dropped = true;
      last.pieces = [];
      last.restart?.();
      cursor = last.start;
      giveBack(seat as Seat);
    }
  }

  function tick() {
    if (ended || !seat) return;
    const now = Date.now();
    const share = Math.min(shareOf(seat), direct?.connections ?? Infinity);
    if (width > share) {
      // Somebody else came. What was measured at the old width says nothing now, so start looking again from here.
      width = narrower = share;
      settled = false;
      lastRate = 0;
      if (trialStart > 0) [trialStart, trialBytes] = [now, received];
    }
    shrink(share);

    // The block everything waits for, crawling while a server is known to do far better: ask again for the rest of it.
    const head = ahead[0];
    if (head?.restart && !head.done && head.restarts < MAX_RESTARTS && now - head.since >= STRAGGLER_AFTER_MS) {
      const mine = ((head.got - head.sinceGot) / (now - head.since)) * 1000;
      const usual = Math.max(0, ...servers.map((server) => speedOf(server.host) ?? 0));
      if (usual > mine * STRAGGLER_FACTOR) {
        head.restarts++;
        learn(head.host, mine);
        head.restart();
      }
    }

    // Wider, and kept only if the stream got clearly faster for it.
    if (!settled && trialStart > 0 && now - trialStart >= TRIAL_MS) {
      const rate = (received - trialBytes) / (now - trialStart);
      if (rate === 0) {
        // Nothing is moving, as when the browser has paused: no reason to widen, and nothing to judge.
        lastRate = 0;
      } else if (lastRate === 0 || rate > lastRate * WORTH_IT) {
        narrower = width;
        if (width < share) {
          lastRate = rate;
          width = Math.min(Math.ceil(width * WIDEN_BY), share);
        } else {
          // As wide as allowed. If the share grows, the next trial starts from a fresh measurement.
          lastRate = 0;
        }
      } else {
        width = narrower;
        settled = true;
      }
      [trialStart, trialBytes] = [now, received];
    }
    // Connections others have given back since may be free now.
    fill();
  }

  // Started with the first read, so a stream nobody ever reads leaves nothing running.
  let ticker: ReturnType<typeof setInterval> | undefined;

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (ended) return;
      seat ??= sit(who);
      ticker ??= setInterval(tick, TICK_MS);
      for (;;) {
        fill();
        const head = ahead[0];
        if (!head) {
          controller.close();
          end();
          return;
        }
        if (head.pieces.length > 0) {
          const pieces = head.pieces;
          head.pieces = [];
          controller.enqueue(pieces.length === 1 ? pieces[0] : Buffer.concat(pieces));
          return;
        }
        if (head.error) {
          end();
          controller.error(head.error);
          return;
        }
        if (head.done) {
          ahead.shift();
          giveBack(seat);
          delivered++;
          continue;
        }
        await new Promise<void>((resolve) => {
          head.wake = resolve;
        });
      }
    },
    cancel() {
      end();
    },
  });
}
