import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { REPO, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./_landing/site";
import "./globals.css";

const sans = Plus_Jakarta_Sans({
  variable: "--font-body",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "TeraBox",
    "TeraBox download manager",
    "TeraBox multiple accounts",
    "fast TeraBox download",
    "parallel download",
    "self-hosted",
    "open source",
  ],
  authors: [{ name: "Yash Timbadiya", url: REPO }],
  creator: "Yash Timbadiya",
  category: "technology",
  // Public pages may be indexed. The dashboard and the API opt out (app/dashboard/page.tsx, app/robots.ts).
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en",
    url: "/",
    title: "TeraFuse: every TeraBox account in one drive, with fast downloads",
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "TeraFuse: every TeraBox account in one drive, with fast downloads",
    description: SITE_DESCRIPTION,
  },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

/**
 * Runs before the first paint so the page never flashes the wrong theme: the
 * saved choice wins, otherwise the system setting. The toggle lives in
 * app/ui/theme-toggle.tsx and uses the same "theme" key.
 */
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The script above adds a class to <html> before React hydrates.
    <html lang="en" className={sans.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}
