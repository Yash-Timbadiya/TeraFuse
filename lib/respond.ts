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
