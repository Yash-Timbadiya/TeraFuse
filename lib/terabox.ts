import type { Entry, Quota } from "./types";

/**
 * Minimal client for TeraBox's web API, the same endpoints the website itself
 * calls. It is not an official, documented API: TeraBox can change it without
 * notice. Authentication is the `ndus` session cookie of a logged-in browser.
 */

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/** Mirror domains TeraBox serves the same accounts from; tried in order when connecting. */
export const HOSTS = ["www.terabox.com", "www.1024tera.com", "www.1024terabox.com", "www.terabox.app"];

const BASE_PARAMS = { app_id: "250528", web: "1", channel: "dubox", clienttype: "0" };
const TIMEOUT_MS = 25_000;
/** Moving or copying a big folder is done before TeraBox answers. */
const WRITE_TIMEOUT_MS = 90_000;

const ERRNO_NOT_LOGGED_IN = -6;
const ERRNO_NAME_TAKEN = -8;
const ERRNO_NOT_FOUND = -9;
/** A batch change in which at least one item failed; the items carry their own errno. */
const ERRNO_PARTLY_FAILED = 12;
const ERRNO_NEEDS_JS_TOKEN = 4000023;
/** Seen on write calls when the verification token is missing or stale. */
const ERRNO_STALE_JS_TOKEN = 450016;
const ERRNO_NETWORK = -1000;
const ERRNO_BAD_RESPONSE = -1001;

export class TeraboxError extends Error {
  constructor(
    message: string,
    readonly errno: number,
  ) {
    super(message);
    this.name = "TeraboxError";
  }
  get expired() {
    return this.errno === ERRNO_NOT_LOGGED_IN;
  }
  get notFound() {
    return this.errno === ERRNO_NOT_FOUND;
  }
  /** TeraBox could not be reached at all, so trying again later may work. */
  get unreachable() {
    return this.errno === ERRNO_NETWORK;
  }
}

function describe(errno: number): string {
  switch (errno) {
    case ERRNO_NOT_LOGGED_IN:
      return "TeraBox does not accept this session. It has expired, or the cookie value is wrong.";
    case ERRNO_NOT_FOUND:
      return "That file or folder does not exist in this account.";
    case ERRNO_NAME_TAKEN:
      return "Something with that name is already there.";
    case -7:
      return "TeraBox does not allow that name.";
    case -10:
      return "This account does not have enough free space for that.";
    case ERRNO_PARTLY_FAILED:
      return "TeraBox could not make that change.";
    case 9000:
      return "TeraBox is not available from this network's region.";
    case ERRNO_NEEDS_JS_TOKEN:
      return "TeraBox asked for a verification token that could not be fetched.";
    default:
      return `TeraBox returned error ${errno}.`;
  }
}

export type Session = { ndus: string; host: string };

// Both are learned at runtime and keyed by token: the anti-bot token TeraBox
// sometimes demands, and a regional host it redirected this account to.
const jsTokens = new Map<string, string>();
const hostOverrides = new Map<string, string>();

function hostOf(session: Session): string {
  return hostOverrides.get(session.ndus) ?? session.host;
}

type HostListener = (ndus: string, host: string) => void;
let hostListener: HostListener | undefined;

/**
 * Registers what to do when an account turns out to live on another host than
 * the one it was saved with. lib/store.ts uses it to save the right host, so the
 * next start of the app asks there first.
 */
export function onHostLearned(listener: HostListener): void {
  hostListener = listener;
}

function headersFor(session: Session, host: string): HeadersInit {
  return {
    Cookie: `ndus=${session.ndus}; lang=en`,
    Accept: "application/json, text/plain, */*",
    Referer: `https://${host}/main`,
    "User-Agent": USER_AGENT,
    "X-Requested-With": "XMLHttpRequest",
  };
}

