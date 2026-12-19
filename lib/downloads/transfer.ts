import { promises as fs } from "node:fs";
import type { FileHandle } from "node:fs/promises";
import http from "node:http";
import type { IncomingMessage } from "node:http";
import https from "node:https";
import path from "node:path";
import { TeraboxError, type DownloadPlan } from "../terabox";

/**
 * Downloads one file over many connections at once.
 *
 * The file is cut into blocks. Each connection takes the next block nobody has,
 * asks a file server for exactly those bytes and writes them at their place in
 * the file. TeraBox lists several file servers per file, and each connection
 * picks the one that is currently giving the most per connection, so the work
 * drifts to the fast server without leaving the others unused. TeraBox limits
 * each connection (about 1 MB/s on a free account), which is why more
 * connections means more speed, up to what the line carries.
 *
 * Bytes go to "<name>.part" with a small "<name>.part.json" beside it that
 * records how much of each block has arrived. Stopping keeps both, and the next
 * run for the same file carries on from there.
 *
 * A pasted link's server may ignore byte ranges and send the whole file
 * whatever is asked (the plan then says `ranges: false`). Such a file is
 * fetched in one stream instead; everything else about it works the same.
 *
 * The file's bytes are fetched with node:http(s), not fetch: Next.js wraps fetch
 * for its own caching and logging, which is not meant for thousands of
 * requests that outlive the page request that started them.
 */

const MIB = 1024 * 1024;
/** Big enough that a request is worth its round trip, small enough that a slow connection cannot hold the end of a file for long. */
const MAX_BLOCK_BYTES = 4 * MIB;
const MIN_BLOCK_BYTES = MIB;
/** Blocks planned per connection, so a fast connection always has more to take. */
const BLOCKS_PER_CONNECTION = 4;

/** A connection that receives nothing for this long is closed and its block asked for again. */
const STALLED_MS = 30_000;
/** No byte on any connection for this long ends the download as failed. */
const GIVE_UP_MS = 120_000;
/** How often progress is written to disk. */
const SAVE_EVERY_MS = 3_000;
/** Links are asked for again at most this often, however many connections are refused. */
const REPLAN_EVERY_MS = 20_000;
/** A server left unused this long is measured afresh rather than judged on old figures. */
const FORGET_AFTER_MS = 30_000;
/** Kept free on the drive beyond the file itself. */
const SPARE_DISK_BYTES = 64 * MIB;

/** Thrown for problems the person can act on; the message is shown as it is. */
export class TransferError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TransferError";
  }
}

/** A failure of one request. The block goes back in the queue and is tried again. */
class Retry extends Error {}

type Block = { start: number; end: number; got: number };

type Server = {
  host: string;
  url: string;
  /** Connections fetching from it now. */
  active: number;
  /** Bytes per second, smoothed. */
  rate: number;
  /** Bytes since the last one-second tick. */
  fresh: number;
  /** Ticks it has been measured for. Until a few have passed it is treated as untested. */
  measured: number;
  idleSince: number;
  /** Not asked again before this time, after it turned requests away. */
  restUntil: number;
  refusals: number;
};

type Saved = { size: number; blockSize: number; got: number[] };

export type TransferOptions = {
  /** Final path of the file. */
  target: string;
  /** Connections to run at once. */
  connections: number;
  /** Asks TeraBox where the file is. Called again when links expire. */
  plan: () => Promise<DownloadPlan>;
  /** Aborting stops the transfer and keeps what was received. */
  signal: AbortSignal;
};

export function partPath(target: string): string {
  return `${target}.part`;
}

export function progressPath(target: string): string {
  return `${target}.part.json`;
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    }
    signal.addEventListener("abort", done, { once: true });
  });
}

/** "film.mkv" → "film (1).mkv", for when the name is taken. */
async function freeName(target: string): Promise<string> {
  const { dir, name, ext } = path.parse(target);
  for (let n = 0; n < 1000; n++) {
    const candidate = n === 0 ? target : path.join(dir, `${name} (${n})${ext}`);
    try {
      await fs.access(candidate);
    } catch {
      return candidate;
    }
  }
  throw new TransferError(`Too many files are already named ${path.basename(target)} in that folder.`);
}

