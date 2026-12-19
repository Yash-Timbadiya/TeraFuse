import type { NextRequest } from "next/server";
import { withBook } from "@/lib/accounts";
import { HOSTED } from "@/lib/config";
import { hostedSnapshot, ownersIn } from "@/lib/downloads/hosted-list";
import { DownloadsError, downloads } from "@/lib/downloads/manager";
import { dropTransfer } from "@/lib/downloads/tracker";
import { guardLocal } from "@/lib/guard";
import { fail, readJson } from "@/lib/respond";

/** One download: `{ action: "pause" | "resume" | "reveal" }`. Reveal opens its folder on this computer. */
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/downloads/[id]">) {
  const blocked = guardLocal(request);
  if (blocked) return blocked;
  const body = await readJson(request);
  if (body instanceof Response) return body;
  try {
    const { id } = await ctx.params;
    const hub = await downloads();
    if (body.action === "pause") hub.pause(id);
    else if (body.action === "resume") hub.resume(id);
    else if (body.action === "reveal") await hub.reveal(id);
    else return Response.json({ error: "Unknown action." }, { status: 400 });
    return Response.json(hub.snapshot());
  } catch (error) {
    return failed(error);
  }
}

/**
 * Takes a download off the list. A finished file stays on disk; an unfinished one is deleted.
 * Hosted: a running transfer is stopped, so the browser's download of it fails.
 */
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/downloads/[id]">) {
  if (HOSTED) {
    return withBook(request, async (book) => {
      const { id } = await ctx.params;
      if (!dropTransfer(ownersIn(book, request), id)) return Response.json({ error: "That download is not on the list any more." }, { status: 404 });
      return Response.json(hostedSnapshot(book, request));
    });
  }
  const blocked = guardLocal(request);
  if (blocked) return blocked;
  try {
    const { id } = await ctx.params;
    const hub = await downloads();
    await hub.remove(id);
    return Response.json(hub.snapshot());
  } catch (error) {
    return failed(error);
  }
}

function failed(error: unknown): Response {
  if (error instanceof DownloadsError) return Response.json({ error: error.message }, { status: 400 });
  return fail(error);
}
