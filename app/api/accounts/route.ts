import type { NextRequest } from "next/server";
import { cleanLabel, connect, parseSession, withBook } from "@/lib/accounts";
import { limit } from "@/lib/guard";
import { readJson } from "@/lib/respond";
import { toPublic } from "@/lib/store";

export function GET(request: NextRequest) {
  return withBook(request, async (book) =>
    Response.json(book.accounts.map(toPublic), { headers: { "Cache-Control": "no-store" } }),
  );
}

/**
 * Connects an account from a pasted session: `{ cookie, label? }`. `cookie` is
 * the `ndus` value, or anything that contains it: a Cookie header, a cookie
 * extension's JSON export, a cookies.txt file.
 */
export function POST(request: NextRequest) {
  return withBook(request, async (book) => {
    const slowed = limit(request, "connect", 30, 600);
    if (slowed) return slowed;
    const body = await readJson(request);
    if (body instanceof Response) return body;

    const ndus = typeof body.cookie === "string" ? parseSession(body.cookie) : null;
    if (!ndus) {
      return Response.json(
        { error: "No ndus value was found in that. Paste the value of the cookie named ndus, or a cookie export that contains it." },
        { status: 400 },
      );
    }
    const result = await connect(book, ndus, cleanLabel(body.label));
    return Response.json(result, { status: result.updated ? 200 : 201 });
  });
}
