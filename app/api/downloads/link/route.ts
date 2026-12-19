import type { NextRequest } from "next/server";
import { DownloadsError, downloads } from "@/lib/downloads/manager";
import { HOSTED } from "@/lib/config";
import { prepareHostedLink, serveHostedLink } from "@/lib/downloads/hosted-link";
import { TransferError } from "@/lib/downloads/transfer";
import { guard, guardLocal, limit } from "@/lib/guard";
import { fail, readJson } from "@/lib/respond";

/**
 * Queues a file from a pasted link: `{ url: "https://…" }`. A CDN video
 * address works as well as anything else that answers with a file. The link is
 * checked once here so an expired one is refused with a reason.
 */
export async function POST(request: NextRequest) {
  const blocked = HOSTED ? guard(request) ?? limit(request, "cdn-link", 20, 60) : guardLocal(request);
  if (blocked) return blocked;
  const body = await readJson(request);
  if (body instanceof Response) return body;
  try {
    if (HOSTED) return await prepareHostedLink(request, body);
    const hub = await downloads();
    return Response.json(await hub.addLink(body.url), { status: 201 });
  } catch (error) {
    if (error instanceof DownloadsError || error instanceof TransferError) return Response.json({ error: error.message }, { status: 400 });
    return fail(error);
  }
}

export async function GET(request: NextRequest) {
  if (!HOSTED) return new Response(null, { status: 404 });
  const blocked = guard(request) ?? limit(request, "cdn-transfer", 30, 60);
  if (blocked) return blocked;
  try {
    return await serveHostedLink(request, request.nextUrl.searchParams.get("id") ?? "");
  } catch (error) {
    return fail(error);
  }
}
