/** The public repository, used by the home page and its navbar. */
export const REPO = "https://github.com/Yash-Timbadiya/TeraFuse";

export const SITE_NAME = "TeraFuse";

/** Read when the site is built, like the rest of the home page: see app/page.tsx. */
const HOSTED_SITE = (process.env.TERAFUSE_MODE ?? "").trim().toLowerCase() === "hosted";

export const SITE_DESCRIPTION = HOSTED_SITE
  ? "Search, upload and share files across multiple TeraBox accounts. Download files in parallel with TeraFuse, a free open source dashboard in your browser."
  : "Manage multiple TeraBox accounts from your computer. Search files, share folders and run parallel downloads with TeraFuse, a free open source dashboard.";

/**
 * Where the site is served, without a trailing slash. Canonical links, the
 * sitemap, robots.txt and the share image are built from it, so set
 * NEXT_PUBLIC_SITE_URL when the home page is hosted on a real domain.
 */
export const SITE_URL = new URL(process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://127.0.0.1:3000").origin;

/** The day the policy pages were last changed. */
export const LEGAL_UPDATED = "2026-12-19";
