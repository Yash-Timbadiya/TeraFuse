"use client";

import { createContext, use } from "react";
import type { AppConfig, DownloadsSnapshot, PublicAccount } from "@/lib/types";
import type { Picked } from "./uploads";

/** The file or folder a change is about. */
export type Subject = { accountId: string; path: string; name: string; isDir: boolean };

/**
 * A change waiting for input in the bar above the file list. Move and copy stay
 * pending while the user walks to the destination folder, which is why this
 * lives above the file list. Results are told in toasts; deleting asks in a dialog.
 */
export type Pending =
  | { kind: "mkdir" }
  | { kind: "rename" | "move" | "copy" | "share"; subject: Subject }
  /** Files chosen while looking at all accounts: they wait for the account to be picked. */
  | { kind: "upload"; files: Picked[]; dir: string }
  | { kind: "account"; accountId: string };

export type HubValue = {
  /** What the server is set up to do: local or hosted, and which ways to sign in. */
  config: AppConfig;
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
  /** Opens the system's file chooser for an upload into the folder on screen. */
  pickUploads: (kind: "files" | "folder") => void;
  /** Takes chosen or dropped files: starts them, or asks which account they go to. */
  takeUploads: (files: Picked[]) => void;
};

export const HubContext = createContext<HubValue | null>(null);

export function useHub(): HubValue {
  const value = use(HubContext);
  if (!value) throw new Error("useHub must be used inside <Hub>");
  return value;
}
