import type { NextRequest } from "next/server";
import { guard } from "@/lib/guard";
import { fail } from "@/lib/respond";
import { removeAccount } from "@/lib/store";

export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/accounts/[id]">) {
  const blocked = guard(request);
  if (blocked) return blocked;
  try {
    const { id } = await ctx.params;
    const removed = await removeAccount(id);
    if (!removed) return Response.json({ error: "That account is not connected." }, { status: 404 });
    return new Response(null, { status: 204 });
  } catch (error) {
    return fail(error);
  }
}
