import type { Metadata } from "next";
import { HOSTED } from "@/lib/config";
import { SITE_DESCRIPTION, SITE_NAME } from "./site";

/** Public documents shared by navigation, search metadata and the text index. */
export const POLICIES = [
  {
    path: "/privacy",
    title: "Privacy policy",
    description: HOSTED
      ? "How TeraFuse stores encrypted sessions in your browser, what passes through this server and how to remove your data."
      : "Where TeraFuse keeps account sessions and downloads on your computer, what it sends to TeraBox and how to remove your data.",
  },
  {
    path: "/terms",
    title: "Terms of use",
    description: "Read the terms for using TeraFuse, including account permissions, file sharing, acceptable use and the limits of the software.",
  },
  {
    path: "/cookies",
    title: "Cookie policy",
    description: "Which cookies and local storage settings TeraFuse uses, how long they last and how to clear them.",
  },
  {
    path: "/security",
    title: "Account security",
    description: "Protect your TeraBox sessions, check what a shared link exposes and learn how to remove access from a shared device.",
  },
] as const;

export const PUBLIC_PAGES = [
  { path: "/", title: "Manage multiple TeraBox accounts in one drive", description: SITE_DESCRIPTION },
  ...POLICIES,
] as const;

export function publicMetadata(path: (typeof PUBLIC_PAGES)[number]["path"]): Metadata {
  const page = PUBLIC_PAGES.find((entry) => entry.path === path)!;
  const title = path === "/" ? `${SITE_NAME} – ${page.title}` : `${page.title} · ${SITE_NAME}`;
  const { description } = page;
  // Nested route metadata replaces the root social card, so include it explicitly.
  const images = [{ url: "/opengraph-image", width: 1200, height: 630, alt: "TeraFuse - Your TeraBox files in one drive" }];

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: SITE_NAME, locale: "en_US", url: path, title, description, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export const HOME_UPDATED = "2026-12-17";
