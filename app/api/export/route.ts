import type { NextRequest } from "next/server";
import { scoped, withBook } from "@/lib/accounts";
import { normalizeDir } from "@/lib/paths";
import { Refusal } from "@/lib/respond";
import { walk } from "@/lib/walk";

/**
 * The fetcher: walks every folder under `dir` and returns JSON with each
 * folder's name and total size and each file's name and size.
 *
 *   GET /api/export?account=all&dir=/            → shown in the browser
 *   GET /api/export?account=all&dir=/&download=1 → saved as a .json file
 */
export function GET(request: NextRequest) {
  return withBook(request, async (book) => {
    const params = request.nextUrl.searchParams;
    const scope = params.get("account") ?? "all";
    const dir = normalizeDir(params.get("dir"));

    const targets = scoped(book, scope);
    if (targets.length === 0) throw new Refusal("No account is connected yet.", 404);

    const tree = await walk(targets, dir, scope === "all" ? "All accounts" : targets[0].label);
    const headers = new Headers({ "Cache-Control": "no-store", "Content-Type": "application/json; charset=utf-8" });
    if (params.get("download") === "1") {
      const stem = dir === "/" ? "terabox" : `terabox-${tree.root.name}`;
      const day = tree.generatedAt.slice(0, 10);
      const file = `${stem}-${day}.json`.replace(/[^\w.-]+/g, "_");
      headers.set("Content-Disposition", `attachment; filename="${file}"`);
    }
    return new Response(JSON.stringify(tree, null, 2), { headers });
  });
}
