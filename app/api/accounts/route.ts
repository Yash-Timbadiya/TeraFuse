import type { NextRequest } from "next/server";
import { guard } from "@/lib/guard";
import { fail } from "@/lib/respond";
import { readAccounts, saveAccount, toPublic } from "@/lib/store";
import { findHost, getProfile } from "@/lib/terabox";

export async function GET(request: NextRequest) {
  const blocked = guard(request);
  if (blocked) return blocked;
  try {
    return Response.json((await readAccounts()).map(toPublic));
  } catch (error) {
    return fail(error);
  }
}

/** Accepts the bare `ndus` value or a whole pasted Cookie header that contains it. */
function parseNdus(input: string): string | null {
  const trimmed = input.trim().replace(/^["']|["']$/g, "");
  const fromHeader = trimmed.match(/(?:^|[;\s])ndus=([^;\s]+)/);
  const value = fromHeader ? fromHeader[1] : trimmed;
  return /^[\w.~%+-]{16,512}$/.test(value) ? value : null;
}

export async function POST(request: NextRequest) {
  const blocked = guard(request);
  if (blocked) return blocked;
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return Response.json({ error: "Expected JSON." }, { status: 415 });
  }

  let payload: { cookie?: unknown; label?: unknown };
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Expected JSON." }, { status: 400 });
  }

  const ndus = typeof payload.cookie === "string" ? parseNdus(payload.cookie) : null;
  if (!ndus) {
    return Response.json(
      { error: "That does not look like an ndus cookie value. Copy the Value column of the row named ndus." },
      { status: 400 },
    );
  }
  const label = typeof payload.label === "string" ? payload.label.trim().slice(0, 40) : "";

  try {
    const host = await findHost(ndus);
    const profile = await getProfile({ ndus, host });
    const { account, updated } = await saveAccount({
      ndus,
      host,
      label,
      profileName: profile.name,
      avatar: profile.avatar,
      uk: profile.uk,
    });
    return Response.json({ account: toPublic(account), updated }, { status: updated ? 200 : 201 });
  } catch (error) {
    return fail(error);
  }
}
