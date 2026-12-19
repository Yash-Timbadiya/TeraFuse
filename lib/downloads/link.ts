import http from "node:http";
import https from "node:https";
import path from "node:path";
import type { IncomingMessage } from "node:http";
import type { DownloadPlan } from "../terabox";
import { TransferError } from "./transfer";

/**
 * Plans a download from a link pasted by hand: a CDN address, a TeraBox video
 * link with its token, or anything else that answers with the file itself.
 *
 * One small request asks for the first byte. Its answer says how big the file
 * is and whether the server hands out byte ranges. With ranges, the same
 * Transfer that spreads TeraBox downloads over many connections cuts this file
 * into blocks and fetches them side by side; without them the file is fetched
 * in one stream.
 *
 * Links of this kind often carry a short-lived token (zload.cc's `acctoken`,
 * for one), so nothing here is kept: every call asks the link again, and an
 * expired one is reported as something to replace rather than retried.
 */

/** What a desktop browser sends. Links copied from a browser's player usually expect it. */
const BROWSER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const PROBE_TIMEOUT_MS = 20_000;
const MAX_HOPS = 6;

export type LinkPlan = DownloadPlan & { ranges: boolean };

type Cookie = { domain: string; name: string; value: string };

/** A name that is only a name: no folder parts, nothing Windows refuses. The manager tidies it further. */
function cleanName(value: string): string {
  const base = value.split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[\u0000-\u001f<>:"|?*]/g, "_").replace(/[. ]+$/, "").trim();
  return cleaned && cleaned !== "." && cleaned !== ".." ? cleaned : "";
}

/** `Content-Disposition: attachment; filename="film.mp4"`, including the `filename*=` form for non-ASCII names. */
function fromDisposition(header: string | undefined): string {
  if (!header) return "";
  const extended = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(header);
  if (extended) {
    try {
      return cleanName(decodeURIComponent(extended[1].trim().replace(/^"|"$/g, "")));
    } catch {
      // Not valid percent-encoding; the plain filename below may still be there.
    }
  }
  const plain = /filename\s*=\s*"([^"]+)"|filename\s*=\s*([^;]+)/.exec(header);
  return plain ? cleanName((plain[1] ?? plain[2] ?? "").trim()) : "";
}

/** Script addresses such as `remote_control.php` are doors to a file, not the file's name. */
const PAGE_EXTENSION = /\.(php\d?|phtml|aspx?|jsp|cgi|do|action)$/i;

function fromAddress(url: URL): string {
  const last = url.pathname.split("/").filter(Boolean).pop() ?? "";
  let name = last;
  try {
    name = decodeURIComponent(last);
  } catch {
    // Keep the raw segment.
  }
  if (!name || PAGE_EXTENSION.test(name)) return "";
  return cleanName(name);
}

const EXTENSION_BY_TYPE: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "video/x-matroska": "mkv",
  "video/x-msvideo": "avi",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/flac": "flac",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
  "application/zip": "zip",
};

/** A readable name for a link that hides the file behind a script address and sends no filename of its own. */
function fallbackName(url: URL, contentType: string): string {
  const type = contentType.split(";")[0].trim().toLowerCase();
  let extension = EXTENSION_BY_TYPE[type];
  if (!extension) {
    // A link that names the file only in its query (`remote_control.php?file=…mp4`) still tells the extension.
    for (const value of url.searchParams.values()) {
      const found = /\.([a-z0-9]{2,5})$/i.exec(value);
      if (found) {
        extension = found[1].toLowerCase();
        break;
      }
    }
  }
  if (!extension) return "download.bin";
  const stem = type.startsWith("video/") ? "video" : type.startsWith("audio/") ? "audio" : type.startsWith("image/") ? "image" : "download";
  return `${stem}.${extension}`;
}

function rememberCookies(jar: Cookie[], url: URL, response: IncomingMessage): void {
  const raw = response.headers["set-cookie"];
  for (const line of Array.isArray(raw) ? raw : raw ? [raw] : []) {
    const [pair, ...attributes] = line.split(";");
    const eq = pair.indexOf("=");
    if (eq <= 0) continue;
    const name = pair.slice(0, eq).trim();
    const value = pair.slice(eq + 1).trim();
    const domainAttribute = attributes.map((part) => part.trim()).find((part) => /^domain=/i.test(part));
    const domain = (domainAttribute ? domainAttribute.slice(7).trim().replace(/^\./, "") : url.hostname).toLowerCase();
    const cookie = { domain, name, value };
    const existing = jar.findIndex((entry) => entry.domain === domain && entry.name === name);
    if (existing >= 0) jar[existing] = cookie;
    else jar.push(cookie);
  }
}

function cookieHeader(jar: Cookie[], hostname: string): string {
  const host = hostname.toLowerCase();
  return jar
    .filter((cookie) => host === cookie.domain || host.endsWith(`.${cookie.domain}`))
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");
}

type Probe = { response: IncomingMessage; url: URL };

/** Asks for the first byte, following redirects the way a browser would until an address answers with the file. */
type ProbeOptions = { validate: (url: URL) => void; agent: https.Agent; signal: AbortSignal };

