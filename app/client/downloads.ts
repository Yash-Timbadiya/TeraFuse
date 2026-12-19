"use client";

import { useEffect, useState } from "react";
import type { DownloadJob, DownloadRequest, DownloadsAdded, DownloadSettings, DownloadsSnapshot } from "@/lib/types";
import { send, type Result } from "./data";
import { formatCount } from "./format";
import { toast } from "sonner";
import { useHub } from "./hub-context";
import { go, streamUrl, zipUrl } from "./place";

/** Still to be worked on by the app, as opposed to paused, failed or finished. */
export function isActive(job: DownloadJob): boolean {
  return job.state === "queued" || job.state === "starting" || job.state === "downloading";
}

/** One reading a second while downloading, so this is a minute. */
const SPEED_SAMPLES = 60;

/** Hosted: how often the list is read while nothing is downloading, to notice a download the browser started or resumed itself. */
const IDLE_READ_MS = 5000;

/**
 * The download list, read from the app's server. While anything is active it is
 * read again every second, which is what moves the progress bars; when nothing
 * is, it is read once and after every `reread` (and, hosted, every few seconds
 * while the page is in view).
 *
 * Hosted, the list is what the server is passing through to this browser's own
 * downloader: the browser saves the files, this page shows how it is going.
 */
export function useDownloadFeed(
  enabled: boolean,
  hosted = false,
): { snapshot: DownloadsSnapshot | null; speeds: number[]; reread: () => void } {
  const [snapshot, setSnapshot] = useState<DownloadsSnapshot | null>(null);
  // Total speed at each reading while something is active: the last minute, oldest first.
  const [speeds, setSpeeds] = useState<number[]>([]);
  const [asked, setAsked] = useState(0);
  const busy = snapshot?.jobs.some(isActive) ?? false;

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    async function read() {
      const result = await send<DownloadsSnapshot>("/api/downloads");
      if (!current || !result.ok) return;
      setSnapshot(result.data);
      const active = result.data.jobs.filter(isActive);
      const speed = active.reduce((sum, job) => sum + job.speed, 0);
      setSpeeds((before) => (active.length > 0 ? [...before, speed].slice(-SPEED_SAMPLES) : []));
    }
    void read();
    const timer = busy
      ? setInterval(read, 1000)
      : hosted
        ? setInterval(() => document.visibilityState === "visible" && read(), IDLE_READ_MS)
        : undefined;
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [busy, asked, enabled, hosted]);

  return { snapshot, speeds, reread: () => setAsked((count) => count + 1) };
}

