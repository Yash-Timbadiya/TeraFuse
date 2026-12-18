import Link from "next/link";
import { ArrowRight, ArrowUp, ArrowUpRight, FileText, Folder, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HOSTED } from "@/lib/config";
import { Logo } from "../ui/logo";
import { ThemeToggle } from "../ui/theme-toggle";
import { POLICIES } from "./public-pages";
import { REPO } from "./site";

const groups = [
  {
    title: "Product",
    links: [
      { title: "Dashboard", path: "/dashboard" },
      { title: "Features", path: "/#features" },
      { title: "Downloads", path: "/#downloads" },
      { title: HOSTED ? "Connect an account" : "Installation", path: "/#setup" },
    ],
  },
  {
    title: "Resources",
    links: [
      { title: "FAQ", path: "/#faq" },
      { title: "Source code", path: REPO },
      { title: "Report an issue", path: `${REPO}/issues` },
      { title: "MIT license", path: `${REPO}/blob/main/LICENSE` },
    ],
  },
  { title: "Policies & safety", links: POLICIES },
];

function ConnectBanner() {
  return (
    <div className="flex flex-col items-start gap-6 border-b py-10 sm:flex-row sm:items-center sm:justify-between sm:py-12">
      <div className="flex items-center gap-7">
        <div aria-hidden="true" className="relative hidden h-16 w-28 shrink-0 lg:block">
          {[ImageIcon, FileText, Folder].map((Icon, index) => (
            <span
              key={index}
              className="absolute grid size-14 place-items-center rounded-xl border bg-card text-link first:-rotate-12 nth-2:left-7 nth-2:-top-2 last:right-0 last:rotate-12 last:border-brand last:bg-primary last:text-primary-foreground"
            >
              <Icon className="size-6" />
            </span>
          ))}
        </div>
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">Start with one account.</h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            Add the rest whenever you like. Your files stay where they are.
          </p>
        </div>
      </div>
      <Button asChild size="lg" className="h-11 rounded-full has-[>svg]:px-5">
        <Link href="/dashboard">Open dashboard <ArrowRight /></Link>
      </Button>
    </div>
  );
}

export function Footer({ showAction = false }: { showAction?: boolean }) {
  return (
    <footer className="landing-gutter border-t bg-canvas">
      <div className="mx-auto max-w-6xl">
        {showAction && <ConnectBanner />}
        <div className="grid gap-10 py-12 lg:grid-cols-[1fr_2fr] lg:py-16">
          <div>
            <Link href="/" className="inline-flex items-center gap-2.5 text-xl font-bold tracking-tight">
              <Logo className="w-7 text-brand" />
              TeraFuse
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
              An open source file manager for multiple TeraBox accounts. Independent of TeraBox.
            </p>
            <div className="mt-4 flex items-center gap-2 text-sm">
              <span className="rounded-md bg-primary-soft px-2.5 py-1 text-xs font-medium text-link">
                {HOSTED ? "Hosted edition" : "Local edition"}
              </span>
              <ThemeToggle variant="ghost" size="icon-sm" />
            </div>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3">
            {groups.map(({ title, links }) => (
              <div key={title}>
                <h2 className="mb-4 text-sm font-semibold">{title}</h2>
                <ul className="space-y-3 text-sm text-muted-foreground">
                  {links.map(({ title, path }) => (
                    <li key={path}>
                      {path.startsWith("https:") ? (
                        <a href={path} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-link">
                          {title} <ArrowUpRight className="size-3.5" />
                        </a>
                      ) : (
                        <Link href={path} className="hover:text-link">{title}</Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t py-5 text-xs text-muted-foreground">
          <p>© 2026 TeraFuse contributors</p>
          <div className="flex items-center gap-5">
            <a href="/sitemap.xml" className="hover:text-link">Sitemap</a>
            <a href="/llms.txt" className="hover:text-link">LLMs.txt</a>
            <a href="#top" className="inline-flex items-center gap-1.5 hover:text-link">
              Back to top <ArrowUp className="size-3.5" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
