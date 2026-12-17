"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { Archive, Copy, Ellipsis, Film, Folder, FolderInput, Image as ImageIcon, Pencil, Search, Trash2 } from "lucide-react";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import { tint } from "../client/format";
import { Logo } from "../ui/logo";
import { CountUp, EASE_IN_OUT, EASE_OUT, Reveal, RevealItem } from "./motion";

/*
 * The feature grid: five small pictures of the product, each doing one thing
 * once as it scrolls into view. Only the first tile keeps moving. Everything
 * shown is demo data, drawn with the dashboard's own tokens.
 */

const ACCOUNTS = ["Videos", "Photos", "Archive"];

/** True from the first time at least half of the picture is on screen. */
function usePlay() {
  const ref = useRef<HTMLDivElement>(null);
  const play = useInView(ref, { once: true, amount: 0.5 });
  return [ref, play] as const;
}

function Dot({ account, className }: { account: number; className?: string }) {
  return <span style={tint(account)} className={cn("size-2 shrink-0 rounded-full bg-(--acct)", className)} />;
}

function Tile({ className, title, text, children }: { className?: string; title: string; text: string; children: React.ReactNode }) {
  return (
    <RevealItem as="article" className={cn("relative flex flex-col overflow-hidden rounded-2xl border bg-card", className)}>
      <div aria-hidden="true" className="relative h-60 overflow-hidden select-none">
        <div className="absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1px)] bg-size-[16px_16px] mask-[radial-gradient(ellipse_at_center,black_20%,transparent_72%)] opacity-70" />
        {children}
      </div>
      <div className="px-6 pb-6 text-[17px] leading-snug text-pretty">
        <h3 className="inline font-semibold">{title}</h3> <p className="inline text-muted-foreground">{text}</p>
      </div>
    </RevealItem>
  );
}

/** Three wires that meet at one point, each carrying a pulse in its account's colour. Drawn 1:1, so `width` is in pixels. */
function Wires({ width, className }: { width: number; className?: string }) {
  return (
    <svg viewBox={`0 0 ${width} 144`} width={width} height={144} fill="none" className={cn("shrink-0", className)}>
      {[24, 72, 120].map((y, index) => {
        const d = `M0 ${y} C ${width * 0.55} ${y}, ${width * 0.45} 72, ${width} 72`;
        return (
          <g key={y} style={tint(index)}>
            <path d={d} className="stroke-border" strokeWidth="1" />
            <path
              d={d}
              pathLength={100}
              className="animate-flow stroke-(--acct)"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeDasharray="12 100"
              strokeDashoffset="12"
              style={{ animationDelay: `${index * -0.9}s` }}
            />
          </g>
        );
      })}
    </svg>
  );
}

const MERGED = [
  { name: "Showreels", from: [0, 2], size: "212 GB" },
  { name: "Footage", from: [0, 1, 2], size: "1.1 TB" },
  { name: "Weddings", from: [1], size: "96 GB" },
];

