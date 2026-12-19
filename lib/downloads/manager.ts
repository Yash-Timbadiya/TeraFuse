import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { DATA_DIR, DEFAULT_DOWNLOAD_DIR } from "../config";
import { readAccounts } from "../store";
import { planDownload, TeraboxError, type DownloadPlan, type Session } from "../terabox";
import { filesUnder } from "../walk";
import type {
  DownloadJob,
  DownloadRequest,
  DownloadsAdded,
  DownloadSettings,
  DownloadsSnapshot,
  DownloadState,
} from "../types";
import { planLink } from "./link";
import { partPath, progressPath, Transfer, TransferError } from "./transfer";

/**
 * The download list: what is waiting, running and finished, and the settings
 * they run with. It lives in this server process, so downloads carry on while
 * the page is closed, and it is written to data/downloads.json so the list and
 * every half-finished file survive a restart of the app.
 */

const FILE = path.join(DATA_DIR, "downloads.json");

export const CONNECTION_LIMITS = { min: 1, max: 100, default: 16 };
export const PARALLEL_LIMITS = { min: 1, max: 5, default: 2 };

/** A folder is walked in the request that asks for it, so one request cannot queue without end. */
const MAX_FILES_PER_REQUEST = 5000;

/** Thrown for input the person can correct; the message is shown as it is. */
export class DownloadsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DownloadsError";
  }
}

type Job = DownloadJob & {
  transfer?: Transfer;
  controller?: AbortController;
  /** Taken off the list while running: its partial file goes once the transfer has let go of it. */
  discarded?: boolean;
};

type Stored = { settings?: Partial<DownloadSettings>; jobs?: DownloadJob[] };

function defaultSettings(): DownloadSettings {
  return {
    folder: DEFAULT_DOWNLOAD_DIR,
    connections: CONNECTION_LIMITS.default,
    parallel: PARALLEL_LIMITS.default,
  };
}

function within(value: unknown, limits: { min: number; max: number; default: number }): number {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.min(Math.max(number, limits.min), limits.max) : limits.default;
}

const WINDOWS_DEVICE_NAMES = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

/** A TeraBox name as one safe path part on this computer: no separators, nothing Windows refuses. */
export function safeName(name: string): string {
  let clean = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").replace(/[. ]+$/, "");
  if (!clean || clean === "." || clean === ".." || WINDOWS_DEVICE_NAMES.test(clean)) clean = `_${clean}`;
  if (clean.length > 200) {
    const ext = path.extname(clean).slice(0, 20);
    clean = clean.slice(0, 200 - ext.length) + ext;
  }
  return clean;
}

function isWaiting(state: DownloadState): boolean {
  return state === "queued" || state === "starting" || state === "downloading";
}

function messageFor(error: unknown): string {
  if (error instanceof TransferError || error instanceof TeraboxError || error instanceof DownloadsError) return error.message;
  console.error(error);
  const code = (error as NodeJS.ErrnoException | null)?.code;
  return `The download stopped on an unexpected error${code ? ` (${code})` : ""}. Resume to try again.`;
}

class Downloads {
  private jobs: Job[] = [];
  private settings = defaultSettings();
  private writing: Promise<unknown> = Promise.resolve();
  readonly ready: Promise<void>;

  constructor() {
    this.ready = this.load();
    // Progress is otherwise only written when a download changes state. This keeps
    // the figures on disk close to the truth if the app is closed mid-download.
    setInterval(() => {
      if (this.jobs.some((job) => job.transfer)) this.save();
    }, 15_000).unref();
  }

  private async load(): Promise<void> {
    let stored: Stored = {};
    try {
      stored = JSON.parse(await fs.readFile(FILE, "utf8")) as Stored;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.error("data/downloads.json could not be read:", error);
    }
    const fallback = defaultSettings();
    const folder = stored.settings?.folder;
    this.settings = {
      folder: typeof folder === "string" && path.isAbsolute(folder) ? folder : fallback.folder,
      connections: within(stored.settings?.connections ?? fallback.connections, CONNECTION_LIMITS),
      parallel: within(stored.settings?.parallel ?? fallback.parallel, PARALLEL_LIMITS),
    };
    this.jobs = (Array.isArray(stored.jobs) ? stored.jobs : [])
      .filter((job) => job && typeof job.id === "string" && typeof job.path === "string" && typeof job.target === "string")
      .map((job) => ({
        ...job,
        // Nothing is running after a restart. What was received is still on disk, so these resume.
        state: isWaiting(job.state) ? "paused" : job.state,
        speed: 0,
        connections: 0,
        servers: 0,
      }));
  }

