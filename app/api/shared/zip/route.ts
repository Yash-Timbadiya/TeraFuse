import type { NextRequest } from "next/server";
import { serveZip } from "@/lib/downloads/serve";
import { within, withDirect } from "@/lib/direct";
import { Refusal } from "@/lib/respond";

export const maxDuration = 300;

/** A folder behind a direct link as one .zip: `?t=<token>&path=<path below the shared folder>`. */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  return withDirect(request, params.get("t"), async (direct) => {
    if (!direct.isDir) throw new Refusal("That is a file. Download it as it is.");
    const dir = within(direct, params.get("path"));
    return serveZip(request, direct.session, dir, dir.slice(dir.lastIndexOf("/") + 1));
  });
}
