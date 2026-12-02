import type { NextRequest } from "next/server";
import { guard } from "@/lib/guard";
import { fail, toIssue } from "@/lib/respond";
import { readAccounts } from "@/lib/store";
import { listDir, searchFiles, TeraboxError } from "@/lib/terabox";
import type { AccountIssue, Entry, Listing } from "@/lib/types";

function normalizeDir(input: string | null): string {
  const parts = (input ?? "/").split("/").filter((part) => part && part !== "." && part !== "..");
  return `/${parts.join("/")}`;
}

/**
 * Lists one folder (`dir`) or searches by name (`q`), in one account or in all
 * of them at once. Accounts are read in parallel and fail independently: one
 * expired session becomes an entry in `issues`, not a failed request.
 */
export async function GET(request: NextRequest) {
  const blocked = guard(request);
  if (blocked) return blocked;

  const params = request.nextUrl.searchParams;
  const scope = params.get("account") ?? "all";
  const query = (params.get("q") ?? "").trim();
  const dir = normalizeDir(params.get("dir"));

  try {
    const accounts = await readAccounts();
    const targets = scope === "all" ? accounts : accounts.filter((a) => a.id === scope);
    if (scope !== "all" && targets.length === 0) {
      return Response.json({ error: "That account is not connected." }, { status: 404 });
    }

    const entries: Entry[] = [];
    const issues: AccountIssue[] = [];
    let truncated = false;

    await Promise.all(
      targets.map(async (account) => {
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
  } catch (error) {
    return fail(error);
  }
}
