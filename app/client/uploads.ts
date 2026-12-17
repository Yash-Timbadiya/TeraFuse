"use client";

import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import type { PublicAccount, UploadDone, UploadTicket } from "@/lib/types";
import { send } from "./data";
import { formatBytes, formatCount } from "./format";
import { joinDir } from "./place";

/**
 * Uploads, kept outside React so they carry on while the user moves around the
 * app. A file is cut into the parts TeraBox asks for and sent through this
 * app's server, a few parts at a time; the server passes each part on and
 * keeps nothing. Leaving or reloading the page ends what is still in flight.
 */

/** A file to upload and the folder below the target it belongs in ("" for the target itself). */
export type Picked = { file: File; under: string };

export type UploadState = "waiting" | "uploading" | "done" | "failed" | "cancelled";

export type Upload = {
  id: number;
  name: string;
  size: number;
  accountId: string;
  /** The folder it is going into. */
  dir: string;
  state: UploadState;
  /** Bytes that have left the browser. */
  sent: number;
  error?: string;
};

type Job = Upload & { file: File; halt: AbortController; parts: Map<number, number> };

const FILES_AT_ONCE = 2;
const PARTS_AT_ONCE = 3;
const PART_TRIES = 3;

let jobs: Job[] = [];
let view: Upload[] = [];
let nextId = 1;
let scheduled = false;
const watchers = new Set<() => void>();
const settledListeners = new Set<(batch: Upload[]) => void>();
const landedListeners = new Set<() => void>();
/** What has finished, one way or another, since the queue last ran empty. */
let batch: Upload[] = [];

function toView(job: Job): Upload {
  const { id, name, size, accountId, dir, state, sent, error } = job;
  return { id, name, size, accountId, dir, state, sent, error };
}

/** Progress arrives many times a second; the screen is told at most ten times. */
function publish(now = false) {
  if (now) {
    view = jobs.map(toView);
    for (const watcher of watchers) watcher();
    return;
  }
  if (scheduled) return;
  scheduled = true;
  setTimeout(() => {
    scheduled = false;
    publish(true);
  }, 100);
}

function isLive(job: Upload): boolean {
  return job.state === "waiting" || job.state === "uploading";
}

class PartError extends Error {
  constructor(
    message: string,
    /** The HTTP status; 0 for a dropped connection. */
    readonly status: number,
  ) {
    super(message);
  }
}

function post(body: unknown): RequestInit {
  return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

function sendPartOnce(job: Job, url: string, part: number, data: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", url);
    request.setRequestHeader("Content-Type", "application/octet-stream");
    request.responseType = "json";
    request.upload.onprogress = (event) => {
      job.parts.set(part, event.loaded);
      job.sent = [...job.parts.values()].reduce((sum, bytes) => sum + bytes, 0);
      publish();
    };
    request.onload = () => {
      const body = request.response as { md5?: unknown; error?: unknown } | null;
      if (request.status === 200 && typeof body?.md5 === "string") resolve(body.md5);
      else reject(new PartError(typeof body?.error === "string" ? body.error : `The upload failed (${request.status}).`, request.status));
    };
    request.onerror = () => reject(new PartError("The connection dropped during the upload.", 0));
    request.onabort = () => reject(new PartError("Cancelled.", -1));
    job.halt.signal.addEventListener("abort", () => request.abort(), { once: true });
    request.send(data);
  });
}

async function sendPart(job: Job, url: string, part: number, data: Blob): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    try {
      const md5 = await sendPartOnce(job, url, part, data);
      job.parts.set(part, data.size);
      return md5;
    } catch (error) {
      const status = error instanceof PartError ? error.status : 0;
      // A refusal (bad name, expired session, too large) will not get better by asking again.
      const final = job.halt.signal.aborted || attempt >= PART_TRIES || (status >= 400 && status < 500 && status !== 408 && status !== 429);
      if (final) throw error;
      job.parts.set(part, 0);
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
}

