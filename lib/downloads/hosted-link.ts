import { randomUUID } from "node:crypto";
import { lookup } from "node:dns";
import https from "node:https";
import type { IncomingMessage } from "node:http";
import { BlockList, isIP } from "node:net";
import { networkInterfaces } from "node:os";
import { DOWNLOAD_BLOCK_IPS, DOWNLOAD_HOSTS } from "../config";
import { addressOf } from "../guard";
import { Refusal } from "../respond";
import { planLink, type LinkPlan } from "./link";
import { takeRelayPlace } from "./pool";
import { relay } from "./relay";
import { disposition, rangeOf } from "./serve";
import { track } from "./tracker";

const BLOCKED = new BlockList();
for (const [base, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 3],
  ["168.63.129.16", 32],
] as const) BLOCKED.addSubnet(base, bits);

// Include the machine's addresses even when an interface has a globally routed IP.
for (const addresses of Object.values(networkInterfaces())) {
  for (const entry of addresses ?? []) {
    if (entry.family === "IPv4") BLOCKED.addAddress(entry.address);
  }
}
for (const address of DOWNLOAD_BLOCK_IPS) {
  if (isIP(address) === 4) BLOCKED.addAddress(address);
}

const agent = new https.Agent({
  keepAlive: true,
  maxSockets: 64,
  maxFreeSockets: 16,
  family: 4,
  lookup(host, options, callback) {
    lookup(host, { family: 4, all: true }, (error, addresses) => {
      const publicAddresses = addresses?.filter(({ address }) => !BLOCKED.check(address)) ?? [];
      if (error || publicAddresses.length === 0) {
        callback(error ?? new Error("No public IPv4 address"), "", 4);
      } else if (options.all) {
        callback(null, publicAddresses);
      } else {
        callback(null, publicAddresses[0].address, 4);
      }
    });
  },
});

function validate(url: URL): void {
  const host = url.hostname.replace(/\.$/, "");
  if (url.protocol !== "https:" || url.port || url.username || url.password || isIP(host) || !host.includes(".") ||
      /\.(?:localhost|local|internal|home\.arpa)$/.test(host)) {
    throw new Refusal("Use a public HTTPS file link without a custom port.");
  }
  if (!DOWNLOAD_HOSTS.includes("*") && !DOWNLOAD_HOSTS.includes(host)) {
    throw new Refusal("Use an HTTPS link from one of the CDN hosts shown on Downloads.");
  }
}

const COOKIE = "terafuse_downloads";
const TTL = 30 * 60 * 1000;
type Ticket = { owner: string; plan: LinkPlan; connections: number; parallel: number; expires: number };
const tickets = new Map<string, Ticket>();
const active = new Map<string, number>();

export function directOwner(request: Request): string | undefined {
  return new RegExp(`(?:^|;\\s*)${COOKIE}=(cdn-[0-9a-f-]{36})(?:;|$)`).exec(request.headers.get("cookie") ?? "")?.[1];
}

function option(value: unknown, maximum: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isInteger(value)) return fallback;
  return Math.max(1, Math.min(value, maximum));
}

export async function prepareHostedLink(request: Request, input: Record<string, unknown>): Promise<Response> {
  const url = typeof input.url === "string" ? input.url.trim() : "";
  if (!url || url.length > 16_384) throw new Refusal("Paste a complete direct file link.");
  const owner = directOwner(request) ?? `cdn-${randomUUID()}`;
  const parallel = option(input.parallel, 5, 1);
  if ((active.get(owner) ?? 0) >= parallel) throw new Refusal("Your parallel download limit is reached. Wait for a download to finish or raise the limit.", 429);
  const release = takeRelayPlace(addressOf(request));
  if (!release) throw new Refusal("The server is busy. Try again shortly.", 503);
  const plan = await planLink(url, { validate, agent, signal: AbortSignal.timeout(25_000) }).finally(release);
  const now = Date.now();
  for (const [key, ticket] of tickets) {
    if (ticket.expires <= now) tickets.delete(key);
  }
  if (tickets.size >= 2048) throw new Refusal("The server has too many prepared downloads. Try again shortly.", 503);
  const id = randomUUID();
  tickets.set(id, { owner, plan, parallel, connections: option(input.connections, 16, 4), expires: now + TTL });
  return Response.json({ href: `/api/downloads/link?id=${id}` }, {
    status: 201,
    headers: {
      "Cache-Control": "no-store",
      "Set-Cookie": `${COOKIE}=${owner}; Path=/api/downloads; Max-Age=2592000; HttpOnly; SameSite=Lax${new URL(request.url).protocol === "https:" ? "; Secure" : ""}`,
    },
  });
}