/**
 * TeraBox's front hosts drop a share of new connections outright: measured in
 * December 2026, www.terabox.com reset 4 to 5 of every 10. A dropped connection
 * fails within half a second, so it is tried again after each of these waits.
 */
const RETRY_WAITS_MS = [150, 300, 600, 1000, 1500];

async function fetchOrThrow(url: URL | string, init: RequestInit, timeoutMs = TIMEOUT_MS): Promise<Response> {
  // A POST may have been carried out before its connection dropped, so only reads are repeated.
  const repeatable = (init.method ?? "GET").toUpperCase() === "GET";
  for (let attempt = 0; ; attempt++) {
    try {
      return await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
    } catch (error) {
      // A timeout has already used up its wait; repeating it would only multiply that.
      const timedOut = error instanceof Error && error.name === "TimeoutError";
      if (!repeatable || timedOut || attempt >= RETRY_WAITS_MS.length) {
        throw new TeraboxError("Could not reach TeraBox (network problem or timeout).", ERRNO_NETWORK);
      }
      await new Promise((resolve) => setTimeout(resolve, RETRY_WAITS_MS[attempt]));
    }
  }
}

type Json = Record<string, unknown>;

/** Form fields for a write call. Spaces go out as %20: TeraBox does not read "+" as a space here. */
function formBody(fields: Record<string, string>): string {
  return Object.entries(fields)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&");
}

/**
 * One API call, no errno interpretation. Returns the parsed body, the response
 * headers and the host that was asked. With `form` it is a POST, which is how
 * TeraBox takes changes.
 */
async function raw(session: Session, pathname: string, params: Record<string, string>, form?: Record<string, string>) {
  const host = hostOf(session);
  const url = new URL(`https://${host}${pathname}`);
  for (const [key, value] of Object.entries({ ...BASE_PARAMS, ...params })) url.searchParams.set(key, value);
  const jsToken = jsTokens.get(session.ndus);
  if (jsToken) url.searchParams.set("jsToken", jsToken);

  const headers = headersFor(session, host);
  const response = form
    ? await fetchOrThrow(
        url,
        {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/x-www-form-urlencoded" },
          body: formBody(form),
        },
        WRITE_TIMEOUT_MS,
      )
    : await fetchOrThrow(url, { headers });
  if (!response.ok) {
    throw new TeraboxError(`TeraBox answered with HTTP ${response.status}.`, ERRNO_BAD_RESPONSE);
  }
  const text = await response.text();
  try {
    return { body: JSON.parse(text) as Json, headers: response.headers, host };
  } catch {
    throw new TeraboxError("TeraBox sent a page instead of data. It may be blocking this request.", ERRNO_BAD_RESPONSE);
  }
}

function tokenIn(html: string): string | undefined {
  return (html.match(/fn%28%22([0-9A-Fa-f]+)%22%29/) ?? html.match(/fn\("([0-9A-Fa-f]+)"\)/))?.[1];
}

/**
 * The website embeds a short-lived token in its HTML that some API calls require.
 * The signed-in page is tried first. It redirects between mirror domains, and
 * fetch drops cookies on cross-origin redirects, so those hops are followed by
 * hand. The public landing page carries a token too and serves as the fallback.
 */
async function refreshJsToken(session: Session): Promise<void> {
  const host = hostOf(session);
  let url = new URL(`https://${host}/main`);
  for (let hop = 0; hop < 5; hop++) {
    const response = await fetchOrThrow(url, {
      headers: { ...headersFor(session, url.host), Accept: "text/html" },
      redirect: "manual",
    });
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      url = new URL(location, url);
      if (url.pathname.startsWith("/login")) break;
      continue;
    }
    const token = tokenIn(await response.text());
    if (token) {
      jsTokens.set(session.ndus, token);
      return;
    }
    break;
  }

  const landing = await fetchOrThrow(`https://${host}/`, { headers: { "User-Agent": USER_AGENT, Accept: "text/html" } });
  const token = tokenIn(await landing.text());
  if (!token) throw new TeraboxError(describe(ERRNO_NEEDS_JS_TOKEN), ERRNO_NEEDS_JS_TOKEN);
  jsTokens.set(session.ndus, token);
}

