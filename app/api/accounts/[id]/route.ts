import type { NextRequest } from "next/server";
import { cleanLabel, withBook } from "@/lib/accounts";
import { readJson, Refusal } from "@/lib/respond";
import { toPublic } from "@/lib/store";

/** Renames an account: `{ label }`. */
export function PATCH(request: NextRequest, ctx: RouteContext<"/api/accounts/[id]">) {
  return withBook(request, async (book) => {
    const body = await readJson(request);
    if (body instanceof Response) return body;
    const label = cleanLabel(body.label);
    if (!label) throw new Refusal("A name cannot be empty.");
    const { id } = await ctx.params;
    const account = await book.rename(id, label);
    if (!account) throw new Refusal("That account is not connected.", 404);
    return Response.json(toPublic(account));
  });
}

/** Disconnects an account. Nothing in TeraBox changes. */
export function DELETE(request: NextRequest, ctx: RouteContext<"/api/accounts/[id]">) {
  return withBook(request, async (book) => {
    const { id } = await ctx.params;
    if (!(await book.remove(id))) throw new Refusal("That account is not connected.", 404);
    return new Response(null, { status: 204 });
  });
}
