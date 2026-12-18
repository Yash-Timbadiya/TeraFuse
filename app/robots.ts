import type { MetadataRoute } from "next";
import { SITE_URL } from "./_landing/site";

/** The home page and the legal pages are public. The dashboard, direct links and API are not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/api/", "/s$", "/s?"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
