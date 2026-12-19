import { addressOf } from "../guard";
import { Refusal } from "../respond";
import { type Session } from "../terabox";
import { filesUnder } from "../walk";
import { takeRelayPlace } from "./pool";
import { planFor, relay } from "./relay";
import { ownerOf, track } from "./tracker";
import { zipStream, type ZipEntry } from "./zip";

/**
 * Answers a browser's request for a file or a folder of an account: the file
 * as it is, with ranges so downloads can resume and videos can seek, or the
 * folder as one .zip.
 */

/** Kinds a browser may show in place. Anything else is only ever saved, so a shared file can never run as a page of this site. */
const SHOWN: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  bmp: "image/bmp",
  mp4: "video/mp4",
  m4v: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  mkv: "video/x-matroska",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  flac: "audio/flac",
  wav: "audio/wav",
  ogg: "audio/ogg",
  opus: "audio/ogg",
  pdf: "application/pdf",
  txt: "text/plain; charset=utf-8",
  log: "text/plain; charset=utf-8",
  md: "text/plain; charset=utf-8",
  csv: "text/plain; charset=utf-8",
  json: "text/plain; charset=utf-8",
  srt: "text/plain; charset=utf-8",
  vtt: "text/vtt; charset=utf-8",
};

export function shownType(name: string): string | undefined {
  return SHOWN[name.slice(name.lastIndexOf(".") + 1).toLowerCase()];
}

/** A Content-Disposition value that carries any file name: a plain fallback, and the real name encoded. */
export function disposition(kind: "inline" | "attachment", name: string): string {
  const plain = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  const encoded = encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `${kind}; filename="${plain}"; filename*=UTF-8''${encoded}`;
}

function busy(): Response {
  return Response.json(
    { error: "The server is passing through as many files as it can right now. Try again in a minute." },
    { status: 503, headers: { "Retry-After": "60" } },
  );
}

/** The one range a request asks for, as [first, last] byte; null when it asks for the whole file; "bad" when it cannot be met. */
export function rangeOf(header: string | null, size: number): [number, number] | null | "bad" {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  // Several ranges at once are legal but no browser sends them for a download; the whole file is a valid answer.
  if (!match || (!match[1] && !match[2])) return null;
  if (!match[1]) {
    const last = Number(match[2]);
    if (last === 0) return "bad";
    return [Math.max(size - last, 0), size - 1];
  }
  const first = Number(match[1]);
  const last = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (first >= size || first > last) return "bad";
  return [first, last];
}

export async function serveFile(
  request: Request,
  session: Session,
  path: string,
  options: { download: boolean; track?: boolean },
): Promise<Response> {
  const plan = await planFor(session, path);
  const size = plan.size;
  const type = shownType(plan.name);
  const tag = `"${plan.md5 ?? plan.mtime}-${size}"`;

  const headers = new Headers({
    "Content-Type": type ?? "application/octet-stream",
    "Content-Disposition": disposition(type && !options.download ? "inline" : "attachment", plan.name),
    "Accept-Ranges": "bytes",
    ETag: tag,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    // Tells nginx and similar proxies to pass bytes on as they come.
    "X-Accel-Buffering": "no",
  });
  if (plan.mtime > 0) headers.set("Last-Modified", new Date(plan.mtime * 1000).toUTCString());

  // A resumed download names the version it has the start of; another version gets the whole file again.
  const condition = request.headers.get("if-range");
  const wanted = condition && condition !== tag ? null : rangeOf(request.headers.get("range"), size);
  if (wanted === "bad") {
    headers.set("Content-Range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  const [first, last] = wanted ?? [0, size - 1];
  headers.set("Content-Length", String(last - first + 1));
  if (wanted) headers.set("Content-Range", `bytes ${first}-${last}/${size}`);
  const status = wanted ? 206 : 200;

  if (request.method === "HEAD" || size === 0) return new Response(null, { status, headers });

  const who = addressOf(request);
  const release = takeRelayPlace(who);
  if (!release) return busy();
  // The browser going away stops the fetching, even if the stream was never read.
  request.signal.addEventListener("abort", release, { once: true });
  const body = relay(session, path, plan, first, last, who, release);
  // Listed on this browser's Downloads page while it goes through; a preview or a video seek is not.
  const shown = options.track && options.download
    ? track(body, { owner: ownerOf(session.ndus), path, name: plan.name, size, exact: true, start: first })
    : body;
  return new Response(shown, { status, headers });
}

const MAX_ZIP_FILES = 5000;

/** One path part of a name inside the archive: nothing that would climb out of the folder it is unpacked in. */
function zipPart(name: string): string {
  const clean = name.replace(/[\\/\u0000-\u001f]/g, "_").trim();
  return clean === "" || clean === "." || clean === ".." ? "_" : clean;
}

export async function serveZip(
  request: Request,
  account: Session & { id: string },
  dir: string,
  name: string,
  options: { track?: boolean } = {},
): Promise<Response> {
  const { files, truncated } = await filesUnder(account, dir, MAX_ZIP_FILES);
  if (truncated) {
    throw new Refusal(`That folder holds more than ${MAX_ZIP_FILES.toLocaleString("en-US")} files. Download its subfolders one at a time.`, 413);
  }
  if (files.length === 0) throw new Refusal("That folder has no files in it.", 404);

  const who = addressOf(request);
  const release = takeRelayPlace(who);
  if (!release) return busy();
  request.signal.addEventListener("abort", release, { once: true });

  const top = zipPart(name || "TeraBox");
  async function* entries(): AsyncGenerator<ZipEntry> {
    for (const file of files) {
      const plan = await planFor(account, file.path);
      yield {
        name: [top, ...file.under.map(zipPart), zipPart(file.name)].join("/"),
        mtime: plan.mtime || file.mtime,
        size: plan.size,
        open: () => (plan.size === 0 ? new ReadableStream({ start: (c) => c.close() }) : relay(account, file.path, plan, 0, plan.size - 1, who)),
      };
    }
  }

  const zip = zipStream(entries(), release);
  const total = files.reduce((sum, file) => sum + (file.size ?? 0), 0);
  const body = options.track
    ? track(zip, { owner: ownerOf(account.ndus), path: dir, name: `${top}.zip`, size: total, exact: false, start: 0 })
    : zip;
  return new Response(body, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": disposition("attachment", `${top}.zip`),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Accel-Buffering": "no",
    },
  });
}
