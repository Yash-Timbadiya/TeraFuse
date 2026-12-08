/** Shapes shared by the API routes and the browser UI. Session tokens never appear here. */

export type PublicAccount = {
  id: string;
  label: string;
  host: string;
  /** Index into the account colour palette; fixed when the account is connected. */
  color: number;
  addedAt: number;
  avatar?: string;
};

export type Entry = {
  accountId: string;
  path: string;
  name: string;
  isDir: boolean;
  size: number;
  /** Unix seconds. */
  mtime: number;
  thumb?: string;
  preview?: string;
  md5?: string;
};

export type AccountIssue = {
  accountId: string;
  message: string;
  expired: boolean;
};

export type Listing = {
  entries: Entry[];
  issues: AccountIssue[];
  truncated: boolean;
};

export type Quota = {
  total: number;
  used: number;
};

export type ApiError = {
  error: string;
  expired?: boolean;
};

/**
 * queued: waiting for a free slot. starting: asking TeraBox where the file is.
 * paused: stopped by the user or by a restart of the app; what was received is kept.
 */
export type DownloadState = "queued" | "starting" | "downloading" | "paused" | "done" | "failed";

export type DownloadJob = {
  id: string;
  accountId: string;
  /** The file's path in TeraBox. */
  path: string;
  name: string;
  /** Bytes. The listing's figure until the download starts, TeraBox's own after that. */
  size: number;
  /** Where the file is saved on this computer. */
  target: string;
  state: DownloadState;
  received: number;
  /** Bytes per second over the last few seconds; 0 unless downloading. */
  speed: number;
  /** Connections open right now, and how many file servers they are spread over. */
  connections: number;
  servers: number;
  error?: string;
  addedAt: number;
  finishedAt?: number;
};

export type DownloadSettings = {
  /** Folder on this computer that downloads are saved under. */
  folder: string;
  /** Connections per file. */
  connections: number;
  /** Files downloaded at the same time. */
  parallel: number;
};

export type DownloadsSnapshot = {
  jobs: DownloadJob[];
  settings: DownloadSettings;
};

/** One file or folder to download. A folder brings everything inside it. */
export type DownloadRequest = {
  accountId: string;
  path: string;
  name: string;
  size: number;
  isDir: boolean;
};

export type DownloadsAdded = {
  added: number;
  /** Already in the list, so left alone. */
  skipped: number;
  /** True when a folder held more files than one request takes. */
  truncated: boolean;
};

/** A change to one file or folder in one account. */
export type FileChange =
  | { op: "mkdir"; accountId: string; dir: string; name: string }
  | { op: "rename"; accountId: string; path: string; name: string }
  | { op: "move" | "copy"; accountId: string; path: string; dest: string }
  | { op: "delete"; accountId: string; path: string };
