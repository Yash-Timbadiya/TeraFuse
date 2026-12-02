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

const ERRNO_NOT_LOGGED_IN = -6;
const ERRNO_NOT_FOUND = -9;
const ERRNO_NEEDS_JS_TOKEN = 4000023;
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
}

function describe(errno: number): string {
  switch (errno) {
    case ERRNO_NOT_LOGGED_IN:
      return "TeraBox does not accept this session. It has expired, or the cookie value is wrong.";
    case ERRNO_NOT_FOUND:
      return "That folder does not exist in this account.";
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

function headersFor(session: Session, host: string): HeadersInit {
  return {
    Cookie: `ndus=${session.ndus}; lang=en`,
    Accept: "application/json, text/plain, */*",
    Referer: `https://${host}/main`,
    "User-Agent": USER_AGENT,
    "X-Requested-With": "XMLHttpRequest",
  };
}

async function fetchOrThrow(url: URL | string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new TeraboxError("Could not reach TeraBox (network problem or timeout).", ERRNO_NETWORK);
  }
}

type Json = Record<string, unknown>;

/** One API call, no errno interpretation. Returns the parsed body and response headers. */
async function raw(session: Session, pathname: string, params: Record<string, string>) {
  const host = hostOf(session);
  const url = new URL(`https://${host}${pathname}`);
  for (const [key, value] of Object.entries({ ...BASE_PARAMS, ...params })) url.searchParams.set(key, value);
  const jsToken = jsTokens.get(session.ndus);
  if (jsToken) url.searchParams.set("jsToken", jsToken);

  const response = await fetchOrThrow(url, { headers: headersFor(session, host) });
  if (!response.ok) {
    throw new TeraboxError(`TeraBox answered with HTTP ${response.status}.`, ERRNO_BAD_RESPONSE);
  }
  const text = await response.text();
  try {
    return { body: JSON.parse(text) as Json, headers: response.headers };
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

/** An API call that must come back with errno 0, with the two recoverable errnos retried once. */
async function call(session: Session, pathname: string, params: Record<string, string> = {}): Promise<Json> {
  let triedToken = false;
  let triedHost = false;
  for (;;) {
    const { body, headers } = await raw(session, pathname, params);
    const errno = Number(body.errno ?? 0);
    if (errno === 0) return body;

    if (errno === ERRNO_NEEDS_JS_TOKEN && !triedToken) {
      triedToken = true;
      await refreshJsToken(session);
      continue;
    }
    // A logged-in account can be told "not logged in" on the wrong regional host;
    // the reply then names the host to use.
    const prefix = headers.get("url-domain-prefix");
    if (errno === ERRNO_NOT_LOGGED_IN && prefix && /^[a-z0-9-]+$/i.test(prefix) && !triedHost) {
      triedHost = true;
      const regional = `${prefix}.terabox.com`;
      if (regional !== hostOf(session)) {
        hostOverrides.set(session.ndus, regional);
        continue;
      }
    }
    if (errno === ERRNO_NOT_LOGGED_IN) hostOverrides.delete(session.ndus);
    throw new TeraboxError(describe(errno), errno);
  }
}

/** Finds a mirror domain on which this token is logged in. */
export async function findHost(ndus: string): Promise<string> {
  let lastError: unknown = new TeraboxError(describe(ERRNO_NOT_LOGGED_IN), ERRNO_NOT_LOGGED_IN);
  let sawRejection = false;
  for (const host of HOSTS) {
    try {
      await call({ ndus, host }, "/api/check/login");
      return host;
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