/**
 * An API call that must come back with errno 0, with the recoverable errnos
 * retried once. An errno listed in `tolerate` is returned for the caller to read.
 */
async function call(
  session: Session,
  pathname: string,
  params: Record<string, string> = {},
  form?: Record<string, string>,
  tolerate: number[] = [],
): Promise<Json> {
  let triedToken = false;
  let triedHost = false;
  for (;;) {
    const { body, headers, host: asked } = await raw(session, pathname, params, form);
    const errno = Number(body.errno ?? 0);
    if (errno === 0 || tolerate.includes(errno)) {
      // The call went through on a host other than the saved one: that host is the account's.
      const learned = hostOverrides.get(session.ndus);
      if (errno === 0 && learned && learned !== session.host) hostListener?.(session.ndus, learned);
      return body;
    }

    if ((errno === ERRNO_NEEDS_JS_TOKEN || errno === ERRNO_STALE_JS_TOKEN) && !triedToken) {
      triedToken = true;
      await refreshJsToken(session);
      continue;
    }
    // A logged-in account can be told "not logged in" on the wrong regional host;
    // the reply then names the host to use. What counts is the host this request
    // went to: another call for the same account may have learned the host meanwhile.
    const prefix = headers.get("url-domain-prefix");
    if (errno === ERRNO_NOT_LOGGED_IN && prefix && /^[a-z0-9-]+$/i.test(prefix) && !triedHost) {
      triedHost = true;
      const regional = `${prefix}.terabox.com`;
      if (regional !== asked) {
        hostOverrides.set(session.ndus, regional);
        continue;
      }
    }
    // Only a refusal from the learned host itself says that host is no longer right.
    if (errno === ERRNO_NOT_LOGGED_IN && hostOverrides.get(session.ndus) === asked) hostOverrides.delete(session.ndus);
    throw new TeraboxError(describe(errno), errno);
  }
}

/**
 * Finds the host on which this token is logged in. A mirror may answer by
 * naming the account's regional host; that one is returned, not the mirror.
 */
export async function findHost(ndus: string): Promise<string> {
  let lastError: unknown = new TeraboxError(describe(ERRNO_NOT_LOGGED_IN), ERRNO_NOT_LOGGED_IN);
  let sawRejection = false;
  for (const host of HOSTS) {
    try {
      await call({ ndus, host }, "/api/check/login");
      return hostOf({ ndus, host });
    } catch (error) {
      // A definite "not logged in" outranks a mirror that merely failed to answer.
      if (error instanceof TeraboxError && error.expired) {
        sawRejection = true;
        lastError = error;
      } else if (!sawRejection) {
        lastError = error;
      }
    }
  }
  throw lastError;
}

export type Profile = { name?: string; avatar?: string; uk?: string };

/** Best effort: a missing profile only costs the account its default name. */
export async function getProfile(session: Session): Promise<Profile> {
  try {
    const { body } = await raw(session, "/passport/get_info", {});
    const data = (body.data ?? {}) as Json;
    const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : undefined);
    const uk = data.uk ?? data.user_id;
    return {
      name: text(data.display_name) ?? text(data.user_name),
      avatar: httpsUrl(data.head_url),
      uk: typeof uk === "number" || typeof uk === "string" ? String(uk) : undefined,
    };
  } catch {
    return {};
  }
}

export async function getQuota(session: Session): Promise<Quota> {
  const body = await call(session, "/api/quota", { checkfree: "1", checkexpire: "1" });
  return { total: Number(body.total) || 0, used: Number(body.used) || 0 };
}

function httpsUrl(value: unknown): string | undefined {
  return typeof value === "string" && value.startsWith("https://") ? value : undefined;
}

