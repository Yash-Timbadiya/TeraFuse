"use client";

import { useEffect, useState } from "react";
import type { DownloadJob, DownloadRequest, DownloadsAdded, DownloadSettings, DownloadsSnapshot } from "@/lib/types";
import { send, type Result } from "./data";
import { formatCount } from "./format";
import { useHub, type Pending } from "./hub-context";

/** Still to be worked on by the app, as opposed to paused, failed or finished. */
export function isActive(job: DownloadJob): boolean {
  return job.state === "queued" || job.state === "starting" || job.state === "downloading";
}

/** One reading a second while downloading, so this is a minute. */
const SPEED_SAMPLES = 60;

/**
 * The download list, read from the app's server. While anything is active it is
 * read again every second, which is what moves the progress bars; when nothing
 * is, it is read once and after every `reread`.
 */
export function useDownloadFeed(): { snapshot: DownloadsSnapshot | null; speeds: number[]; reread: () => void } {
  const [snapshot, setSnapshot] = useState<DownloadsSnapshot | null>(null);
  // Total speed at each reading while something is active: the last minute, oldest first.
  const [speeds, setSpeeds] = useState<number[]>([]);
  const [asked, setAsked] = useState(0);
  const busy = snapshot?.jobs.some(isActive) ?? false;

  useEffect(() => {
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
    const timer = busy ? setInterval(read, 1000) : undefined;
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [busy, asked]);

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

function noteFor(result: Result<DownloadsAdded>): Pending {
  if (!result.ok) return { kind: "note", tone: "error", text: result.error };
  const { added, skipped, truncated } = result.data;
  const parts: string[] = [];
  if (added > 0) parts.push(`${formatCount(added, "file")} added to Downloads.`);
  if (skipped > 0) parts.push(added > 0 ? `${formatCount(skipped, "file")} already there.` : "Already in Downloads.");
  if (added === 0 && skipped === 0) parts.push("There are no files in that folder.");
  if (truncated) parts.push("The folder holds more files than one request takes; download its subfolders one at a time for the rest.");
  return { kind: "note", tone: added > 0 ? "done" : "error", text: parts.join(" "), toDownloads: added > 0 || skipped > 0 };
}

/**
 * Returns a function that queues files and folders for download and reports the
 * outcome in the bar above the file list. A folder is read through first, which
 * takes a moment, so that is said while it happens.
 */
export function useQueueDownloads(): (items: DownloadRequest[]) => Promise<void> {
  const { rereadDownloads, setPending } = useHub();
  return async function queue(items) {
    const folder = items.find((item) => item.isDir);
    if (folder) setPending({ kind: "note", tone: "busy", text: `Reading “${folder.name}” to find its files…` });
    const result = await post<DownloadsAdded>("/api/downloads", "POST", { items });
    rereadDownloads();
    setPending(noteFor(result));
  };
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
