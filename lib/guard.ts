import { HOSTED } from "./config";
import { checkSecret, SetupError } from "./seal";

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "::1"]);

/**
 * The API acts with people's TeraBox sessions, so it only answers the app's own
 * page. A request another website made a browser send is refused.
 *
 * Local mode goes further: the server must have been reached as localhost, so
 * nothing else on the network can use the accounts saved on this computer.
 * Hosted mode has a public address; there each browser only ever reaches the
 * accounts in its own cookies.
 */
export function sameSite(request: Request): Response | null {
  const host = request.headers.get("host") ?? "";
  if (!HOSTED) {
    const hostname = host.replace(/:\d+$/, "").replace(/^\[|\]$/g, "");
    if (!LOCAL_HOSTNAMES.has(hostname)) return refuse();
  }

  if (request.headers.get("sec-fetch-site") === "cross-site") return refuse();

  const origin = request.headers.get("origin");
  if (origin) {
    // Behind a reverse proxy the public name arrives in X-Forwarded-Host.
    const names = HOSTED ? [host, request.headers.get("x-forwarded-host") ?? ""] : [host];
    try {
      if (!names.includes(new URL(origin).host)) return refuse();
    } catch {
      return refuse();
    }
  }
  return null;
}

/** `sameSite`, and in hosted mode also that the server has the secret it needs to read anyone's accounts. */
export function guard(request: Request): Response | null {
  const blocked = sameSite(request);
  if (blocked) return blocked;
  if (HOSTED) {
    try {
      checkSecret();
    } catch (error) {
      if (error instanceof SetupError) return Response.json({ error: error.message }, { status: 503 });
      throw error;
    }
  }
  return null;
}

/**
 * For routes that work with this computer's disk: the download list, its
 * folder, the folder picker. A hosted server has no disk of the visitor's, so
 * there they do not exist.
 */
export function guardLocal(request: Request): Response | null {
  if (HOSTED) return Response.json({ error: "On this site your browser saves downloads itself." }, { status: 404 });
  return guard(request);
}

function refuse(): Response {
  return Response.json(
    { error: HOSTED ? "This app only answers its own pages." : "This app only answers its own page on localhost." },
    { status: 403 },
  );
}

type Window = { count: number; resetAt: number };
const windows = new Map<string, Window>();
const MAX_WINDOWS = 20_000;

/** The visitor's address as the nearest proxy reports it. The first entry of X-Forwarded-For is whatever the visitor sent, so it is not used. */
export function addressOf(request: Request): string {
  return request.headers.get("x-real-ip")?.trim() || request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "direct";
}

/**
 * A simple brake for hosted mode: at most `max` requests of one kind per
 * visitor address in `seconds`. It counts in this process's memory, so it slows
 * a script down rather than stopping a determined one; a reverse proxy in front
 * is the place for real rate limits. Local mode is never limited.
 */
export function limit(request: Request, kind: string, max: number, seconds: number): Response | null {
  if (!HOSTED) return null;
  const key = `${kind}\n${addressOf(request)}`;
  const now = Date.now();

  const window = windows.get(key);
  if (!window || window.resetAt <= now) {
    if (windows.size >= MAX_WINDOWS) {
      for (const [name, old] of windows) if (old.resetAt <= now) windows.delete(name);
      if (windows.size >= MAX_WINDOWS) windows.clear();
    }
    windows.set(key, { count: 1, resetAt: now + seconds * 1000 });
    return null;
  }
  if (++window.count <= max) return null;
  const wait = Math.ceil((window.resetAt - now) / 1000);
  return Response.json(
    { error: `Too many tries. Wait ${wait > 90 ? `${Math.ceil(wait / 60)} minutes` : `${wait} seconds`} and try again.` },
    { status: 429, headers: { "Retry-After": String(wait) } },
  );
}
