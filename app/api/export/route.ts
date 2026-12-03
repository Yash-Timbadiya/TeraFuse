import type { NextRequest } from "next/server";
import { guard } from "@/lib/guard";
import { normalizeDir } from "@/lib/paths";
import { fail } from "@/lib/respond";
import { readAccounts } from "@/lib/store";
import { walk } from "@/lib/walk";

/**
 * The fetcher: walks every folder under `dir` and returns JSON with each
 * folder's name and total size and each file's name and size.
 *
 *   GET /api/export?account=all&dir=/            → shown in the browser
 *   GET /api/export?account=all&dir=/&download=1 → saved as a .json file
 */
export async function GET(request: NextRequest) {
  const blocked = guard(request);
  if (blocked) return blocked;

  const params = request.nextUrl.searchParams;
  const scope = params.get("account") ?? "all";
  const dir = normalizeDir(params.get("dir"));

  try {
    const accounts = await readAccounts();
    const targets = scope === "all" ? accounts : accounts.filter((a) => a.id === scope);
    if (targets.length === 0) {
      return Response.json(
        { error: scope === "all" ? "No account is connected yet." : "That account is not connected." },
        { status: 404 },
      );
    }

    const tree = await walk(targets, dir, scope === "all" ? "All accounts" : targets[0].label);
    const headers = new Headers({ "Cache-Control": "no-store" });
    if (params.get("download") === "1") {
      const stem = dir === "/" ? "terabox" : `terabox-${tree.root.name}`;
      const day = tree.generatedAt.slice(0, 10);
      const file = `${stem}-${day}.json`.replace(/[^\w.-]+/g, "_");
      headers.set("Content-Disposition", `attachment; filename="${file}"`);
    }
    return new Response(JSON.stringify(tree, null, 2), {
      headers: { ...Object.fromEntries(headers), "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error) {
    return fail(error);
  }
}
