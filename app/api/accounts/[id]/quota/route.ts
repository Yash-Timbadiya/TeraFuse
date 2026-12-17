import type { NextRequest } from "next/server";
import { need, withBook } from "@/lib/accounts";
import { getQuota } from "@/lib/terabox";

export function GET(request: NextRequest, ctx: RouteContext<"/api/accounts/[id]/quota">) {
  return withBook(request, async (book) => {
    const { id } = await ctx.params;
    return Response.json(await getQuota(need(book, id)));
  });
}
