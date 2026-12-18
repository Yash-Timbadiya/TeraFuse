import { HOSTED } from "@/lib/config";
import type { NextRequest } from "next/server";
import { need, withBook } from "@/lib/accounts";
import { serveFile } from "@/lib/downloads/serve";
import { normalizeDir } from "@/lib/paths";
import { Refusal } from "@/lib/respond";

export const maxDuration = 300;

/**
 * A file of a connected account, passed through from TeraBox:
 *
 *   GET /api/stream?account=…&path=/folder/film.mp4        shown in the browser when it is a picture, video, sound, PDF or text
 *   GET /api/stream?account=…&path=/folder/film.mp4&dl=1   saved as a download
 *
 * Ranges are honoured, so a download can resume and a video can seek.
 */
function serve(request: NextRequest) {
  return withBook(request, async (book) => {
    const params = request.nextUrl.searchParams;
    const account = need(book, params.get("account"));
    const path = normalizeDir(params.get("path"));
    if (path === "/") throw new Refusal("Choose a file first.");
    return serveFile(request, account, path, { download: params.get("dl") === "1", track: HOSTED });
  });
}

export { serve as GET, serve as HEAD };
