import { need, withBook } from "@/lib/accounts";
import { DIRECT_LINKS } from "@/lib/config";
import { DIRECT_DAYS, sealDirect } from "@/lib/direct";
import { normalizeDir } from "@/lib/paths";
import { readJson, Refusal } from "@/lib/respond";

/**
 * Makes a direct link to one file or folder: `{ accountId, path, isDir, days }`.
 * Answers with the token; the link is this site's /s page with the token after
 * the #. A browser does not send that part when it opens the page, so the token
 * stays out of link previews and of the Referer header. It does reach this
 * server, in the address of each listing and download the page then asks for.
 */
export function POST(request: Request) {
  return withBook(request, async (book) => {
    if (!DIRECT_LINKS) throw new Refusal("Direct links are not offered here. Make a TeraBox link instead.", 404);
    const body = await readJson(request);
    if (body instanceof Response) return body;
    const account = need(book, body.accountId);
    const path = normalizeDir(typeof body.path === "string" ? body.path : "/");
    if (path === "/") throw new Refusal("Choose a file or folder first.");
    const days = Number(body.days);
    if (!DIRECT_DAYS.includes(days)) throw new Refusal("A direct link lasts 1, 7 or 30 days.");
    return Response.json(sealDirect(account, path, body.isDir === true, days), { status: 201 });
  });
}