async function run(job: Job): Promise<void> {
  const start = await send<UploadTicket>(
    "/api/upload/start",
    { ...post({ accountId: job.accountId, dir: job.dir, name: job.name, size: job.size }), signal: job.halt.signal },
  );
  if (!start.ok) throw new Error(start.error);
  const { uploadId, host, partBytes, path } = start.data;

  // An empty file is still one (empty) part.
  const count = Math.max(1, Math.ceil(job.size / partBytes));
  const blocks = new Array<string>(count);
  let next = 0;
  async function worker() {
    while (next < count && !job.halt.signal.aborted) {
      const part = next++;
      const query = new URLSearchParams({ account: job.accountId, host, uploadId, path, part: String(part) });
      blocks[part] = await sendPart(job, `/api/upload/part?${query}`, part, job.file.slice(part * partBytes, (part + 1) * partBytes));
    }
  }
  await Promise.all(Array.from({ length: Math.min(PARTS_AT_ONCE, count) }, worker));
  if (job.halt.signal.aborted) throw new PartError("Cancelled.", -1);

  const done = await send<UploadDone>("/api/upload/finish", post({ accountId: job.accountId, uploadId, path, size: job.size, blocks }));
  if (!done.ok) throw new Error(done.error);
}

function pump() {
  while (jobs.filter((job) => job.state === "uploading").length < FILES_AT_ONCE) {
    const job = jobs.find((candidate) => candidate.state === "waiting");
    if (!job) break;
    job.state = "uploading";
    run(job)
      .then(() => {
        job.state = "done";
        job.sent = job.size;
        for (const listener of landedListeners) listener();
      })
      .catch((error: unknown) => {
        if (job.halt.signal.aborted) job.state = "cancelled";
        else {
          job.state = "failed";
          job.error = error instanceof Error ? error.message : "The upload failed.";
        }
      })
      .finally(() => {
        batch.push(toView(job));
        publish(true);
        pump();
        if (!jobs.some(isLive)) {
          const finished = batch;
          batch = [];
          for (const listener of settledListeners) listener(finished);
        }
      });
  }
  publish(true);
}

/** Files nobody means to upload, which every folder on a Mac or Windows PC carries. */
const CLUTTER = new Set([".ds_store", "thumbs.db", "desktop.ini"]);

/** Queues files for one account. `dir` is the folder on screen; each file's own folders are made below it. */
export function startUploads(files: Picked[], accountId: string, dir: string): number {
  const wanted = files.filter((picked) => !CLUTTER.has(picked.file.name.toLowerCase()));
  for (const { file, under } of wanted) {
    jobs.push({
      id: nextId++,
      name: file.name,
      size: file.size,
      accountId,
      dir: under ? joinDir(dir, under) : dir,
      state: "waiting",
      sent: 0,
      file,
      halt: new AbortController(),
      parts: new Map(),
    });
  }
  pump();
  return wanted.length;
}

/** Starts uploads and says so: where they are going, and where to watch them. */
export function beginUploads(files: Picked[], account: PublicAccount, dir: string): void {
  const count = startUploads(files, account.id, dir);
  if (count === 0) return;
  const bytes = files.reduce((sum, picked) => sum + picked.file.size, 0);
  toast(`Uploading ${formatCount(count, "file")} to ${account.label}`, {
    description: `${formatBytes(bytes)}, into ${dir === "/" ? "the top level" : dir}. Progress is under Uploads in the top bar.`,
  });
}

export function isLiveUpload(upload: Upload): boolean {
  return isLive(upload);
}

export function cancelUpload(id: number): void {
  const job = jobs.find((candidate) => candidate.id === id);
  if (!job || !isLive(job)) return;
  const waiting = job.state === "waiting";
  job.halt.abort();
  // One that had not started has no request to end it; it is simply marked.
  if (waiting) {
    job.state = "cancelled";
    batch.push(toView(job));
    publish(true);
  }
}