function post<T>(url: string, method: string, body?: unknown): Promise<Result<T>> {
  return send<T>(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function actOnDownload(id: string, action: "pause" | "resume" | "reveal") {
  return post<DownloadsSnapshot>(`/api/downloads/${encodeURIComponent(id)}`, "PATCH", { action });
}

export function removeDownload(id: string) {
  return post<DownloadsSnapshot>(`/api/downloads/${encodeURIComponent(id)}`, "DELETE");
}

export function actOnAllDownloads(action: "pauseAll" | "resumeAll" | "clearFinished") {
  return post<DownloadsSnapshot>("/api/downloads", "PATCH", { action });
}

export function saveDownloadSettings(settings: DownloadSettings) {
  return post<DownloadsSnapshot>("/api/downloads/settings", "PUT", settings);
}

/** Queues a file from a pasted link. The server checks the link first, so this can take a moment to answer. */
export function queueDownloadLink(url: string) {
  return post<DownloadsAdded>("/api/downloads/link", "POST", { url });
}

/** Says how a request to download went, in a toast that can open the download list. */
export async function startHostedLink(url: string, connections: number, parallel: number): Promise<Result<DownloadsAdded>> {
  const result = await post<{ href: string }>("/api/downloads/link", "POST", { url, connections, parallel });
  if (!result.ok) return result;
  const link = document.createElement("a");
  link.href = result.data.href;
  link.download = "";
  document.body.append(link);
  link.click();
  link.remove();
  return { ok: true, data: { added: 1, skipped: 0, truncated: false } };
}

function report(result: Result<DownloadsAdded>, id: string | number | undefined): void {
  if (!result.ok) {
    toast.error(result.error, { id });
    return;
  }
  const { added, skipped, truncated } = result.data;
  const parts: string[] = [];
  if (added > 0) parts.push(`${formatCount(added, "file")} added to Downloads.`);
  if (skipped > 0) parts.push(added > 0 ? `${formatCount(skipped, "file")} already there.` : "Already in Downloads.");
  if (added === 0 && skipped === 0) parts.push("There are no files in that folder.");
  const description = truncated
    ? "The folder holds more files than one request takes; download its subfolders one at a time for the rest."
    : undefined;
  const open = added > 0 || skipped > 0 ? { label: "Open", onClick: () => go({ downloads: true }) } : undefined;
  if (added > 0) toast.success(parts.join(" "), { id, description, action: open });
  else toast.info(parts.join(" "), { id, description, action: open });
}

/**
 * Returns a function that queues files and folders for download and says how it
 * went in a toast. A folder is read through first, which takes a moment, so a
 * loading toast says that while it happens and turns into the result.
 */
export function useQueueDownloads(): (items: DownloadRequest[]) => Promise<void> {
  const { rereadDownloads, config } = useHub();
  if (config.hosted) {
    return async function save(items) {
      await saveInBrowser(items);
      // The browser takes a moment to ask for the file, and the server another to find it in TeraBox.
      for (const wait of [1500, 4000]) setTimeout(rereadDownloads, wait);
    };
  }
  return async function queue(items) {
    const folder = items.find((item) => item.isDir);
    const id = folder ? toast.loading(`Reading “${folder.name || "this folder"}” to find its files…`) : undefined;
    const result = await post<DownloadsAdded>("/api/downloads", "POST", { items });
    rereadDownloads();
    report(result, id);
  };
}

/**
 * Hosted mode: hands each item to the browser's own downloader. A file comes
 * as it is, a folder as one .zip; both are passed through from TeraBox by this
 * site's server, so they show up in the browser's download list, and the server
 * reports their progress to this site's Downloads page.
 */
async function saveInBrowser(items: DownloadRequest[]): Promise<void> {
  if (items.length === 0) return;
  for (const [index, item] of items.entries()) {
    // Browsers drop downloads that start in the same instant.
    if (index > 0) await new Promise((resolve) => setTimeout(resolve, 600));
    const link = document.createElement("a");
    link.href = item.isDir ? zipUrl(item.accountId, item.path) : streamUrl(item.accountId, item.path, true);
    link.download = "";
    link.rel = "noopener";
    document.body.append(link);
    link.click();
    link.remove();
  }
  const folder = items.find((item) => item.isDir);
  toast.success(folder ? `“${folder.name || "This folder"}” is downloading as a .zip` : items.length > 1 ? `${formatCount(items.length, "download")} started` : "Download started", {
    description: folder
      ? "Your browser saves it. The archive is built as it downloads, so the browser shows no total size."
      : "Your browser saves it. Progress and speed are on the Downloads page too.",
    action: { label: "Open", onClick: () => go({ downloads: true }) },
  });
}

/** Figures for everything that is active, for the top bar and the speed card. */
export function summarize(snapshot: DownloadsSnapshot | null) {
  const active = (snapshot?.jobs ?? []).filter(isActive);
  const speed = active.reduce((sum, job) => sum + job.speed, 0);
  const total = active.reduce((sum, job) => sum + job.size, 0);
  const received = active.reduce((sum, job) => sum + Math.min(job.received, job.size), 0);
  return {
    active: active.length,
    running: active.filter((job) => job.state !== "queued").length,
    connections: active.reduce((sum, job) => sum + job.connections, 0),
    speed,
    total,
    received,
    secondsLeft: speed > 0 ? (total - received) / speed : Number.NaN,
  };
}
