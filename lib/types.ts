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
  /** The file's path in TeraBox; for a pasted link, the link itself. */
  path: string;
  /** Set when the file is fetched from a pasted link instead of an account; `accountId` is then empty. */
  link?: string;
  /** Public CDN hostname for a hosted transfer. */
  source?: string;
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

/** What the server is set up to do, so the page can show the right things. */
export type AppConfig = {
  downloadHosts?: string[];
  /** True on a public address, where each browser keeps its own accounts and downloads go to the browser. */
  hosted: boolean;
  /** Accounts one browser can connect; 0 means no limit. */
  accountLimit: number;
  /** Whether signing in with a TeraBox email and password is offered. */
  passwordLogin: boolean;
  /** Whether links that open on this site, without a TeraBox account, can be made. */
  directLinks: boolean;
  /** Set when the server is not usable until its owner fixes a setting. */
  problem?: string;
};

export type Connected = { account: PublicAccount; updated: boolean };

/** One step of a QR sign-in. `ticket` goes back with the next request. */
export type QrStart = { image: string; ticket: string; expiresIn: number };
export type QrStep =
  | { status: "waiting" | "scanned"; ticket: string; name?: string }
  | { status: "expired" }
  | ({ status: "done" } & Connected);

export type UploadTicket = {
  uploadId: string;
  /** TeraBox's upload server for this file. */
  host: string;
  partBytes: number;
  /** The path the file is being uploaded to. */
  path: string;
};

export type UploadDone = { path: string; name: string };

/** A public TeraBox link to files of one account. */
export type ShareLink = {
  accountId: string;
  id: string;
  name: string;
  link: string;
  password: string;
  /** Unix seconds. */
  createdAt: number;
  /** Unix seconds; 0 when the link never expires. */
  expiresAt: number;
  files: number;
};

export type Shares = { links: ShareLink[]; issues: AccountIssue[] };

export type ShareMade = { link: string; password: string; expiresAt: number };

/** Something in an account's recycle bin. */
export type TrashItem = {
  accountId: string;
  id: string;
  path: string;
  name: string;
  isDir: boolean;
  size: number;
  /** Unix seconds. */
  deletedAt: number;
  /** Days until TeraBox removes it for good. */
  daysLeft: number;
};

export type Trash = { items: TrashItem[]; issues: AccountIssue[]; truncated: boolean };

/** What someone who opens a direct link sees. Paths are relative to the shared item. */
export type SharedEntry = {
  /** Path below the shared folder, without a leading slash. Empty for the shared item itself. */
  rel: string;
  name: string;
  isDir: boolean;
  size: number;
  mtime: number;
  thumb?: string;
};

export type SharedListing = {
  /** Name of the file or folder that was shared. */
  name: string;
  isDir: boolean;
  /** Unix seconds after which the link stops working. */
  expiresAt: number;
  entries: SharedEntry[];
  truncated: boolean;
};