function toEntry(accountId: string, item: Json): Entry {
  const path = String(item.path ?? "");
  const thumbs = (item.thumbs ?? {}) as Json;
  return {
    accountId,
    path,
    name: typeof item.server_filename === "string" ? item.server_filename : path.slice(path.lastIndexOf("/") + 1),
    isDir: Number(item.isdir) === 1,
    size: Number(item.size) || 0,
    mtime: Number(item.server_mtime) || 0,
    thumb: httpsUrl(thumbs.url1) ?? httpsUrl(thumbs.icon),
    preview: httpsUrl(thumbs.url3) ?? httpsUrl(thumbs.url2),
    md5: typeof item.md5 === "string" ? item.md5 : undefined,
  };
}

const PAGE_SIZE = 1000;
const MAX_PAGES = 20;
// The server may cap a page below what was asked for, so "shorter than PAGE_SIZE"
// does not prove a page is the last one. Shorter than this does.
const SMALLEST_PAGE_CAP = 100;

export async function listDir(
  account: Session & { id: string },
  dir: string,
): Promise<{ entries: Entry[]; truncated: boolean }> {
  const entries: Entry[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const body = await call(account, "/api/list", {
      dir,
      order: "name",
      desc: "0",
      showempty: "0",
      num: String(PAGE_SIZE),
      page: String(page),
    });
    const list = Array.isArray(body.list) ? (body.list as Json[]) : [];
    for (const item of list) entries.push(toEntry(account.id, item));
    if (list.length < SMALLEST_PAGE_CAP) return { entries, truncated: false };
  }
  return { entries, truncated: true };
}

export async function searchFiles(
  account: Session & { id: string },
  key: string,
): Promise<{ entries: Entry[]; truncated: boolean }> {
  const body = await call(account, "/api/search", {
    key,
    recursion: "1",
    order: "name",
    desc: "0",
    num: String(PAGE_SIZE),
    page: "1",
  });
  const list = Array.isArray(body.list) ? (body.list as Json[]) : [];
  return {
    entries: list.map((item) => toEntry(account.id, item)),
    truncated: Number(body.has_more) === 1 || list.length >= PAGE_SIZE,
  };
}

/**
 * TeraBox sets a download's speed limit by the client that asks for the link,
 * and writes it into the link it hands out (`tsl`, in KB/s). Measured on free
 * accounts in December 2026: 50 for the Windows client's User-Agent, 30 for a
 * browser's, 1000 per connection for the phone app's. So download links are
 * asked for, and used, the way the phone app does.
 */
const DOWNLOAD_AGENT = "dubox;4.7.1;iPhone;ios-iphone;15.3.1;en_IN;JSbridge4.4.0;jointBridge;1.1.0;";

export type DownloadPlan = {
  name: string;
  size: number;
  /** HTTPS addresses of the same file, one per file server, in TeraBox's order of preference. */
  urls: string[];
  /** Headers to send with every request for the file's bytes. Never the session cookie. */
  headers: Record<string, string>;
};

function httpsUrls(list: unknown): string[] {
  const urls = new Map<string, string>();
  for (const item of Array.isArray(list) ? list : []) {
    const value = (item as Json | null)?.url;
    if (typeof value !== "string" || !URL.canParse(value)) continue;
    const url = new URL(value);
    // TeraBox lists each server twice, over https and plain http. One address per server, https only.
    if (url.protocol === "https:" && !urls.has(url.host)) urls.set(url.host, value);
  }
  return [...urls.values()];
}

/**
 * Finds where a file can be downloaded from. Two steps, as the apps do it:
 * the file's details name the regional download host, and that host's
 * "locatedownload" lists every file server holding the file. Spreading
 * connections over those servers is what makes a download fast; a single
 * server shares one allowance between all connections to it.
 */
