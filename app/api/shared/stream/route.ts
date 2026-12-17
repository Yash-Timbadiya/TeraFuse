import type { NextRequest } from "next/server";
import { serveFile } from "@/lib/downloads/serve";
import { within, withDirect } from "@/lib/direct";

export const maxDuration = 300;

/** A file behind a direct link: `?t=<token>&path=<path below the shared folder>`, with `&dl=1` to save it. */
function serve(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  return withDirect(request, params.get("t"), (direct) =>
    serveFile(request, direct.session, within(direct, params.get("path")), { download: params.get("dl") === "1" }),
  );
}

export { serve as GET, serve as HEAD };
