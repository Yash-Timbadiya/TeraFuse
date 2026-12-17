import type { NextRequest } from "next/server";
import { DownloadsError, downloads } from "@/lib/downloads/manager";
import { guardLocal } from "@/lib/guard";
import { fail, readJson } from "@/lib/respond";

/** Changes any of `{ folder, connections, parallel }`. Running downloads keep what they started with. */
export async function PUT(request: NextRequest) {
  const blocked = guardLocal(request);
  if (blocked) return blocked;
  const body = await readJson(request);
  if (body instanceof Response) return body;
  try {
    const hub = await downloads();
    await hub.updateSettings({ folder: body.folder, connections: body.connections, parallel: body.parallel });
    return Response.json(hub.snapshot());
  } catch (error) {
    if (error instanceof DownloadsError) return Response.json({ error: error.message }, { status: 400 });
    return fail(error);
  }
}