export class Transfer {
  /** Bytes on disk so far. */
  received = 0;
  /** Bytes per second over the last few seconds. */
  speed = 0;
  /** Connections open right now. */
  connections = 0;
  /** Known once TeraBox has been asked; 0 before. */
  size = 0;

  private plan!: DownloadPlan;
  private servers: Server[] = [];
  private queue: Block[] = [];
  private blocks: Block[] = [];
  private blockSize = MAX_BLOCK_BYTES;
  private file!: FileHandle;
  private agents!: { http: http.Agent; https: https.Agent };
  private failure: Error | null = null;
  private readonly halt = new AbortController();
  private lastByteAt = 0;
  private freshBytes = 0;
  private recent: number[] = [];
  private replanning: Promise<void> | null = null;
  private replannedAt = 0;
  private dirty = false;

  constructor(private readonly options: TransferOptions) {}

  /** File servers that have a connection open. */
  get serversInUse(): number {
    return this.servers.filter((server) => server.active > 0).length;
  }

  /** Runs to the end and returns where the file was saved. Rejects if stopped or failed; what arrived is kept. */
  async run(): Promise<string> {
    const { target, signal } = this.options;
    if (signal.aborted) throw new Error("stopped");
    const stop = () => this.halt.abort();
    signal.addEventListener("abort", stop, { once: true });

    try {
      this.plan = await this.options.plan();
      this.size = this.plan.size;
      this.setServers(this.plan.urls);
      if (signal.aborted) throw new Error("stopped");

      await fs.mkdir(path.dirname(target), { recursive: true });
      await this.open();
      try {
        await this.checkFreeSpace();
        if (this.queue.length > 0) await this.download();
        await this.file.sync().catch(() => undefined);
      } catch (error) {
        await this.save().catch(() => undefined);
        throw error;
      } finally {
        await this.file.close().catch(() => undefined);
        this.agents?.http.destroy();
        this.agents?.https.destroy();
      }

      const final = await freeName(target);
      await fs.rename(partPath(target), final);
      await fs.rm(progressPath(target), { force: true });
      return final;
    } finally {
      signal.removeEventListener("abort", stop);
    }
  }

  private setServers(urls: string[]): void {
    const known = new Map(this.servers.map((server) => [server.host, server]));
    this.servers = urls.map((url) => {
      const host = new URL(url).host;
      // The same object is kept, because open connections count themselves in and out of it.
      const server = known.get(host);
      if (server) return Object.assign(server, { url, restUntil: 0, refusals: 0 });
      return { host, url, active: 0, rate: 0, fresh: 0, measured: 0, idleSince: 0, restUntil: 0, refusals: 0 };
    });
  }

  /** Opens the part file, picking up earlier progress when it belongs to this same file. */
  private async open(): Promise<void> {
    const { target, connections } = this.options;
    const size = this.size;
    // Without byte ranges the file can only be fetched whole, so it is not resumed mid-way: one block, from the start.
    const whole = this.plan.ranges === false;
    let saved: Saved | null = null;
    if (!whole) {
      try {
        const parsed = JSON.parse(await fs.readFile(progressPath(target), "utf8")) as Saved;
        const partSize = (await fs.stat(partPath(target))).size;
        const count = Math.ceil(size / parsed.blockSize);
        if (
          parsed.size === size &&
          Number.isInteger(parsed.blockSize) &&
          parsed.blockSize > 0 &&
          Array.isArray(parsed.got) &&
          parsed.got.length === count &&
          partSize <= size
        ) {
          saved = parsed;
        }
      } catch {
        // No earlier progress, or it cannot be read: start from the first byte.
      }
    }

    const wanted = Math.ceil(size / (Math.max(connections, 1) * BLOCKS_PER_CONNECTION));
    this.blockSize = whole ? Math.max(size, 1) : (saved?.blockSize ?? Math.min(Math.max(wanted, MIN_BLOCK_BYTES), MAX_BLOCK_BYTES));
    this.blocks = [];
    for (let start = 0, index = 0; start < size; start += this.blockSize, index++) {
      const end = Math.min(start + this.blockSize, size);
      const got = Math.min(Math.max(Number(saved?.got[index]) || 0, 0), end - start);
      this.blocks.push({ start, end, got });
    }
    this.received = this.blocks.reduce((sum, block) => sum + block.got, 0);
    // Lowest offsets first: the file then grows from the front, which Windows writes without first filling gaps with zeros.
    this.queue = this.blocks.filter((block) => block.got < block.end - block.start);

    this.file = await fs.open(partPath(target), saved ? "r+" : "w+");
  }

