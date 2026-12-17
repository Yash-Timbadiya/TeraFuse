/** Browser-side access to this app's own API routes. */

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string; expired: boolean };

export async function send<T>(url: string, init?: RequestInit): Promise<Result<T>> {
  try {
    const response = await fetch(url, { ...init, cache: "no-store" });
    if (response.status === 204) return { ok: true, data: undefined as T };
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: typeof body?.error === "string" ? body.error : `The request failed (${response.status}).`,
        expired: body?.expired === true,
      };
    }
    return { ok: true, data: body as T };
  } catch {
    return {
      ok: false,
      status: 0,
      error: "The app's server is not answering. Check your connection, or that the app is still running.",
      expired: false,
    };
  }
}

const cache = new Map<string, Promise<Result<unknown>>>();

/**
 * A GET whose promise is kept so components can read it with `use()`.
 *
 * `epoch` is not part of the cache key. It is the hub's refresh counter, passed
 * so that a render after `forget()` asks again: the React Compiler memoises
 * calls by their arguments and would otherwise hand back the stale promise.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function load<T>(url: string, epoch: number): Promise<Result<T>> {
  let pending = cache.get(url);
  if (!pending) {
    pending = send<unknown>(url);
    cache.set(url, pending);
  }
  return pending as Promise<Result<T>>;
}

/** Drops cached responses so the next `load` fetches again. */
export function forget(): void {
  cache.clear();
}

/** Drops one cached response, for a list that something just changed while it was off screen. */
export function forgetOne(url: string): void {
  cache.delete(url);
}