export function cancelAllUploads(): void {
  for (const job of jobs.filter(isLive)) cancelUpload(job.id);
}

/** Puts a failed or cancelled upload back in the queue, from the start. */
export function retryUpload(id: number): void {
  const job = jobs.find((candidate) => candidate.id === id);
  if (!job || isLive(job) || job.state === "done") return;
  Object.assign(job, { state: "waiting", sent: 0, error: undefined, halt: new AbortController(), parts: new Map() });
  pump();
}

/** Takes everything that is no longer running off the list. */
export function clearSettledUploads(): void {
  jobs = jobs.filter(isLive);
  publish(true);
}

function subscribe(watcher: () => void): () => void {
  watchers.add(watcher);
  return () => watchers.delete(watcher);
}

const NONE: Upload[] = [];

export function useUploads(): Upload[] {
  return useSyncExternalStore(
    subscribe,
    () => view,
    () => NONE,
  );
}

/** Called each time one file has arrived in TeraBox. */
export function onUploadLanded(listener: () => void): () => void {
  landedListeners.add(listener);
  return () => landedListeners.delete(listener);
}

/** Called when the queue has run empty, with everything that finished since it last did. */
export function onUploadsSettled(listener: (batch: Upload[]) => void): () => void {
  settledListeners.add(listener);
  return () => settledListeners.delete(listener);
}

export function summarizeUploads(uploads: Upload[]) {
  const live = uploads.filter(isLive);
  const total = live.reduce((sum, upload) => sum + upload.size, 0);
  const sent = live.reduce((sum, upload) => sum + Math.min(upload.sent, upload.size), 0);
  return {
    live: live.length,
    failed: uploads.filter((upload) => upload.state === "failed").length,
    done: uploads.filter((upload) => upload.state === "done").length,
    total,
    sent,
    share: total > 0 ? sent / total : live.length > 0 ? 0 : 1,
  };
}

/** The files of an `<input type="file">`, with the folders a folder upload brings along. */
export function pickedFrom(input: HTMLInputElement): Picked[] {
  return [...(input.files ?? [])].map((file) => {
    const relative = file.webkitRelativePath;
    return { file, under: relative ? relative.slice(0, Math.max(relative.lastIndexOf("/"), 0)) : "" };
  });
}

type Entry = {
  isFile: boolean;
  isDirectory: boolean;
  fullPath: string;
  file?: (done: (file: File) => void, failed: (error: unknown) => void) => void;
  createReader?: () => { readEntries: (done: (entries: Entry[]) => void, failed: (error: unknown) => void) => void };
};

const MAX_DROPPED = 20_000;

/** Everything in a drop, walking into dropped folders. */
export async function pickedFromDrop(transfer: DataTransfer): Promise<Picked[]> {
  // The entries must be taken before the first await: the browser empties the drop after the event.
  const roots = [...transfer.items]
    .filter((item) => item.kind === "file")
    .map((item) => ({ entry: item.webkitGetAsEntry?.() as Entry | null, file: item.getAsFile() }));

  const picked: Picked[] = [];
  async function walk(entry: Entry): Promise<void> {
    if (picked.length >= MAX_DROPPED) return;
    if (entry.isFile && entry.file) {
      const file = await new Promise<File>((resolve, reject) => entry.file!(resolve, reject));
      const folder = entry.fullPath.slice(1, Math.max(entry.fullPath.lastIndexOf("/"), 1));
      picked.push({ file, under: folder });
    } else if (entry.isDirectory && entry.createReader) {
      const reader = entry.createReader();
      // A folder is read a batch at a time until a batch comes back empty.
      for (;;) {
        const entries = await new Promise<Entry[]>((resolve, reject) => reader.readEntries(resolve, reject));
        if (entries.length === 0) break;
        for (const child of entries) await walk(child);
      }
    }
  }
  for (const root of roots) {
    if (root.entry) await walk(root.entry).catch(() => undefined);
    else if (root.file) picked.push({ file: root.file, under: "" });
  }
  return picked;
}
