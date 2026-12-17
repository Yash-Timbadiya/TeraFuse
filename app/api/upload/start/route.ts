import { need, withBook } from "@/lib/accounts";
import { cleanName, joinPath, normalizeDir } from "@/lib/paths";
import { readJson, Refusal } from "@/lib/respond";
import { startUpload } from "@/lib/terabox";
import type { UploadTicket } from "@/lib/types";

/**
 * Opens an upload: `{ accountId, dir, name, size }`. The browser then sends
 * the file in parts of `partBytes` to /api/upload/part and closes it with
 * /api/upload/finish. The server keeps nothing in between.
 */
export function POST(request: Request) {
  return withBook(request, async (book) => {
    const body = await readJson(request);
    if (body instanceof Response) return body;
    const account = need(book, body.accountId);
    const name = cleanName(body.name);
    if (!name) throw new Refusal('TeraBox does not take a file name that is empty or contains \\ / : * ? " < > |');
    const size = Number(body.size);
    if (!Number.isSafeInteger(size) || size < 0) throw new Refusal("That file has no size.");

    const path = joinPath(normalizeDir(typeof body.dir === "string" ? body.dir : "/"), name);
    const upload = await startUpload(account, path, size);
    const ticket: UploadTicket = { ...upload, path };
    return Response.json(ticket);
  });
}