  private async checkFreeSpace(): Promise<void> {
    const needed = this.size - this.received;
    try {
      const disk = await fs.statfs(path.dirname(this.options.target));
      const free = Number(disk.bavail) * Number(disk.bsize);
      if (free < needed + SPARE_DISK_BYTES) {
        const gb = (bytes: number) => `${(bytes / 1024 ** 3).toFixed(1)} GB`;
        throw new TransferError(
          `Not enough free space on the drive: ${gb(needed)} is still to come and ${gb(free)} is free. Free some space, or change the download folder, then resume.`,
        );
      }
    } catch (error) {
      if (error instanceof TransferError) throw error;
      // Free space cannot be read on every kind of drive; the write itself will say if it is full.
    }
  }

  private async download(): Promise<void> {
    const whole = this.plan.ranges === false;
    // One stream is all a server that ignores byte ranges can give; otherwise every connection takes blocks.
    const count = whole ? 1 : Math.max(1, Math.min(this.options.connections, this.queue.length));
    this.agents = {
      http: new http.Agent({ keepAlive: true, maxSockets: count, maxFreeSockets: count }),
      https: new https.Agent({ keepAlive: true, maxSockets: count, maxFreeSockets: count }),
    };
    this.lastByteAt = Date.now();

    let sinceSave = 0;
    const ticker = setInterval(() => {
      this.tick();
      sinceSave += 1000;
      if (sinceSave >= SAVE_EVERY_MS) {
        sinceSave = 0;
        void this.save().catch(() => undefined);
      }
    }, 1000);

    try {
      await Promise.all(Array.from({ length: count }, () => this.worker(whole)));
    } finally {
      clearInterval(ticker);
      this.speed = 0;
    }
    if (this.failure) throw this.failure;
    if (this.options.signal.aborted) throw new Error("stopped");
    const missing = this.blocks.some((block) => block.got < block.end - block.start);
    if (missing) throw new TransferError("The download ended before the whole file had arrived. Resume to fetch the rest.");
    await this.save();
  }

  /** Once a second: speeds, and whether anything is still arriving. */
  private tick(): void {
    const now = Date.now();
    for (const server of this.servers) {
      if (server.active > 0 || server.fresh > 0) {
        server.rate = server.measured === 0 ? server.fresh : server.rate * 0.6 + server.fresh * 0.4;
        server.measured++;
      }
      server.fresh = 0;
    }
    this.recent.push(this.freshBytes);
    this.freshBytes = 0;
    if (this.recent.length > 5) this.recent.shift();
    this.speed = this.recent.reduce((sum, bytes) => sum + bytes, 0) / this.recent.length;

    if (now - this.lastByteAt > GIVE_UP_MS) {
      this.fail(new TransferError(`${this.origin} sent nothing for two minutes. Resume to try again.`));
    }
  }

  private fail(error: Error): void {
    this.failure ??= error;
    this.halt.abort();
  }

  private get stopped(): boolean {
    return this.halt.signal.aborted;
  }

  private async save(): Promise<void> {
    if (!this.dirty) return;
    this.dirty = false;
    // Data first, then the note that says it is there.
    await this.file.datasync().catch(() => undefined);
    const saved: Saved = { size: this.size, blockSize: this.blockSize, got: this.blocks.map((block) => block.got) };
    await fs.writeFile(progressPath(this.options.target), JSON.stringify(saved));
  }

  private async worker(whole: boolean): Promise<void> {
    let misses = 0;
    while (!this.stopped) {
      const block = this.queue.shift();
      if (!block) return;
      try {
        if (whole) await this.fetchWhole(block);
        else await this.fetchBlock(block);
        misses = 0;
      } catch (error) {
        // A whole-file stream that broke starts again from the first byte, and its figures go back with it.
        if (whole && block.got > 0) {
          this.received -= block.got;
          block.got = 0;
          this.dirty = true;
        }
        this.queue.unshift(block);
        if (this.stopped) return;
        if (!(error instanceof Retry)) {
          this.fail(error instanceof Error ? error : new Error(String(error)));
          return;
        }
        misses++;
        await sleep(Math.min(500 * 2 ** misses, 8000), this.halt.signal);
      }
    }
  }

