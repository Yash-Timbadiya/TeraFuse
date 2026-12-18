import type { MetadataRoute } from "next";
import { HOME_UPDATED, PUBLIC_PAGES } from "./_landing/public-pages";
import { LEGAL_UPDATED, SITE_URL } from "./_landing/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PAGES.map(({ path }) => ({
    url: SITE_URL + path,
    lastModified: path === "/" ? HOME_UPDATED : LEGAL_UPDATED,
  }));
}
