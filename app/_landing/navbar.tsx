"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { GitHubMark } from "../ui/github-mark";
import { Logo } from "../ui/logo";
import { ThemeToggle } from "../ui/theme-toggle";

import { REPO } from "./site";

const LINKS = [
  { text: "Features", href: "/#features" },
  { text: "Downloads", href: "/#downloads" },
  { text: "Setup", href: "/#setup" },
  { text: "Questions", href: "/#faq" },
];

/** Sticky, see-through bar that blurs the page under it, after Launch UI's navbar. */
export function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 -mb-4 landing-gutter pb-4">
      <div className="absolute left-0 h-24 w-full bg-background/15 backdrop-blur-lg fade-bottom" aria-hidden="true" />
      <nav className="relative mx-auto flex max-w-container items-center justify-between gap-4 py-4" aria-label="Main">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2 rounded-md text-xl font-bold tracking-tight">
            <Logo className="h-6 w-auto text-brand" />
            TeraFuse
          </Link>
          <ul className="hidden items-center gap-1 lg:flex">
            {LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  {link.text}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon" className="hidden sm:inline-flex">
            <a href={REPO} target="_blank" rel="noreferrer" aria-label="TeraFuse on GitHub">
              <GitHubMark className="size-5" />
            </a>
          </Button>
          <ThemeToggle variant="ghost" />
          <Button asChild className="hidden sm:inline-flex">
            <Link href="/dashboard">
              Open dashboard
              <ArrowRight />
            </Link>
          </Button>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open the menu">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="gap-0 overscroll-contain">
              <SheetTitle className="flex items-center gap-2 p-4 text-xl font-bold">
                <Logo className="h-5 w-auto text-brand" />
                TeraFuse
              </SheetTitle>
              <SheetDescription className="sr-only">Pages on this site</SheetDescription>
              <nav className="grid gap-1 px-2 text-lg font-medium" aria-label="Menu">
                {LINKS.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className="rounded-md px-2 py-2 text-muted-foreground hover:text-foreground"
                  >
                    {link.text}
                  </a>
                ))}
                <a href={REPO} target="_blank" rel="noreferrer" className="rounded-md px-2 py-2 text-muted-foreground hover:text-foreground">
                  GitHub
                </a>
              </nav>
              <div className="mt-auto p-4">
                <Button asChild size="lg" className="w-full">
                  <Link href="/dashboard">
                    Open dashboard
                    <ArrowRight />
                  </Link>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </header>
  );
}