  /** Writes the list to disk. Writes run one after another, each with the list as it is by then. */
  private save(): void {
    this.writing = this.writing
      .then(async () => {
        const stored: Stored = { settings: this.settings, jobs: this.jobs.filter((job) => !job.discarded).map(toPublic) };
        await fs.mkdir(DATA_DIR, { recursive: true });
        const tmp = `${FILE}.${process.pid}.tmp`;
        await fs.writeFile(tmp, JSON.stringify(stored, null, 2), "utf8");
        await fs.rename(tmp, FILE);
      })
      .catch((error) => console.error("data/downloads.json could not be written:", error));
  }

  snapshot(): DownloadsSnapshot {
    return { jobs: this.jobs.filter((job) => !job.discarded).map(toPublic), settings: this.settings };
  }

  /** Queues files, and every file inside the folders among them. */
  async add(requests: DownloadRequest[], accounts: (Session & { id: string })[]): Promise<DownloadsAdded> {
    const result: DownloadsAdded = { added: 0, skipped: 0, truncated: false };
    const files: { accountId: string; path: string; name: string; size: number; under: string[] }[] = [];

    for (const request of requests) {
      const account = accounts.find((candidate) => candidate.id === request.accountId);
      if (!account) throw new DownloadsError("That account is not connected.");
      if (!request.isDir) {
        files.push({ accountId: account.id, path: request.path, name: request.name, size: request.size, under: [] });
        continue;
      }
      const room = MAX_FILES_PER_REQUEST - files.length;
      let found: Awaited<ReturnType<typeof filesUnder>>;
      try {
        found = await filesUnder(account, request.path, room);
      } catch (error) {
        // Across all accounts a folder is asked for in each of them, and only some have it.
        if (error instanceof TeraboxError && error.notFound) continue;
        throw error;
      }
      result.truncated ||= found.truncated;
      const top = request.path === "/" ? [] : [safeName(request.name)];
      for (const file of found.files) files.push({ ...file, accountId: account.id, under: [...top, ...file.under] });
    }

    for (const file of files) {
      const live = (job: Job) => !job.discarded && job.state !== "done";
      if (this.jobs.some((job) => live(job) && job.accountId === file.accountId && job.path === file.path)) {
        result.skipped++;
        continue;
      }
      // Two files that would land on the same name (one per account, say) each get their own.
      const wanted = path.join(this.settings.folder, ...file.under.map(safeName), safeName(file.name));
      const taken = new Set(this.jobs.filter(live).map((job) => job.target.toLowerCase()));
      let target = wanted;
      for (let n = 2; taken.has(target.toLowerCase()); n++) {
        const { dir, name, ext } = path.parse(wanted);
        target = path.join(dir, `${name} (${n})${ext}`);
      }
      this.jobs.push({
        id: randomUUID(),
        accountId: file.accountId,
        path: file.path,
        name: file.name,
        size: file.size,
        target,
        state: "queued",
        received: 0,
        speed: 0,
        connections: 0,
        servers: 0,
        addedAt: Date.now(),
      });
      result.added++;
    }

    this.save();
    this.pump();
    return result;
  }

