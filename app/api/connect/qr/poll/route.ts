import { cleanLabel, connect, withBook } from "@/lib/accounts";
import { readJson } from "@/lib/respond";
import { seal, unseal } from "@/lib/seal";
import { pollQrLogin, QR_LIFETIME_SECONDS, type QrState } from "@/lib/terabox-login";
import type { QrStep } from "@/lib/types";

// One call waits up to about 25 seconds for the phone.
export const maxDuration = 60;

/**
 * Waits once for a QR sign-in to move on: `{ ticket, label? }`. Answers
 * "waiting" or "scanned" with the ticket for the next call, "expired", or
 * "done" with the account that is now connected.
 */
export function POST(request: Request) {
  return withBook(request, async (book) => {
    const body = await readJson(request);
    if (body instanceof Response) return body;
    const state = typeof body.ticket === "string" ? unseal<QrState>("qr", body.ticket) : null;
    if (!state) return Response.json({ status: "expired" } satisfies QrStep);

    const progress = await pollQrLogin(state);
    if (progress.status === "expired") return Response.json({ status: "expired" } satisfies QrStep);
    if (progress.status === "done") {
      const step: QrStep = { status: "done", ...(await connect(book, progress.ndus, cleanLabel(body.label))) };
      return Response.json(step, { status: 201 });
    }
    const step: QrStep = {
      status: progress.status,
      ticket: seal("qr", progress.state, QR_LIFETIME_SECONDS + 120),
      name: progress.state.name,
    };
    return Response.json(step);
  });
}
