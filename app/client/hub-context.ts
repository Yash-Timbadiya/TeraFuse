"use client";

import { createContext, use } from "react";
import type { DownloadsSnapshot, PublicAccount } from "@/lib/types";

/** The file or folder a change is about. */
export type Subject = { accountId: string; path: string; name: string; isDir: boolean };

/**
 * What the bar above the file list shows: a change waiting for input, or a
 * short message. Move and copy stay pending while the user walks to the
 * destination folder, which is why this lives above the file list.
 */
export type Pending =
  | { kind: "mkdir" }
  | { kind: "rename" | "delete" | "move" | "copy"; subject: Subject }
  | { kind: "note"; tone: "busy" | "done" | "error"; text: string; toDownloads?: boolean };

export type HubValue = {
  accounts: PublicAccount[];
  /** Bumped by `refresh`; pass it to `load` so refreshed data is read. */
  epoch: number;
  /** Re-reads accounts, quotas and the current listing. */
  refresh: () => void;
  refreshing: boolean;
  /** The download list with live progress; null until it has been read once. */
  downloads: DownloadsSnapshot | null;
  /** Total download speed at each recent reading, oldest first; empty when nothing is active. */
  downloadSpeeds: number[];
  /** Reads the download list again now, after something changed it. */
  rereadDownloads: () => void;
  pending: Pending | null;
  setPending: (pending: Pending | null) => void;
};

export const HubContext = createContext<HubValue | null>(null);

export function useHub(): HubValue {
  const value = use(HubContext);
  if (!value) throw new Error("useHub must be used inside <Hub>");
  return value;
}
