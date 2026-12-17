import { cleanLabel, connect, withBook } from "@/lib/accounts";
import { PASSWORD_LOGIN } from "@/lib/config";
import { limit } from "@/lib/guard";
import { readJson, Refusal } from "@/lib/respond";
import { passwordLogin } from "@/lib/terabox-login";

export const maxDuration = 60;

/**
 * Signs in to TeraBox with `{ email, password, label? }` and connects the
 * account. The password goes to TeraBox, encrypted with TeraBox's own key, and
 * is not stored or logged; only the session TeraBox answers with is kept.
 */
export function POST(request: Request) {
  return withBook(request, async (book) => {
    if (!PASSWORD_LOGIN) throw new Refusal("Signing in with a password is turned off on this server.", 404);
    const slowed = limit(request, "password", 8, 600);
    if (slowed) return slowed;
    const body = await readJson(request);
    if (body instanceof Response) return body;

    const email = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!/^[^\s@]{1,64}@[^\s@]{1,255}$/.test(email)) throw new Refusal("Enter the email address of the TeraBox account.");
    if (!password || password.length > 200) throw new Refusal("Enter the account's password.");

    const ndus = await passwordLogin(email, password);
    const result = await connect(book, ndus, cleanLabel(body.label));
    return Response.json(result, { status: result.updated ? 200 : 201 });
  });
}