  /**
   * Queues one file from a link pasted by hand: a CDN video address, a TeraBox
   * link with its token, anything that answers with the file. The link is asked
   * for its name and size first, so a dead or expired one is refused straight
   * away instead of sitting in the list as a failure.
   */
  async addLink(input: unknown): Promise<DownloadsAdded> {
    const link = typeof input === "string" ? input.trim() : "";
    if (!link || link.length > 16_384 || !URL.canParse(link)) {
      throw new DownloadsError("Paste a complete link, starting with http:// or https://.");
    }
    const protocol = new URL(link).protocol;
    if (protocol !== "http:" && protocol !== "https:") {
      throw new DownloadsError("Only http and https links can be downloaded.");
    }

    const live = (job: Job) => !job.discarded && job.state !== "done";
    if (this.jobs.some((job) => live(job) && job.link === link)) {
      return { added: 0, skipped: 1, truncated: false };
    }

    let plan: Awaited<ReturnType<typeof planLink>>;
    try {
      plan = await planLink(link);
    } catch (error) {
      if (error instanceof TransferError) throw new DownloadsError(error.message);
      throw error;
    }

    // Two files that would land on the same name each get their own, as with account downloads.
    const wanted = path.join(this.settings.folder, safeName(plan.name));
    const taken = new Set(this.jobs.filter(live).map((job) => job.target.toLowerCase()));
    let target = wanted;
    for (let n = 2; taken.has(target.toLowerCase()); n++) {
      const { dir, name, ext } = path.parse(wanted);
      target = path.join(dir, `${name} (${n})${ext}`);
    }
    this.jobs.push({
      id: randomUUID(),
      accountId: "",
      link,
      path: link,
      name: plan.name,
      size: plan.size,
      target,
      state: "queued",
      received: 0,
      speed: 0,
      connections: 0,
      servers: 0,
      addedAt: Date.now(),
    });
    this.save();
    this.pump();
    return { added: 1, skipped: 0, truncated: false };
  }

  /** Starts waiting downloads until as many are running as the settings allow. */
  private pump(): void {
    for (;;) {
      const running = this.jobs.filter((job) => job.state === "starting" || job.state === "downloading").length;
      if (running >= this.settings.parallel) return;
      const next = this.jobs.find((job) => job.state === "queued" && !job.discarded);
      if (!next) return;
      void this.run(next);
    }
  }

  /** Asks where a job's file is now, marking it as downloading once the first answer arrives. */
  private async planner(job: Job): Promise<() => Promise<DownloadPlan>> {
    const settle = (plan: DownloadPlan) => {
      job.size = plan.size;
      if (job.state === "starting") job.state = "downloading";
      return plan;
    };
    if (job.link) {
      const link = job.link;
      return async () => settle(await planLink(link));
    }
    const account = (await readAccounts()).find((candidate) => candidate.id === job.accountId);
    if (!account) throw new DownloadsError("This file's account is no longer connected. Connect it again, then resume.");
    return async () => settle(await planDownload(account, job.path));
  }

  private async run(job: Job): Promise<void> {
    const controller = new AbortController();
    job.controller = controller;
    job.state = "starting";
    job.error = undefined;
    try {
      // Where the file's address comes from: TeraBox for an account's file, the link itself for a pasted one.
      const plan = await this.planner(job);
      const transfer = new Transfer({
        target: job.target,
        connections: this.settings.connections,
        signal: controller.signal,
        plan,
      });
      job.transfer = transfer;
      job.target = await transfer.run();
      job.received = job.size;
      job.state = "done";
      job.finishedAt = Date.now();
    } catch (error) {
      if (job.transfer) job.received = job.transfer.received;
      if (controller.signal.aborted) {
        job.state = "paused";
      } else {
        job.state = "failed";
        job.error = messageFor(error);
      }
    } finally {
      job.transfer = undefined;
      job.controller = undefined;
      if (job.discarded) {
        await discardPartial(job.target);
        this.jobs = this.jobs.filter((other) => other !== job);
      }
      this.save();
      this.pump();
    }
  }

  private find(id: string): Job {
    const job = this.jobs.find((candidate) => candidate.id === id && !candidate.discarded);
    if (!job) throw new DownloadsError("That download is no longer in the list.");
    return job;
  }

  pause(id: string): void {
    const job = this.find(id);
    if (job.controller) job.controller.abort();
    else if (job.state === "queued") job.state = "paused";
    this.save();
  }

  resume(id: string): void {
    const job = this.find(id);
    if (job.state === "paused" || job.state === "failed") {
      job.state = "queued";
      job.error = undefined;
    }
    this.save();
    this.pump();
  }