  /**
   * The server to ask next: the one giving the most per connection. At the
   * start nothing has been measured, so connections are shared out evenly.
   * Later, a server nobody is using is tried again with a single connection
   * and judged once it has been measured for a few seconds.
   *
   * The connection is counted on the server before this returns, so that
   * connections choosing at the same moment see each other's choice.
   */
  private async claimServer(): Promise<Server> {
    for (;;) {
      const now = Date.now();
      for (const server of this.servers) {
        if (server.active === 0 && now - server.idleSince > FORGET_AFTER_MS) server.measured = 0;
      }
      const tested = (server: Server) => server.measured >= 3;
      const anyTested = this.servers.some(tested);
      let best: Server | undefined;
      let bestScore = -1;
      for (const server of this.servers) {
        if (server.restUntil > now) continue;
        const score = tested(server)
          ? server.rate / Math.max(server.active, 1)
          : server.active === 0 || !anyTested
            ? Number.MAX_VALUE
            : 0;
        if (score > bestScore || (score === bestScore && best && server.active < best.active)) {
          best = server;
          bestScore = score;
        }
      }
      if (best) {
        best.active++;
        return best;
      }
      if (this.stopped) throw new Retry("stopped");
      const soonest = Math.min(...this.servers.map((server) => server.restUntil));
      await sleep(Math.max(soonest - now, 250), this.halt.signal);
    }
  }

  /** Sends one GET and follows redirects. `range` is left out for servers that refuse Range headers. */
  private async send(url: string, headers: Record<string, string>, signal: AbortSignal, hops = 0): Promise<IncomingMessage> {
    const target = new URL(url);
    const secure = target.protocol !== "http:";
    const transport = secure ? https : http;
    const response = await new Promise<IncomingMessage>((resolve, reject) => {
      const request = transport.get(
        target,
        { agent: secure ? this.agents.https : this.agents.http, signal, headers },
        resolve,
      );
      // Covers a connection that never opens as well as one that goes quiet half way.
      request.setTimeout(STALLED_MS, () => request.destroy(new Error("stalled")));
      request.on("error", reject);
    });
    const status = response.statusCode ?? 0;
    const location = response.headers.location;
    if (status >= 300 && status < 400 && location && hops < 3 && URL.canParse(location, url)) {
      response.resume();
      const next = new URL(location, url);
      if (next.protocol !== "https:" && next.protocol !== "http:") throw new Error("redirected to an address that cannot be fetched");
      return this.send(next.toString(), headers, signal, hops + 1);
    }
    return response;
  }

  private request(url: string, from: number, to: number, signal: AbortSignal): Promise<IncomingMessage> {
    return this.send(url, { ...this.plan.headers, Range: `bytes=${from}-${to}` }, signal);
  }

  /** Writes what arrives into the block, stopping when the block is full. */
  private async receive(response: IncomingMessage, block: Block, server: Server): Promise<void> {
    try {
      for await (const piece of response as AsyncIterable<Buffer>) {
        const room = block.end - block.start - block.got;
        // More than was asked for. Reading on to the natural end otherwise lets the connection be used again.
        if (room === 0) break;
        const chunk = piece.length > room ? piece.subarray(0, room) : piece;
        await this.file.write(chunk, 0, chunk.length, block.start + block.got);
        block.got += chunk.length;
        this.received += chunk.length;
        this.freshBytes += chunk.length;
        server.fresh += chunk.length;
        this.lastByteAt = Date.now();
        this.dirty = true;
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === "ENOSPC") throw new TransferError("The drive is full. Free some space, then resume.");
      if (code === "EACCES" || code === "EPERM" || code === "EBUSY") {
        throw new TransferError("The file could not be written. Check that the download folder can be written to, then resume.");
      }
      throw new Retry("cut off");
    }
    if (block.got < block.end - block.start) throw new Retry("ended early");
  }

