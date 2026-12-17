import type { NextRequest } from "next/server";
import { need, scoped, withBook } from "@/lib/accounts";
import { readJson, Refusal, toIssue } from "@/lib/respond";
import { deleteTrash, emptyTrash, listTrash, restoreTrash } from "@/lib/terabox";
import type { AccountIssue, Trash, TrashItem } from "@/lib/types";

/** What is in the recycle bins: `?account=all` or one account's id. */
export function GET(request: NextRequest) {
  return withBook(request, async (book) => {
    const items: TrashItem[] = [];
    const issues: AccountIssue[] = [];
    let truncated = false;
    await Promise.all(
      scoped(book, request.nextUrl.searchParams.get("account") ?? "all").map(async (account) => {
        try {
          const bin = await listTrash(account);
          truncated ||= bin.truncated;
          for (const record of bin.items) items.push({ accountId: account.id, ...record });
        } catch (error) {
          issues.push(toIssue(account.id, error));
        }
      }),
    );
    items.sort((a, b) => b.deletedAt - a.deletedAt);
    return Response.json({ items, issues, truncated } satisfies Trash);
  });
}

/**
 * Changes one account's recycle bin:
 *
 *   { op: "restore", accountId, ids }   back to where they were
 *   { op: "delete",  accountId, ids }   gone for good
 *   { op: "empty",   accountId }        everything in the bin, gone for good
 */
export function POST(request: NextRequest) {
  return withBook(request, async (book) => {
    const body = await readJson(request);
    if (body instanceof Response) return body;
    const account = need(book, body.accountId);
    if (body.op === "empty") return Response.json({ removed: await emptyTrash(account) });
    const ids = (Array.isArray(body.ids) ? body.ids : []).filter((id): id is string => typeof id === "string");
    if (ids.length === 0 || ids.length > 1000) throw new Refusal("Choose something in the bin first.");
    if (body.op === "restore") await restoreTrash(account, ids);
    else if (body.op === "delete") await deleteTrash(account, ids);
    else throw new Refusal("Unknown change.");
    return new Response(null, { status: 204 });
  });
}
