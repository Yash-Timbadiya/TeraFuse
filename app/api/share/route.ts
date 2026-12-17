import type { NextRequest } from "next/server";
import { need, scoped, withBook } from "@/lib/accounts";
import { normalizeDir } from "@/lib/paths";
import { readJson, Refusal, toIssue } from "@/lib/respond";
import { cancelShares, createShare, listShares, SHARE_PASSWORD, SHARE_PERIODS } from "@/lib/terabox";
import type { AccountIssue, ShareLink, ShareMade, Shares } from "@/lib/types";

/** The TeraBox links the connected accounts have made: `?account=all` or one account's id. */
export function GET(request: NextRequest) {
  return withBook(request, async (book) => {
    const links: ShareLink[] = [];
    const issues: AccountIssue[] = [];
    await Promise.all(
      scoped(book, request.nextUrl.searchParams.get("account") ?? "all").map(async (account) => {
        try {
          for (const record of await listShares(account)) links.push({ accountId: account.id, ...record });
        } catch (error) {
          issues.push(toIssue(account.id, error));
        }
      }),
    );
    links.sort((a, b) => b.createdAt - a.createdAt);
    return Response.json({ links, issues } satisfies Shares);
  });
}

const MAX_PATHS = 200;

/**
 * Makes one public TeraBox link: `{ accountId, paths, days, password? }`.
 * `days` is 1, 7, 30, or 0 for a link that lasts until it is cancelled.
 * `password` is four letters or digits; without one, anyone with the link gets in.
 */
export function POST(request: NextRequest) {
  return withBook(request, async (book) => {
    const body = await readJson(request);
    if (body instanceof Response) return body;
    const account = need(book, body.accountId);
    const paths = (Array.isArray(body.paths) ? body.paths : [])
      .filter((path): path is string => typeof path === "string")
      .map(normalizeDir)
      .filter((path) => path !== "/");
    if (paths.length === 0 || paths.length > MAX_PATHS) throw new Refusal("Choose what to share first.");
    const days = Number(body.days);
    if (!SHARE_PERIODS.includes(days)) throw new Refusal("A link can last 1, 7 or 30 days, or until it is cancelled.");
    const password = typeof body.password === "string" ? body.password.trim() : "";
    if (password && !SHARE_PASSWORD.test(password)) throw new Refusal("A link password is exactly four letters or digits.");

    const made = await createShare(account, paths, { days, password });
    return Response.json({ link: made.link, password, expiresAt: made.expiresAt } satisfies ShareMade, { status: 201 });
  });
}

/** Turns links off: `{ accountId, ids }`. The files stay where they are. */
export function DELETE(request: NextRequest) {
  return withBook(request, async (book) => {
    const body = await readJson(request);
    if (body instanceof Response) return body;
    const account = need(book, body.accountId);
    const ids = (Array.isArray(body.ids) ? body.ids : []).filter((id): id is string => typeof id === "string");
    if (ids.length === 0 || ids.length > 500) throw new Refusal("Choose a link first.");
    await cancelShares(account, ids);
    return new Response(null, { status: 204 });
  });
}
