const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "::1"]);

/**
 * These routes act with the user's TeraBox sessions, so they only answer the
 * app's own page on this machine. Requests from other sites, or reaching the
 * server under any other host name, are refused.
 */
export function guard(request: Request): Response | null {
  const host = request.headers.get("host") ?? "";
  const hostname = host.replace(/:\d+$/, "").replace(/^\[|\]$/g, "");
  if (!LOCAL_HOSTNAMES.has(hostname)) return refuse();

  if (request.headers.get("sec-fetch-site") === "cross-site") return refuse();

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== host) return refuse();
    } catch {
      return refuse();
    }
  }
  return null;
}

function refuse(): Response {
  return Response.json({ error: "This app only answers its own page on localhost." }, { status: 403 });
}
