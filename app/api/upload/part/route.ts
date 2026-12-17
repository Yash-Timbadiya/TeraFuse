import type { NextRequest } from "next/server";
import { need, withBook } from "@/lib/accounts";
import { normalizeDir } from "@/lib/paths";
import { Refusal } from "@/lib/respond";
import { isTeraboxHost, uploadPart } from "@/lib/terabox";

export const maxDuration = 120;

/** The largest part TeraBox's own apps send (for files far beyond the free 4 GB limit), with room for nothing more. */
const MAX_PART_BYTES = 32 * 1024 * 1024;

/**
 * One part of a file, as the raw request body:
 *
 *   POST /api/upload/part?account=…&host=…&uploadId=…&path=…&part=0
 *
 * It is passed straight on to TeraBox's upload server, which the browser
 * cannot reach itself. Answers with the part's checksum for /api/upload/finish.
 */
export function POST(request: NextRequest) {
  return withBook(request, async (book) => {
    const params = request.nextUrl.searchParams;
    const account = need(book, params.get("account"));
    const host = params.get("host") ?? "";
    const uploadId = params.get("uploadId") ?? "";
    const path = normalizeDir(params.get("path"));
    const part = Number(params.get("part"));
    if (!isTeraboxHost(host) || !uploadId || uploadId.length > 400 || path === "/" || !Number.isInteger(part) || part < 0 || part > 100_000) {
      throw new Refusal("That is not a part of an upload this app opened.");
    }
    if (Number(request.headers.get("content-length") ?? 0) > MAX_PART_BYTES) throw new Refusal("That part is too large.", 413);

    const data = new Uint8Array(await request.arrayBuffer());
    if (data.length > MAX_PART_BYTES) throw new Refusal("That part is too large.", 413);
    const md5 = await uploadPart(account, { host, uploadId, path, part }, data);
    return Response.json({ md5 });
  });
}
