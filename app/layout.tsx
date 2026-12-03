import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const sans = Plus_Jakarta_Sans({
  variable: "--font-body",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TeraBox Hub",
  description: "Every file from several TeraBox accounts in one list.",
  robots: { index: false, follow: false },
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