async function requestFile(url: string, headers: Record<string, string>, signal: AbortSignal): Promise<IncomingMessage> {
  validate(new URL(url));
  return new Promise((resolve, reject) => {
    const request = https.get(url, { agent, headers, signal }, resolve);
    request.setTimeout(20_000, () => request.destroy(new Error("CDN request timed out")));
    request.on("error", reject);
  });
}

export async function serveHostedLink(request: Request, id: string): Promise<Response> {
  const ticket = tickets.get(id);
  if (!ticket || ticket.expires <= Date.now() || directOwner(request) !== ticket.owner) {
    throw new Refusal("This download link has expired. Paste the original link again.", 404);
  }
  const { owner, plan, connections, parallel } = ticket;
  const requested = plan.ranges ? rangeOf(request.headers.get("range"), plan.size) : null;
  if (requested === "bad") return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${plan.size}` } });
  const who = addressOf(request);
  const count = active.get(owner) ?? 0;
  if (count >= parallel) throw new Refusal("Your parallel download limit is reached.", 429);
  const release = takeRelayPlace(who);
  if (!release) throw new Refusal("The server is busy. Try again shortly.", 503);
  active.set(owner, count + 1);
  let released = false;
  function finish() {
    if (released) return;
    released = true;
    release?.();
    const remaining = (active.get(owner) ?? 1) - 1;
    if (remaining) active.set(owner, remaining);
    else active.delete(owner);
  }

  const [first, last] = requested ?? [0, plan.size - 1];
  const headers = new Headers({
    "Content-Type": "application/octet-stream",
    "Content-Disposition": disposition("attachment", plan.name),
    "Content-Length": String(last - first + 1),
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-Accel-Buffering": "no",
  });
  if (plan.ranges) headers.set("Accept-Ranges", "bytes");
  if (requested) headers.set("Content-Range", `bytes ${first}-${last}/${plan.size}`);

  try {
    const body = plan.ranges
      ? relay(undefined, "", plan, first, last, who, finish, { connections, request: requestFile })
      : await singleStream(plan, request.signal, finish);
    const tracked = track(body, { owner, path: id, name: plan.name, size: plan.size, exact: true, start: first, source: plan.source });
    const reader = tracked.getReader();
    const stop = () => { void reader.cancel().catch(() => undefined); };
    request.signal.addEventListener("abort", stop, { once: true });
    if (request.signal.aborted) stop();
    return new Response(new ReadableStream({
      async pull(controller) {
        try {
          const next = await reader.read();
          if (next.done) controller.close();
          else controller.enqueue(next.value);
        } finally {
          if (released) request.signal.removeEventListener("abort", stop);
        }
      },
      cancel() {
        request.signal.removeEventListener("abort", stop);
        return reader.cancel();
      },
    }), { status: requested ? 206 : 200, headers });
  } catch (error) {
    finish();
    throw error;
  }
}

async function singleStream(plan: LinkPlan, signal: AbortSignal, finish: () => void): Promise<ReadableStream<Uint8Array>> {
  const response = await requestFile(plan.urls[0], plan.headers, signal).catch(() => {
    throw new Refusal("The CDN could not be reached. Try again shortly.", 502);
  });
  if (response.statusCode !== 200 || Number(response.headers["content-length"]) !== plan.size ||
      (response.headers["content-encoding"] ?? "identity") !== "identity") {
    response.destroy();
    throw new Refusal("The CDN did not return the expected file. Paste a fresh link.", 502);
  }
  const chunks = response[Symbol.asyncIterator]();
  return new ReadableStream({
    async pull(controller) {
      try {
        const chunk = await chunks.next();
        if (chunk.done) {
          finish();
          controller.close();
        } else controller.enqueue(chunk.value);
      } catch {
        finish();
        throw new Error("The CDN stopped sending the file. Try the download again.");
      }
    },
    cancel() {
      response.destroy();
      finish();
    },
  });
}
