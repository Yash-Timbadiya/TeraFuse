import type { NextRequest } from "next/server";
import { planFor } from "@/lib/downloads/relay";
import { within, withDirect } from "@/lib/direct";
import { listDir } from "@/lib/terabox";
import type { SharedListing } from "@/lib/types";

/**
 * What a direct link shows: `?t=<token>` and, inside a shared folder, `&dir=<path below it>`.
 * Paths in the answer are relative to the shared item; nothing else of the account is named.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  return withDirect(request, params.get("t"), async (direct) => {
    const base = { name: direct.name, isDir: direct.isDir, expiresAt: direct.expiresAt };
    const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

    if (!direct.isDir) {
      const plan = await planFor(direct.session, direct.root);
      const listing: SharedListing = {
        ...base,
        entries: [{ rel: "", name: plan.name, isDir: false, size: plan.size, mtime: plan.mtime }],
        truncated: false,
      };
      return Response.json(listing, { headers });
    }

    const { entries, truncated } = await listDir(direct.session, within(direct, params.get("dir")));
    const listing: SharedListing = {
      ...base,
      entries: entries
        .filter((entry) => entry.path.startsWith(`${direct.root}/`))
        .map((entry) => ({
          rel: entry.path.slice(direct.root.length + 1),
          name: entry.name,
          isDir: entry.isDir,
          size: entry.size,
          mtime: entry.mtime,
          thumb: entry.thumb,
        })),
      truncated,
    };
    return Response.json(listing, { headers });
  });
}
