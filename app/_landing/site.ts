/** The public repository, used by the home page and its navbar. */
export const REPO = "https://github.com/Yash-Timbadiya/TeraFuse";

export const SITE_NAME = "TeraFuse";

export const SITE_DESCRIPTION =
  "A free, open source, self-hosted dashboard that shows several TeraBox accounts as one drive and downloads big files over many connections at once.";

/**
 * Where the site is served, without a trailing slash. Canonical links, the
 * sitemap, robots.txt and the share image are built from it, so set
 * NEXT_PUBLIC_SITE_URL when the home page is hosted on a real domain.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3000").replace(/\/+$/, "");

/** The day the terms and the privacy note were last changed. */
export const LEGAL_UPDATED = "2026-12-09";