function MergeScene() {
  const [ref, play] = usePlay();
  return (
    <div ref={ref} className="absolute inset-0 flex items-center justify-center px-4 sm:px-10">
      <ul className="grid h-36 shrink-0 grid-rows-3 items-center">
        {ACCOUNTS.map((name, index) => (
          <motion.li
            key={name}
            initial={false}
            animate={play ? { opacity: 1, x: 0 } : { opacity: 0, x: -8 }}
            transition={{ duration: 0.5, ease: EASE_OUT, delay: index * 0.07 }}
            className="flex items-center gap-2 rounded-lg border bg-background px-2 py-2 text-xs font-medium shadow-xs sm:px-3"
          >
            <Dot account={index} />
            {name}
          </motion.li>
        ))}
      </ul>
      <Wires width={24} className="sm:hidden" />
      <Wires width={128} className="hidden sm:block" />
      <span className="relative flex size-11 shrink-0 items-center justify-center rounded-xl border bg-background shadow-sm">
        <Logo className="h-4 w-auto text-brand" />
      </span>
      <span className="h-px w-2 shrink-0 bg-border sm:w-8" />
      <div className="min-w-0 flex-1 rounded-xl border bg-background shadow-sm sm:max-w-72">
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2 text-xs">
          <span className="truncate font-medium">All accounts</span>
          <span className="text-muted-foreground max-sm:hidden">one list</span>
        </div>
        <ul className="p-1">
          {MERGED.map(({ name, from, size }, index) => (
            <motion.li
              key={name}
              initial={false}
              animate={play ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
              transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.4 + index * 0.08 }}
              className="flex items-center gap-2 px-2 py-1.5 text-xs"
            >
              <Folder className="size-4 shrink-0 fill-primary/10 text-primary" />
              <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
              <span className="flex shrink-0 -space-x-0.5">
                {from.map((account) => (
                  <Dot key={account} account={account} className="ring-2 ring-background" />
                ))}
              </span>
              <span className="w-11 shrink-0 text-right text-muted-foreground tabular-nums max-sm:hidden">{size}</span>
            </motion.li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Share of each demo account that is full. Together they leave 1.88 TB of 4 TB free, as in the dashboard shot above. */
const USED = [82, 60, 26, 44];

function SpaceScene() {
  const [ref, play] = usePlay();
  return (
    <div ref={ref} className="absolute inset-0 flex flex-col justify-center gap-5 px-6">
      <div>
        <p className="text-xs font-medium text-muted-foreground">Free across 4 accounts</p>
        <p className="mt-1 flex items-baseline gap-1.5 whitespace-nowrap">
          <CountUp value={1.88} decimals={2} className="text-5xl font-semibold tracking-tight tabular-nums" />
          <span className="text-xl font-semibold text-muted-foreground">TB</span>
        </p>
      </div>
      <ul className="grid gap-2.5">
        {USED.map((used, index) => (
          <li key={index} className="flex items-center gap-2.5">
            <Dot account={index} />
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              {/* Revealed with a clip, so the stripes keep their angle as the meter fills. */}
              <motion.span
                className="block h-full rounded-full bg-success hatch"
                style={{ width: `${used}%` }}
                initial={false}
                animate={{ clipPath: play ? "inset(0 0% 0 0 round 9999px)" : "inset(0 100% 0 0 round 9999px)" }}
                transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.15 + index * 0.08 }}
              />
            </span>
            <span className="w-7 text-right text-[11px] text-muted-foreground tabular-nums">{used}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const QUERY = "wedding";
const HITS = [
  { icon: Film, kind: "video", name: "wedding-film-4k.mkv", account: 0 },
  { icon: Archive, kind: "archive", name: "wedding-raw.part1.rar", account: 2 },
  { icon: ImageIcon, kind: "image", name: "wedding-0412.jpg", account: 1 },
];

function SearchScene() {
  const [ref, play] = usePlay();
  const reduce = useReducedMotion();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!play || reduce) return;
    let typed = 0;
    let timer = setTimeout(function type() {
      typed += 1;
      setCount(typed);
      if (typed < QUERY.length) timer = setTimeout(type, 60 + (typed % 3) * 35);
    }, 500);
    return () => clearTimeout(timer);
  }, [play, reduce]);

  const typed = reduce ? QUERY.length : count;
  const found = typed >= 3;

  return (
    <div ref={ref} className="absolute inset-x-6 top-9">
      <div className="rounded-xl border bg-background shadow-sm">
        <div className="flex h-10 items-center gap-2 px-3 text-sm">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <span className="flex min-w-0 flex-1 items-center">
            {QUERY.slice(0, typed)}
            <span className="h-4 w-px animate-caret-blink bg-primary" />
            {typed === 0 && <span className="ml-1 truncate text-muted-foreground">Search files…</span>}
          </span>
          <span className="flex shrink-0 gap-1">
            <Kbd>Ctrl</Kbd>
            <Kbd>K</Kbd>
          </span>
        </div>
        <ul className="border-t p-1">
          {HITS.map(({ icon: Icon, kind, name, account }, index) => (
            <motion.li
              key={name}
              initial={false}
              animate={found ? { opacity: 1, y: 0 } : { opacity: 0, y: 4 }}
              transition={{ duration: 0.3, ease: EASE_OUT, delay: found ? index * 0.06 : 0 }}
              className={cn("flex h-8 items-center gap-2 rounded-md px-2 text-xs", index === 0 && "bg-accent")}
            >
              <span data-kind={kind} className="flex shrink-0">
                <Icon className="size-4 text-(--k)" />
              </span>
              <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
              <Dot account={account} className="size-1.5" />
              <span className="text-muted-foreground">{ACCOUNTS[account]}</span>
            </motion.li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** The shape `GET /api/export` really returns (lib/walk.ts), cut short. */
const JSON_LINES: [indent: number, key: string, value: string][] = [
  [0, "", "{"],
  [1, "name", '"Showreels",'],
  [1, "path", '"/Showreels",'],
  [1, "size", "227633266688,"],
  [1, "fileCount", "14,"],
  [1, "files", "["],
  [2, "", '{ "name": "2026-master.mkv",'],
  [2, "", '  "size": 678428672,'],
];

function ExportScene() {
  const [ref, play] = usePlay();
  return (
    <div ref={ref} className="absolute inset-x-6 top-9 bottom-0 mask-[linear-gradient(black_62%,transparent_96%)]">
      <div className="h-full rounded-t-xl border border-b-0 bg-background font-mono text-xs shadow-sm">
        <div className="flex items-center gap-2 border-b px-3 py-2">
          <span className="rounded-sm bg-muted px-1.5 py-0.5 text-[11px] font-semibold">GET</span>
          <span className="truncate text-muted-foreground">/api/export?dir=/Showreels</span>
        </div>
        <ol className="px-3 py-2.5 leading-5">
          {JSON_LINES.map(([indent, key, value], index) => (
            <motion.li
              key={index}
              initial={false}
              animate={play ? { opacity: 1, x: 0 } : { opacity: 0, x: -6 }}
              transition={{ duration: 0.35, ease: EASE_OUT, delay: 0.2 + index * 0.07 }}
              className="truncate whitespace-pre"
              style={{ paddingLeft: `${indent * 2}ch` }}
            >
              {key && <span className="text-link">&quot;{key}&quot;</span>}
              {key && <span className="text-muted-foreground">: </span>}
              {value}
            </motion.li>
          ))}
        </ol>
      </div>
    </div>
  );
}

const ACTIONS = [
  { icon: Pencil, text: "Rename" },
  { icon: FolderInput, text: "Move to…" },
  { icon: Copy, text: "Copy to…" },
  { icon: Trash2, text: "Delete", destructive: true },
];

function TidyScene() {
  const [ref, play] = usePlay();
  return (
    <div ref={ref} className="absolute inset-x-6 top-9">
      <div className="flex items-center gap-2 rounded-xl border bg-background py-1.5 pr-1.5 pl-3 text-xs shadow-sm">
        <span data-kind="video" className="flex shrink-0">
          <Film className="size-4 text-(--k)" />
        </span>
        <span className="min-w-0 flex-1 truncate font-medium">holiday-cut.mkv</span>
        <span className="text-muted-foreground tabular-nums">2.4 GB</span>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-accent">
          <Ellipsis className="size-4" />
        </span>
      </div>
      {/* Opens from the button that owns it, then the pointer's row settles on Move. */}
      <motion.div
        initial={false}
        animate={play ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.25, ease: EASE_OUT, delay: 0.35 }}
        className="absolute top-full right-0 mt-1.5 w-40 origin-top-right rounded-lg border bg-popover p-1 text-xs shadow-md"
      >
        <motion.span
          initial={false}
          animate={{ y: play ? 28 : 0 }}
          transition={{ duration: 0.4, ease: EASE_IN_OUT, delay: 1 }}
          className="absolute inset-x-1 top-1 h-7 rounded-md bg-accent"
        />
        {ACTIONS.map(({ icon: Icon, text, destructive }) => (
          <span key={text} className={cn("relative flex h-7 items-center gap-2 px-2", destructive && "text-destructive")}>
            <Icon className={cn("size-3.5", !destructive && "text-muted-foreground")} />
            {text}
          </span>
        ))}
      </motion.div>
    </div>
  );
}

export function FeatureBento({ hosted }: { hosted: boolean }) {
  return (
    <Reveal group className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
      <Tile className="sm:col-span-2 lg:col-span-4" title="One drive." text="Every account in one list. Folders with the same path merge into one row.">
        <MergeScene />
      </Tile>
      <Tile className="lg:col-span-2" title="Space at a glance." text="Free space per account, and added up.">
        <SpaceScene />
      </Tile>
      <Tile className="lg:col-span-2" title="Search everything." text="Ctrl K finds a file by name in every account at once.">
        <SearchScene />
      </Tile>
      <Tile className="lg:col-span-2" title="Export as JSON." text={hosted ? "Any folder tree with sizes, as one file." : "Any folder tree with sizes, from the page or a local endpoint."}>
        <ExportScene />
      </Tile>
      <Tile className="lg:col-span-2" title="Upload, share, tidy up." text="Upload into the folder you are in. Share, rename, move, copy and delete from a row.">
        <TidyScene />
      </Tile>
    </Reveal>
  );
}
