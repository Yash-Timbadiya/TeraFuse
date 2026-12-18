"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, LayoutDashboard, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GitHubMark } from "../ui/github-mark";
import { Logo } from "../ui/logo";
import { ThemeToggle } from "../ui/theme-toggle";
import { REPO } from "./site";

const SECTIONS = [
  { id: "demo", label: "Demo" },
  { id: "features", label: "Features" },
  { id: "downloads", label: "Downloads" },
  { id: "setup", label: "Setup" },
  { id: "faq", label: "FAQ" },
];

const iconButton = "size-10 rounded-full text-foreground/75 hover:text-foreground [&_svg]:size-[18px]";
const sectionLink =
  "flex h-11 items-center rounded-lg px-3 text-[15px] font-medium transition-colors hover:bg-muted hover:text-link focus-visible:outline-2 focus-visible:outline-link aria-[current=location]:bg-primary-soft aria-[current=location]:text-link md:h-9 md:px-2 lg:px-3";

export function Navbar() {
  const [active, setActive] = useState("");
  const [open, setOpen] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    const sections = SECTIONS.map(({ id }) => document.getElementById(id)).filter((el) => el !== null);
    if (!sections.length) return; // The legal pages share this header.

    function update() {
      const current = sections.findLast((section) => section.getBoundingClientRect().top <= 112);
      setActive(current?.id ?? "");
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 48rem)");
    function close() {
      setOpen(false);
    }
    function closeOutside(event: Event) {
      if (event.target instanceof Node && !bar.current?.contains(event.target)) close();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        close();
        toggle.current?.focus();
      }
    }
    desktop.addEventListener("change", close);
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      desktop.removeEventListener("change", close);
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const links = SECTIONS.map(({ id, label }) => (
    <a
      key={id}
      href={`/#${id}`}
      aria-current={id === active ? "location" : undefined}
      className={sectionLink}
      onClick={() => setOpen(false)}
    >
      {label}
    </a>
  ));

  return (
    <header className="pointer-events-none sticky top-0 z-50 h-18 px-3 pt-3 sm:h-19 sm:px-6 sm:pt-4">
      <div aria-hidden="true" className="absolute inset-x-0 top-[calc(1rem+29px)] hidden border-t border-foreground/10 md:block" />
      <div
        ref={bar}
        className="pointer-events-auto relative mx-auto max-w-6xl rounded-xl border bg-card motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-3 motion-safe:duration-500 motion-safe:ease-(--ease-out)"
      >
        <div className="grid grid-cols-[1fr_auto] items-center gap-1 p-2 md:grid-cols-[1fr_auto_1fr]">
          <Link
            href="/"
            onClick={() => setOpen(false)}
            aria-label="TeraFuse home"
            className="flex items-center gap-2.5 justify-self-start rounded-lg focus-visible:outline-2 focus-visible:outline-link"
          >
            <span className="grid size-10 place-items-center rounded-lg border bg-canvas">
              <Logo className="w-6 text-brand" />
            </span>
            <span className="text-lg font-bold tracking-tight md:max-lg:hidden">TeraFuse</span>
          </Link>

          <nav aria-label="Sections" className="hidden items-center gap-1 md:flex">
            {links}
          </nav>

          <div className="flex items-center gap-1 justify-self-end">
            <Button asChild variant="ghost" size="icon" className={`${iconButton} hidden md:inline-flex`}>
              <a href={REPO} target="_blank" rel="noreferrer" aria-label="TeraFuse on GitHub">
                <GitHubMark />
              </a>
            </Button>
            <ThemeToggle variant="ghost" className={iconButton} />
            <Button asChild size="lg" className="group rounded-full max-lg:has-[>svg]:px-3 max-[400px]:size-10 md:max-lg:size-10 lg:ml-1">
              <Link href="/dashboard" aria-label="Open dashboard">
                <LayoutDashboard className="hidden size-[18px] max-[400px]:block md:max-lg:block" />
                <span className="max-[400px]:hidden md:max-lg:hidden">Dashboard</span>
                <ArrowUpRight className="size-[18px] max-[400px]:hidden md:max-lg:hidden motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
              </Link>
            </Button>
            <Button
              ref={toggle}
              type="button"
              variant="ghost"
              size="icon"
              className={`${iconButton} md:hidden`}
              aria-expanded={open}
              aria-controls={menuId}
              aria-label={open ? "Close navigation" : "Open navigation"}
              onClick={() => setOpen(!open)}
            >
              {open ? <X /> : <Menu />}
            </Button>
          </div>
        </div>

        <nav
          id={menuId}
          aria-label="Sections"
          inert={!open}
          className={`grid motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-200 md:hidden ${
            open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="overflow-hidden">
            <div className="grid max-h-[calc(100dvh-6rem)] grid-cols-2 gap-1 overflow-y-auto overscroll-contain border-t p-2">
              {links}
              <a href={REPO} target="_blank" rel="noreferrer" className={`${sectionLink} gap-1`} onClick={() => setOpen(false)}>
                GitHub <ArrowUpRight className="size-4" />
              </a>
            </div>
          </div>
        </nav>
      </div>
    </header>
  );
}
