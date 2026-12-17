import Link from "next/link";
import { Lock } from "lucide-react";
import { Logo } from "../ui/logo";
import { ThemeToggle } from "../ui/theme-toggle";
import { HOSTED } from "@/lib/config";
import { REPO } from "./site";

/** The site footer, shared by the home page and the legal pages. */
export function Footer() {
  return (
    <footer className="w-full bg-background landing-gutter">
      <div className="mx-auto max-w-container pt-12 pb-4">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 md:grid-cols-5">
          <div className="col-span-2 flex flex-col gap-3 sm:col-span-4 md:col-span-1">
            <div className="flex items-center gap-2">
              <Logo className="h-5 w-auto text-brand" />
              <span className="text-xl font-bold">TeraFuse</span>
            </div>
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Lock className="size-3.5 shrink-0" aria-hidden="true" />
              {HOSTED
                ? "Your sessions stay in your browser, encrypted, and are used only to reach TeraBox."
                : "Your sessions stay on this computer and go only to TeraBox."}
            </p>
          </div>
          {[
            {
              title: "Product",
              links: [
                { text: "Dashboard", href: "/dashboard" },
                HOSTED ? { text: "Shared links", href: "/dashboard?shares=1" } : { text: "Downloads", href: "/dashboard?downloads=1" },
                { text: "Setup", href: "/#setup" },
              ],
            },
            {
              title: "Project",
              links: [
                { text: "GitHub", href: REPO },
                { text: "Report a problem", href: `${REPO}/issues` },
              ],
            },
            {
              title: "Help",
              links: [
                { text: "Questions", href: "/#faq" },
                { text: "Connect an account", href: "/dashboard?connect=1" },
                { text: "Security and limits", href: `${REPO}#security-and-limits` },
              ],
            },
            {
              title: "Legal",
              links: [
                { text: "Terms of use", href: "/terms" },
                { text: "Privacy", href: "/privacy" },
                { text: "MIT licence", href: `${REPO}/blob/main/LICENSE` },
              ],
            },
          ].map((column) => (
            <div key={column.title} className="flex flex-col gap-4">
              <h3 className="pt-1 font-semibold">{column.title}</h3>
              {column.links.map((link) =>
                link.href.startsWith("http") ? (
                  <a key={link.text} href={link.href} target="_blank" rel="noreferrer" className="text-sm text-muted-foreground hover:text-foreground">
                    {link.text}
                  </a>
                ) : (
                  <Link key={link.text} href={link.href} className="text-sm text-muted-foreground hover:text-foreground">
                    {link.text}
                  </Link>
                ),
              )}
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t pt-4 text-xs text-muted-foreground sm:flex-row">
          <p>© 2026 TeraFuse contributors. Not affiliated with or endorsed by TeraBox.</p>
          <div className="flex items-center gap-2">
            <span>Theme</span>
            <ThemeToggle variant="ghost" size="icon-sm" />
          </div>
        </div>
      </div>
    </footer>
  );
}