  /** Takes a download off the list. A finished file stays on disk; an unfinished one is deleted. */
  async remove(id: string): Promise<void> {
    const job = this.find(id);
    if (job.controller) {
      job.discarded = true;
      job.controller.abort();
    } else {
      this.jobs = this.jobs.filter((other) => other !== job);
      if (job.state !== "done") await discardPartial(job.target);
    }
    this.save();
    this.pump();
  }

  pauseAll(): void {
    for (const job of this.jobs) {
      if (job.controller) job.controller.abort();
      else if (job.state === "queued") job.state = "paused";
    }
    this.save();
  }

  resumeAll(): void {
    for (const job of this.jobs) {
      if (job.state === "paused" || job.state === "failed") {
        job.state = "queued";
        job.error = undefined;
      }
    }
    this.save();
    this.pump();
  }

  clearFinished(): void {
    this.jobs = this.jobs.filter((job) => job.state !== "done");
    this.save();
  }

  /** Applies to downloads that start from now on; running ones keep what they started with. */
  async updateSettings(input: Partial<Record<keyof DownloadSettings, unknown>>): Promise<DownloadSettings> {
    const next = { ...this.settings };
    if (input.folder !== undefined) {
      const folder = typeof input.folder === "string" ? input.folder.trim().replace(/^"|"$/g, "") : "";
      if (!path.isAbsolute(folder)) {
        throw new DownloadsError("Give the folder's full path on this computer.");
      }
      try {
        await fs.mkdir(folder, { recursive: true });
        await fs.access(folder, fs.constants.W_OK);
      } catch {
        throw new DownloadsError("That folder cannot be created or written to. Choose another one.");
      }
      next.folder = path.normalize(folder);
    }
    if (input.connections !== undefined) next.connections = within(input.connections, CONNECTION_LIMITS);
    if (input.parallel !== undefined) next.parallel = within(input.parallel, PARALLEL_LIMITS);
    this.settings = next;
    this.save();
    this.pump();
    return next;
  }

  /** Opens the file's folder in the system's file manager, with the file selected where that is possible. */
  async reveal(id: string): Promise<void> {
    const job = this.find(id);
    const finished = job.state === "done" && (await exists(job.target));
    const folder = path.dirname(job.target);
    if (!finished && !(await exists(folder))) {
      throw new DownloadsError("Nothing has been saved for this download yet.");
    }
    const launch = (command: string, args: string[], verbatim = false) =>
      spawn(command, args, { detached: true, stdio: "ignore", windowsVerbatimArguments: verbatim })
        .on("error", (error) => console.error("The file manager could not be opened:", error))
        .unref();
    if (process.platform === "win32") {
      // Explorer wants the path quoted right after the comma, which only verbatim arguments allow.
      launch("explorer.exe", [finished ? `/select,"${job.target}"` : `"${folder}"`], true);
    } else if (process.platform === "darwin") {
      launch("open", finished ? ["-R", job.target] : [folder]);
    } else {
      launch("xdg-open", [folder]);
    }
  }
}

function toPublic(job: Job): DownloadJob {
  const transfer = job.transfer;
  return {
    id: job.id,
    accountId: job.accountId,
    path: job.path,
    link: job.link,
    name: job.name,
    size: job.size,
    target: job.target,
    state: job.state,
    received: transfer ? transfer.received : job.received,
    speed: transfer ? transfer.speed : 0,
    connections: transfer ? transfer.connections : 0,
    servers: transfer ? transfer.serversInUse : 0,
    error: job.error,
    addedAt: job.addedAt,
    finishedAt: job.finishedAt,
  };
}

async function exists(target: string): Promise<boolean> {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

async function discardPartial(target: string): Promise<void> {
  await fs.rm(partPath(target), { force: true }).catch(() => undefined);
  await fs.rm(progressPath(target), { force: true }).catch(() => undefined);
}

/** Every file below a folder, each with the folders between it and that folder. */

// One list per server process. Kept on globalThis because the dev server
// re-evaluates this module on every edit, which would otherwise start a second
// list beside the one that still has downloads running.
const KEY = Symbol.for("terabox-hub.downloads");
type Holder = { [KEY]?: Downloads };

export async function downloads(): Promise<Downloads> {
  const holder = globalThis as Holder;
  const instance = (holder[KEY] ??= new Downloads());
  await instance.ready;
  return instance;
}