export async function planDownload(session: Session, path: string): Promise<DownloadPlan> {
  const metas = await call(session, "/api/filemetas", { target: JSON.stringify([path]), dlink: "1" });
  const info = (Array.isArray(metas.info) ? metas.info[0] : undefined) as Json | undefined;
  const itemErrno = Number(info?.errno ?? 0);
  if (!info || itemErrno !== 0) throw new TeraboxError(describe(itemErrno || ERRNO_NOT_FOUND), itemErrno || ERRNO_NOT_FOUND);
  if (Number(info.isdir) === 1) throw new TeraboxError("That is a folder, not a file.", ERRNO_BAD_RESPONSE);

  const dlink = httpsUrl(info.dlink);
  if (!dlink || !URL.canParse(dlink)) {
    throw new TeraboxError("TeraBox did not give a download address for this file.", ERRNO_BAD_RESPONSE);
  }
  const name = typeof info.server_filename === "string" ? info.server_filename : path.slice(path.lastIndexOf("/") + 1);
  const plan = { name, size: Number(info.size) || 0, headers: { "User-Agent": DOWNLOAD_AGENT } };
  const asked = { Cookie: `ndus=${session.ndus}`, "User-Agent": DOWNLOAD_AGENT };

  const locate = new URL(`https://${new URL(dlink).host}/rest/2.0/pcs/file`);
  const query = { ...BASE_PARAMS, method: "locatedownload", path, ver: "4.0", dtype: "0", esl: "1", ehps: "1", check_blue: "1" };
  for (const [key, value] of Object.entries(query)) locate.searchParams.set(key, value);
  try {
    const response = await fetchOrThrow(locate, { headers: asked });
    const body = (await response.json()) as Json;
    const urls = httpsUrls(body.urls);
    if (urls.length > 0) return { ...plan, urls };
  } catch {
    // Fall through to the one address every account has.
  }

  // The plain download link redirects to one file server. Followed by hand so
  // the session cookie goes to TeraBox's own host and no further.
  const hop = await fetchOrThrow(dlink, { headers: asked, redirect: "manual" });
  await hop.body?.cancel().catch(() => undefined);
  const location = hop.headers.get("location");
  const url = location && URL.canParse(location, dlink) ? new URL(location, dlink) : undefined;
  if (!url || url.protocol !== "https:") {
    throw new TeraboxError("TeraBox did not give a download address for this file.", ERRNO_BAD_RESPONSE);
  }
  return { ...plan, urls: [url.toString()] };
}

/** Creates a folder and returns the path TeraBox gave it, which differs from the one asked for if that name was taken. */
export async function makeDir(session: Session, path: string): Promise<string> {
  const body = await call(session, "/api/create", { a: "commit" }, { path, isdir: "1", block_list: "[]" });
  return typeof body.path === "string" && body.path ? body.path : path;
}

export type Change =
  | { op: "rename"; path: string; name: string }
  | { op: "move" | "copy"; path: string; dest: string }
  | { op: "delete"; path: string };

/**
 * Renames, moves, copies or deletes one file or folder inside an account.
 * Deleting sends it to the account's recycle bin. A name that is already taken
 * fails instead of being quietly changed.
 */
export async function changeFile(session: Session, change: Change): Promise<void> {
  const name = change.path.slice(change.path.lastIndexOf("/") + 1);
  const item =
    change.op === "delete"
      ? change.path
      : change.op === "rename"
        ? { path: change.path, newname: change.name }
        : { path: change.path, dest: change.dest, newname: name };
  const body = await call(
    session,
    "/api/filemanager",
    { opera: change.op, onnest: "fail" },
    { async: "0", filelist: JSON.stringify([item]), ondup: "fail" },
    [ERRNO_PARTLY_FAILED],
  );
  const failed = (Array.isArray(body.info) ? (body.info as Json[]) : []).find((entry) => Number(entry.errno ?? 0) !== 0);
  const errno = failed ? Number(failed.errno) : Number(body.errno ?? 0);
  if (errno !== 0) throw new TeraboxError(describe(errno), errno);
}
