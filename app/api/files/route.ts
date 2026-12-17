import type { NextRequest } from "next/server";
import { scoped, withBook } from "@/lib/accounts";
import { toIssue } from "@/lib/respond";
import { listDir, searchFiles, TeraboxError } from "@/lib/terabox";
import type { AccountIssue, Entry, Listing } from "@/lib/types";
import { normalizeDir } from "@/lib/paths";

/**
 * Lists one folder (`dir`) or searches by name (`q`), in one account or in all
 * of them at once. Accounts are read in parallel and fail independently: one
 * expired session becomes an entry in `issues`, not a failed request.
 */
export function GET(request: NextRequest) {
  return withBook(request, async (book) => {
    const params = request.nextUrl.searchParams;
    const scope = params.get("account") ?? "all";
    const query = (params.get("q") ?? "").trim();
    const dir = normalizeDir(params.get("dir"));

    const entries: Entry[] = [];
    const issues: AccountIssue[] = [];
    let truncated = false;

    await Promise.all(
      scoped(book, scope).map(async (account) => {
        try {
          const result = query ? await searchFiles(account, query) : await listDir(account, dir);
          entries.push(...result.entries);
          truncated ||= result.truncated;
        } catch (error) {
          // Across all accounts, a folder that exists in only some of them is expected.
          if (scope === "all" && !query && error instanceof TeraboxError && error.notFound) return;
          issues.push(toIssue(account.id, error));
        }
      }),
    );

    const listing: Listing = { entries, issues, truncated };
    return Response.json(listing);
  });
}
