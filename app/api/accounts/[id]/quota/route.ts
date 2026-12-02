import type { NextRequest } from "next/server";
import { guard } from "@/lib/guard";
import { fail } from "@/lib/respond";
import { readAccounts } from "@/lib/store";
import { getQuota } from "@/lib/terabox";

export async function GET(request: NextRequest, ctx: RouteContext<"/api/accounts/[id]/quota">) {
  const blocked = guard(request);
  if (blocked) return blocked;
  try {
    const { id } = await ctx.params;
    const account = (await readAccounts()).find((a) => a.id === id);
    if (!account) return Response.json({ error: "That account is not connected." }, { status: 404 });
    return Response.json(await getQuota(account));
  } catch (error) {
    return fail(error);
  }
}
