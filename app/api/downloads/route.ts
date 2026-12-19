import type { NextRequest } from "next/server";
import { withBook } from "@/lib/accounts";
import { HOSTED } from "@/lib/config";
import { DownloadsError, downloads } from "@/lib/downloads/manager";
import { hostedSnapshot, ownersIn } from "@/lib/downloads/hosted-list";
import { clearFinishedTransfers } from "@/lib/downloads/tracker";
import { guardLocal } from "@/lib/guard";
import { normalizeDir } from "@/lib/paths";
import { fail, readJson } from "@/lib/respond";
import { readAccounts } from "@/lib/store";
import type { DownloadRequest } from "@/lib/types";

/** The download list with live progress, and the download settings. */
export async function GET(request: NextRequest) {
  // Hosted: what the server is passing through to this browser's own downloader right now.
  if (HOSTED) return withBook(request, async (book) => Response.json(hostedSnapshot(book, request)));
  const blocked = guardLocal(request);
  if (blocked) return blocked;
  try {
    return Response.json((await downloads()).snapshot());
  } catch (error) {
    return failed(error);
  }
}

const MAX_ITEMS = 500;

function toRequest(item: unknown): DownloadRequest | null {
  if (!item || typeof item !== "object") return null;
  const { accountId, path, name, size, isDir } = item as Record<string, unknown>;
  if (typeof accountId !== "string" || typeof path !== "string" || !path.startsWith("/")) return null;
  const clean = normalizeDir(path);
  if (clean === "/" && isDir !== true) return null;
  return {
    accountId,
    path: clean,
    name: typeof name === "string" && name ? name : clean.slice(clean.lastIndexOf("/") + 1),
    size: Number(size) > 0 ? Number(size) : 0,
    isDir: isDir === true,
  };
}

/** Queues files and folders: `{ items: [{ accountId, path, name, size, isDir }] }`. */
export async function POST(request: NextRequest) {
  const blocked = guardLocal(request);
  if (blocked) return blocked;
  const body = await readJson(request);
  if (body instanceof Response) return body;

  const items = Array.isArray(body.items) ? body.items.slice(0, MAX_ITEMS).map(toRequest) : [];
  const requests = items.filter((item) => item !== null);
  if (requests.length === 0 || requests.length !== items.length) {
    return Response.json({ error: "Nothing to download was named." }, { status: 400 });
  }
  try {
    const hub = await downloads();
    return Response.json(await hub.add(requests, await readAccounts()), { status: 201 });
  } catch (error) {
    return failed(error);
  }
}

/** Whole-list actions: `{ action: "pauseAll" | "resumeAll" | "clearFinished" }`. */
export async function PATCH(request: NextRequest) {
  if (HOSTED) {
    return withBook(request, async (book) => {
      const body = await readJson(request);
      if (body instanceof Response) return body;
      if (body.action !== "clearFinished") return Response.json({ error: "Your browser pauses and resumes its own downloads." }, { status: 400 });
      clearFinishedTransfers(ownersIn(book, request));
      return Response.json(hostedSnapshot(book, request));
    });
  }
  const blocked = guardLocal(request);
  if (blocked) return blocked;
  const body = await readJson(request);
  if (body instanceof Response) return body;
  try {
    const hub = await downloads();
    if (body.action === "pauseAll") hub.pauseAll();
    else if (body.action === "resumeAll") hub.resumeAll();
    else if (body.action === "clearFinished") hub.clearFinished();
    else return Response.json({ error: "Unknown action." }, { status: 400 });
    return Response.json(hub.snapshot());
  } catch (error) {
    return failed(error);
  }
}

function failed(error: unknown): Response {
  if (error instanceof DownloadsError) return Response.json({ error: error.message }, { status: 400 });
  return fail(error);
}