  private async fetchBlock(block: Block): Promise<void> {
    const server = await this.claimServer();
    const from = block.start + block.got;
    const local = new AbortController();
    const stop = () => local.abort();
    this.halt.signal.addEventListener("abort", stop, { once: true });
    this.connections++;

    try {
      let response: IncomingMessage;
      try {
        response = await this.request(server.url, from, block.end - 1, local.signal);
      } catch {
        this.rest(server);
        throw new Retry("no answer");
      }
      const status = response.statusCode ?? 0;
      const origin = this.origin;

      if (status !== 206) {
        response.resume();
        if (status === 416) {
          throw new TransferError(`The file changed on ${origin} while it was downloading. Remove this download and start it again.`);
        }
        this.rest(server);
        // The link has run out or was refused, or the file is gone: asking again tells which.
        if (status === 401 || status === 403 || status === 404 || status === 410) await this.replan();
        throw new Retry(`status ${status}`);
      }

      const range = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(String(response.headers["content-range"] ?? ""));
      if (!range || Number(range[1]) !== from) {
        response.destroy();
        this.rest(server);
        throw new Retry("wrong range");
      }
      if (Number(range[3]) !== this.size) {
        response.destroy();
        throw new TransferError(`The file changed on ${origin} while it was downloading. Remove this download and start it again.`);
      }

      server.refusals = 0;
      await this.receive(response, block, server);
    } finally {
      local.abort();
      this.halt.signal.removeEventListener("abort", stop);
      server.active--;
      this.connections--;
      if (server.active === 0) server.idleSince = Date.now();
    }
  }

  /** One request for the whole file, for a server that ignores Range. */
  private async fetchWhole(block: Block): Promise<void> {
    const server = await this.claimServer();
    const local = new AbortController();
    const stop = () => local.abort();
    this.halt.signal.addEventListener("abort", stop, { once: true });
    this.connections++;

    try {
      let response: IncomingMessage;
      try {
        response = await this.send(server.url, this.plan.headers, local.signal);
      } catch {
        this.rest(server);
        throw new Retry("no answer");
      }
      const status = response.statusCode ?? 0;
      const origin = this.origin;

      if (status !== 200 && status !== 206) {
        response.resume();
        if (status === 416) {
          throw new TransferError(`The file changed on ${origin} while it was downloading. Remove this download and start it again.`);
        }
        this.rest(server);
        if (status === 401 || status === 403 || status === 404 || status === 410) await this.replan();
        throw new Retry(`status ${status}`);
      }

      server.refusals = 0;
      await this.receive(response, block, server);
    } finally {
      local.abort();
      this.halt.signal.removeEventListener("abort", stop);
      server.active--;
      this.connections--;
      if (server.active === 0) server.idleSince = Date.now();
    }
  }

  /** The name used in messages for where the bytes come from. */
  private get origin(): string {
    return this.plan.source ?? "TeraBox";
  }

  /** A server that turned a request away is left alone for a while, longer each time. */
  private rest(server: Server): void {
    server.refusals++;
    server.restUntil = Date.now() + Math.min(1000 * 2 ** server.refusals, 30_000);
  }

  /** Asks TeraBox for fresh links. Many connections may ask at once; they share one request. */
  private replan(): Promise<void> {
    if (this.replanning) return this.replanning;
    const wait = Math.max(0, this.replannedAt + REPLAN_EVERY_MS - Date.now());
    this.replanning = (async () => {
      try {
        await sleep(wait, this.halt.signal);
        if (this.stopped) return;
        const plan = await this.options.plan();
        if (plan.size !== this.size) {
          throw new TransferError(`The file changed on ${this.origin} while it was downloading. Remove this download and start it again.`);
        }
        this.plan = plan;
        this.setServers(plan.urls);
      } catch (error) {
        // An expired session or a missing file will not get better by asking again.
        // Not being able to reach TeraBox may: the connections keep trying until the two-minute limit.
        if (!(error instanceof TeraboxError && error.unreachable)) {
          this.fail(error instanceof Error ? error : new Error(String(error)));
        }
      } finally {
        this.replannedAt = Date.now();
        this.replanning = null;
      }
    })();
    return this.replanning;
  }
}
