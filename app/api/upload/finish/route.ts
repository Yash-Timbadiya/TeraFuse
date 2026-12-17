import { need, withBook } from "@/lib/accounts";
import { normalizeDir } from "@/lib/paths";
import { readJson, Refusal } from "@/lib/respond";
import { finishUpload } from "@/lib/terabox";
import type { UploadDone } from "@/lib/types";

/**
 * Turns uploaded parts into a file: `{ accountId, uploadId, path, size, blocks }`,
 * where `blocks` are the checksums /api/upload/part answered with, in order.
 * A name that is taken keeps both files; TeraBox adds the date to the new one.
 */
export function POST(request: Request) {
  return withBook(request, async (book) => {
    const body = await readJson(request);
    if (body instanceof Response) return body;
    const account = need(book, body.accountId);
    const path = normalizeDir(typeof body.path === "string" ? body.path : "/");
    const size = Number(body.size);
    const blocks = Array.isArray(body.blocks) ? body.blocks : [];
    const uploadId = typeof body.uploadId === "string" ? body.uploadId : "";
    if (
      path === "/" ||
      !uploadId ||
      uploadId.length > 400 ||
      !Number.isSafeInteger(size) ||
      size < 0 ||
      blocks.length === 0 ||
      blocks.length > 100_000 ||
      !blocks.every((block) => typeof block === "string" && /^[0-9a-f]{32}$/.test(block))
    ) {
      throw new Refusal("That is not an upload this app opened.");
    }
    const done: UploadDone = await finishUpload(account, { uploadId, path, size, blocks: blocks as string[] });
    return Response.json(done, { status: 201 });
  });
}