async function open(url: URL, jar: Cookie[], hops = 0, options?: ProbeOptions): Promise<Probe> {
  options?.validate(url);
  return new Promise((resolve, reject) => {
    const headers: Record<string, string> = {
      "User-Agent": BROWSER_AGENT,
      Accept: "*/*",
      "Accept-Language": "en-US,en;q=0.9",
      // Ranges are byte offsets into the file as stored; automatic decompression would shift them.
      "Accept-Encoding": "identity",
      Range: "bytes=0-0",
    };
    const cookies = cookieHeader(jar, url.hostname);
    if (cookies) headers.Cookie = cookies;

    let settled = false;
    const finish = (action: () => void) => {
      if (settled) return;
      settled = true;
      action();
    };

    const transport = url.protocol === "http:" ? http : https;
    const request = transport.request(url, { method: "GET", headers, agent: options?.agent, signal: options?.signal }, (response) => {
      if (!options) rememberCookies(jar, url, response);
      const status = response.statusCode ?? 0;
      const location = response.headers.location;
      if (status >= 300 && status < 400 && location) {
        if (options) response.destroy();
        else response.resume();
        if (hops >= MAX_HOPS) {
          finish(() => reject(new TransferError("The link redirected too many times.")));
          return;
        }
        let next: URL;
        try {
          next = new URL(location, url);
        } catch {
          finish(() => reject(new TransferError("The link redirected to an address that cannot be opened.")));
          return;
        }
        if (next.protocol !== "http:" && next.protocol !== "https:") {
          finish(() => reject(new TransferError("The link redirected to an address that cannot be opened.")));
          return;
        }
        open(next, options ? [] : jar, hops + 1, options).then(
          (probe) => finish(() => resolve(probe)),
          (error: unknown) => finish(() => reject(error instanceof Error ? error : new Error(String(error)))),
        );
        return;
      }
      finish(() => resolve({ response, url }));
    });

    request.setTimeout(PROBE_TIMEOUT_MS, () => request.destroy(Object.assign(new Error("timed out"), { code: "ETIMEDOUT" })));
    request.on("error", (error: NodeJS.ErrnoException) => {
      const reason =
        error.code === "ENOTFOUND"
          ? "the address could not be found"
          : error.code === "ETIMEDOUT" || options?.signal.aborted
            ? "the server did not answer in time"
            : error.code === "ECONNREFUSED"
              ? "the server refused the connection"
              : error.code === "ECONNRESET"
                ? "the connection was reset"
                : "the server could not be reached";
      finish(() => reject(new TransferError(`Could not open the link: ${reason}.`)));
    });
    request.end();
  });
}

/** Reads the link's headers and returns a plan Transfer can run. Throws TransferError with a message to show the person. */
export async function planLink(link: string, options?: ProbeOptions): Promise<LinkPlan> {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    throw new TransferError("Paste a complete link, starting with http:// or https://.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new TransferError("Only http and https links can be downloaded.");
  }

  const jar: Cookie[] = [];
  const { response, url: finalUrl } = await open(url, jar, 0, options);
  const status = response.statusCode ?? 0;
  const headers = response.headers;
  // The probe asked for one byte; once its headers are in hand the connection is no longer needed.
  response.destroy();

  if (status === 401 || status === 403) {
    throw new TransferError(
      `The link refused the request (${status}). It has probably expired, or only answers the browser session it was copied from. Open it again in the browser and paste a fresh link.`,
    );
  }
  if (status === 404 || status === 410) {
    throw new TransferError(`The file is no longer at that link (${status}). It may have expired or been removed.`);
  }
  if (status === 416) {
    throw new TransferError("The link answered that the file is empty or its address is wrong (416).");
  }
  if (status !== 200 && status !== 206) {
    throw new TransferError(`The link answered with HTTP ${status} instead of the file.`);
  }

  const contentType = String(headers["content-type"] ?? "");
  const type = contentType.split(";")[0].trim().toLowerCase();
  const disposition = fromDisposition(typeof headers["content-disposition"] === "string" ? headers["content-disposition"] : undefined);
  let addressName = disposition ? "" : fromAddress(finalUrl);
  // A name taken from the address may have no extension (`/file`, `/watch/abc123`); the type says which it is.
  const kind = EXTENSION_BY_TYPE[type];
  if (addressName && kind && !path.extname(addressName)) addressName = `${addressName}.${kind}`;
  const name = disposition || addressName || fallbackName(finalUrl, type);
  // Checked before the size: a web page often arrives in chunks and never says how long it is.
  if (type === "text/html" && !/\.html?$/i.test(name)) {
    throw new TransferError(
      "That link opened a web page instead of a file. Copy the link to the file itself: it usually carries a token (like acctoken=…) or ends in the file's extension.",
    );
  }

  let size = 0;
  let ranges = false;
  if (status === 206) {
    const range = /^bytes\s+(\d+)-(\d+)\/(\d+|\*)$/i.exec(String(headers["content-range"] ?? ""));
    if (!range) throw new TransferError("The link's server answered with a byte range that could not be read.");
    if (range[3] === "*") throw new TransferError("The link's server did not say how big the file is, so it cannot be split into parts.");
    size = Number(range[3]);
    ranges = true;
  } else {
    // A 200 to a range request means the server ignores Range and always sends the whole file.
    size = Number(headers["content-length"]);
    ranges = false;
  }
  if (!Number.isFinite(size) || size <= 0) {
    throw new TransferError("The link did not say how big the file is, so it cannot be downloaded.");
  }

  const requestHeaders: Record<string, string> = { "User-Agent": BROWSER_AGENT, Accept: "*/*", "Accept-Encoding": "identity" };
  const cookies = options ? "" : cookieHeader(jar, finalUrl.hostname);
  if (cookies) requestHeaders.Cookie = cookies;

  return { name, size, urls: [finalUrl.toString()], headers: requestHeaders, mtime: 0, ranges, source: finalUrl.host };
}
