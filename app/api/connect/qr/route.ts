import { guard, limit } from "@/lib/guard";
import { fail } from "@/lib/respond";
import { seal } from "@/lib/seal";
import { QR_LIFETIME_SECONDS, startQrLogin } from "@/lib/terabox-login";
import type { QrStart } from "@/lib/types";

/**
 * Starts a QR sign-in: returns TeraBox's code as an image, and a ticket to
 * poll with. The ticket is the sign-in's state, encrypted, so the server keeps
 * nothing between the requests.
 */
export async function POST(request: Request) {
  const blocked = guard(request) ?? limit(request, "connect", 30, 600);
  if (blocked) return blocked;
  try {
    const { image, state } = await startQrLogin();
    const start: QrStart = { image, ticket: seal("qr", state, QR_LIFETIME_SECONDS + 120), expiresIn: QR_LIFETIME_SECONDS };
    return Response.json(start, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return fail(error);
  }
}
