import { TeraboxError } from "./terabox";
import type { AccountIssue, ApiError } from "./types";

export function fail(error: unknown): Response {
  if (error instanceof TeraboxError) {
    const body: ApiError = { error: error.message, expired: error.expired };
    return Response.json(body, { status: error.expired ? 401 : 502 });
  }
  console.error(error);
  const body: ApiError = { error: "Something went wrong on this computer. Check the terminal running the app." };
  return Response.json(body, { status: 500 });
}

export function toIssue(accountId: string, error: unknown): AccountIssue {
  if (error instanceof TeraboxError) return { accountId, message: error.message, expired: error.expired };
  console.error(error);
  return { accountId, message: "Unexpected error while reading this account.", expired: false };
}

/** The JSON object in a request's body, or a ready-made refusal when there is none. */
export async function readJson(request: Request): Promise<Record<string, unknown> | Response> {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return Response.json({ error: "Expected JSON." }, { status: 415 });
  }
  try {
    const body: unknown = await request.json();
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    // Falls through to the refusal below.
  }
  return Response.json({ error: "Expected a JSON object." }, { status: 400 });
}
