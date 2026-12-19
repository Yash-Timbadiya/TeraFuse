import type { MouseEvent } from "react";

/** Where the user is looking. Kept in the URL so back, forward and reload all work. */
export type Place = {
  /** An account id, or "all" for every account merged. */
  scope: string;
  dir: string;
  q: string;
  connect: boolean;
  /** The download list, in place of the files. */
  downloads: boolean;
  /** The links the accounts have shared. */
  shares: boolean;
  /** The accounts' recycle bins. */
  bin: boolean;
};

/** True when the files themselves are on screen, not one of the other pages. */
export function isBrowsing(place: Place): boolean {
  return !place.connect && !place.downloads && !place.shares && !place.bin;
}

/** The dashboard's address. The landing page lives at "/". */
export const DASHBOARD = "/dashboard";

export function hrefFor(place: Partial<Place>): string {
  const params = new URLSearchParams();
  if (place.connect) {
    params.set("connect", "1");
  } else if (place.downloads) {
    params.set("downloads", "1");
  } else if (place.shares) {
    params.set("shares", "1");
  } else if (place.bin) {
    params.set("bin", "1");
  } else {
    if (place.scope && place.scope !== "all") params.set("a", place.scope);
    if (place.q) params.set("q", place.q);
    else if (place.dir && place.dir !== "/") params.set("dir", place.dir);
  }
  const query = params.toString();
  return query ? `${DASHBOARD}?${query}` : DASHBOARD;
}

export function go(place: Partial<Place>): void {
  if (window.location.pathname === "/downloads") {
    if (!place.downloads) window.location.assign(hrefFor(place));
    return;
  }
  window.history.pushState(null, "", hrefFor(place));
  window.scrollTo({ top: 0 });
}

/** Props for an <a> that navigates in place but still supports open-in-new-tab. */
export function linkTo(place: Partial<Place>) {
  return {
    href: hrefFor(place),
    onClick(event: MouseEvent<HTMLAnchorElement>) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      go(place);
    },
  };
}

export function parentOf(path: string): string {
  const cut = path.lastIndexOf("/");
  return cut <= 0 ? "/" : path.slice(0, cut);
}

export function listingUrl(place: Place): string {
  const params = new URLSearchParams({ account: place.scope });
  if (place.q) params.set("q", place.q);
  else params.set("dir", place.dir);
  return `/api/files?${params}`;
}

/** A file passed through from TeraBox: shown in the browser when it can be, or saved with `download`. */
export function streamUrl(accountId: string, path: string, download = false): string {
  return `/api/stream?${new URLSearchParams({ account: accountId, path })}${download ? "&dl=1" : ""}`;
}

export function zipUrl(accountId: string, path: string): string {
  return `/api/zip?${new URLSearchParams({ account: accountId, path })}`;
}

export function joinDir(dir: string, name: string): string {
  return `${dir === "/" ? "" : dir}/${name}`;
}

/** Every working TeraBox link of every account. */
export const SHARES_URL = "/api/share?account=all";

export function quotaUrl(accountId: string): string {
  return `/api/accounts/${encodeURIComponent(accountId)}/quota`;
}
