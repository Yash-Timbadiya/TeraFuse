import { HOSTED } from "@/lib/config";
import type { NextRequest } from "next/server";
import { need, withBook } from "@/lib/accounts";
import { serveZip } from "@/lib/downloads/serve";
import { normalizeDir } from "@/lib/paths";

export const maxDuration = 300;

/**
 * A folder of a connected account as one .zip, built while it downloads:
 *
 *   GET /api/zip?account=…&path=/folder
 */
export function GET(request: NextRequest) {
  return withBook(request, async (book) => {
    const params = request.nextUrl.searchParams;
    const account = need(book, params.get("account"));
    const path = normalizeDir(params.get("path"));
    const name = path === "/" ? account.label : path.slice(path.lastIndexOf("/") + 1);
    return serveZip(request, account, path, name, { track: HOSTED });
  });
}
