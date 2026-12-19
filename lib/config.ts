import os from "node:os";
import path from "node:path";

/**
 * Everything the environment decides: where the app keeps its files, and
 * whether it runs for one owner on localhost or for many visitors on a public
 * address. See .env.example for each variable.
 */
function resolved(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed ? path.resolve(/* turbopackIgnore: true */ process.cwd(), trimmed) : fallback;
}

function within(value: string | undefined, min: number, max: number, fallback: number): number {
  const number = Math.round(Number(value));
  return value?.trim() && Number.isFinite(number) ? Math.min(Math.max(number, min), max) : fallback;
}

function off(value: string | undefined): boolean {
  return ["0", "off", "false", "no"].includes((value ?? "").trim().toLowerCase());
}

/** Holds accounts.json (live session cookies) and downloads.json. Local mode only. */
export const DATA_DIR = resolved(
  process.env.TERAFUSE_DATA_DIR,
  path.join(/* turbopackIgnore: true */ process.cwd(), "data"),
);

/** Where downloads are saved until a folder is set on the Downloads page. Local mode only. */
export const DEFAULT_DOWNLOAD_DIR = resolved(
  process.env.TERAFUSE_DOWNLOAD_DIR,
  path.join(os.homedir(), "Downloads", "TeraFuse"),
);

/**
 * Local (the default): one owner, on this computer. Accounts live in
 * data/accounts.json, the API only answers localhost, and downloads are saved
 * to this computer's disk by the server.
 *
 * Hosted: a public address with many visitors and no sign-up. Each browser
 * carries its own accounts in encrypted cookies, nothing is written to the
 * server's disk, and downloads are passed through to the visitor's browser.
 */
export const HOSTED = (process.env.TERAFUSE_MODE ?? "").trim().toLowerCase() === "hosted";

/** Exact HTTPS hosts, or `*` to allow public HTTPS file links. */
export const DOWNLOAD_HOSTS = (process.env.TERAFUSE_DOWNLOAD_HOSTS ?? "").toLowerCase().split(/[,\s]+/).filter(Boolean);
export const DOWNLOAD_BLOCK_IPS = (process.env.TERAFUSE_DOWNLOAD_BLOCK_IPS ?? "").split(/[,\s]+/).filter(Boolean);

/** Encrypts what a browser keeps for the server. Required in hosted mode; made up and saved in the data folder otherwise. */
export const SECRET = (process.env.TERAFUSE_SECRET ?? "").trim();
export const MIN_SECRET_LENGTH = 32;

/** Accounts one browser may hold in hosted mode: they travel in cookies, which have a size limit. */
export const HOSTED_ACCOUNT_LIMIT = 24;

/**
 * Connections to TeraBox over all visitors, shared out evenly between the ones
 * who are downloading. Each can hold 2 MB in memory.
 */
export const RELAY_TOTAL = within(process.env.TERAFUSE_RELAY_TOTAL, 1, 300, 64);

/** The most connections behind one file, however few visitors there are. */
export const RELAY_CONNECTIONS = within(process.env.TERAFUSE_RELAY_CONNECTIONS, 1, 300, 32);

/** Files passed through at the same time, over all visitors. Further requests are asked to wait. */
export const RELAY_LIMIT = within(process.env.TERAFUSE_RELAY_LIMIT, 1, 10_000, 40);

/** Signing in with a TeraBox email and password, next to the QR code and the session cookie. */
export const PASSWORD_LOGIN = !off(process.env.TERAFUSE_PASSWORD_LOGIN);

/**
 * Direct links: links to a file or folder that open on this site for anyone,
 * with no TeraBox account. Hosted mode only. Turning them off leaves TeraBox's
 * own share links, which open on TeraBox's site.
 */
export const DIRECT_LINKS = HOSTED && !off(process.env.TERAFUSE_DIRECT_LINKS);

/** One upload part. TeraBox takes 4 MiB parts for files up to 4 GiB, which is also what serverless hosts accept in one request. */
export const UPLOAD_PART_BYTES = 4 * 1024 * 1024;
