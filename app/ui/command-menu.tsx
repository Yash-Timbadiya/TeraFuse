"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { defaultFilter } from "cmdk";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowDownToLine,
  Braces,
  CornerDownLeft,
  FolderPlus,
  HardDrive,
  House,
  LayoutGrid,
  Link2,
  Moon,
  Plus,
  RotateCw,
  Search,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { setTheme, useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";
import { useExport } from "../client/export";
import { tint } from "../client/format";
import { useHub } from "../client/hub-context";
import { go, isBrowsing, type Place } from "../client/place";
import { Logo } from "./logo";
import { MOD_KEY } from "./site-header";

/** The two search items echo whatever was typed, so they always match. Everything else is filtered as usual. */
function keepSearches(value: string, search: string, keywords?: string[]) {
  return value.startsWith("search ") ? 1 : defaultFilter(value, search, keywords);
}

/** What Enter does, read from the highlighted item's value prefix. */
function enterLabel(value: string) {
  if (value.startsWith("search ")) return "Search";
  if (value.startsWith("go ") || value.startsWith("account ")) return "Open";
  return "Run";
}

const SPRING = { type: "spring", stiffness: 520, damping: 40 } as const;

/**
 * Search and every place in the app, from the keyboard. It opens with ⌘K or
 * Ctrl+K and has no open animation: something used this often should be
 * instant. Only the highlight moves, sliding between items so the eye can
 * follow the arrow keys.
 */
export function CommandMenu({ place, open, onOpenChange }: { place: Place; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { accounts, refresh, setPending, config, pickUploads } = useHub();
  const router = useRouter();
  const theme = useTheme();
  const exportAll = useExport("all", "/");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const scopeAccount = accounts.find((account) => account.id === place.scope);
  const text = query.trim();
  const browsing = isBrowsing(place);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        onOpenChange(!open);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  function run(action: () => void) {
    onOpenChange(false);
    setQuery("");
    action();
  }

  const item = (value: string, onSelect: () => void, children: ReactNode) => (
    <MenuItem key={value} value={value} active={selected === value} onSelect={() => run(onSelect)}>
      {children}
    </MenuItem>
  );

  return (
    <CommandDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setQuery("");
        onOpenChange(next);
      }}
      title="Search and go"
      description="Search file names across accounts, or jump to a place."
      className="gap-0 rounded-2xl border bg-muted p-1 shadow-2xl ring-0 data-[state=closed]:animate-none data-[state=open]:animate-none max-sm:top-16 max-sm:translate-y-0 sm:max-w-xl dark:bg-card"
      showCloseButton={false}
      filter={keepSearches}
      value={selected}
      onValueChange={setSelected}
    >
      <CommandInput
        placeholder="Search file names, or type a place…"
        value={query}
        onValueChange={setQuery}
        wrapperClassName="h-12 border-b-0 px-3"
        className="h-12 text-[0.9375rem]"
      >
        <Kbd className="max-sm:hidden">Esc</Kbd>
      </CommandInput>

      <div className="overflow-hidden rounded-xl bg-background ring-1 ring-border">
        <CommandList className="no-scrollbar scroll-fade-y h-80 max-h-[min(20rem,60dvh)] scroll-py-2 overscroll-contain py-1">
          <CommandEmpty className="py-10 text-center text-sm text-muted-foreground">No place or action matches. Keep typing to search file names.</CommandEmpty>

          {text && (
            <CommandGroup heading="Search file names">
              {item(
                `search all ${text}`,
                () => go({ scope: "all", q: text }),
                <>
                  <Search />
                  <span className="truncate">
                    Search all accounts for <b className="font-semibold">“{text}”</b>
                  </span>
                </>,
              )}
              {scopeAccount &&
                item(
                  `search ${scopeAccount.label} ${text}`,
                  () => go({ scope: scopeAccount.id, q: text }),
                  <>
                    <Search />
                    <span className="truncate">
                      Search {scopeAccount.label} for <b className="font-semibold">“{text}”</b>
                    </span>
                  </>,
                )}
            </CommandGroup>
          )}

          <CommandGroup heading="Go to">
            {item("go All accounts", () => go({}), <><LayoutGrid />All accounts</>)}
            {!config.hosted && item("go Downloads", () => go({ downloads: true }), <><ArrowDownToLine />Downloads</>)}
            {accounts.length > 0 && item("go Shared links", () => go({ shares: true }), <><Link2 />Shared links</>)}
            {accounts.length > 0 && item("go Recycle bin deleted trash", () => go({ bin: true }), <><Trash2 />Recycle bin</>)}
            {item("go Connect an account", () => go({ connect: true }), <><Plus />Connect an account</>)}
            {item("go TeraFuse home page", () => router.push("/"), <><House />TeraFuse home page</>)}
          </CommandGroup>

          {accounts.length > 0 && (
            <>
              <CommandSeparator className="mx-2 my-1" />
              <CommandGroup heading="Accounts">
                {accounts.map((account) =>
                  item(
                    `account ${account.label}`,
                    () => go({ scope: account.id }),
                    <>
                      <HardDrive style={tint(account.color)} className="text-(--acct)" />
                      <span className="truncate">{account.label}</span>
                    </>,
                  ),
                )}
              </CommandGroup>
            </>
          )}

          <CommandSeparator className="mx-2 my-1" />
          <CommandGroup heading="Actions">
            {browsing && !place.q && item("do Upload files here", () => pickUploads("files"), <><Upload />Upload files here</>)}
            {browsing && !place.q && item("do New folder here", () => setPending({ kind: "mkdir" }), <><FolderPlus />New folder here</>)}
            {item("do Refresh", refresh, <><RotateCw />Refresh</>)}
            {item(
              "do Switch theme light dark mode",
              () => setTheme(theme === "dark" ? "light" : "dark"),
              <>
                {theme === "dark" ? <Sun /> : <Moon />}
                {theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              </>,
            )}
            {accounts.length > 0 && item("do Export everything as JSON", () => void exportAll.save(), <><Braces />Export everything as JSON</>)}
          </CommandGroup>
        </CommandList>
      </div>

      <div className="flex h-10 items-center justify-between gap-3 px-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-2">
          <Logo className="size-4 text-brand" />
          <span className="max-sm:hidden">
            {MOD_KEY} K opens this anywhere
          </span>
        </span>
        <span className="flex items-center gap-2 font-medium text-foreground">
          {selected ? enterLabel(selected) : "Open"}
          <KbdGroup>
            <Kbd>
              <CornerDownLeft />
            </Kbd>
          </KbdGroup>
        </span>
      </div>
    </CommandDialog>
  );
}

function MenuItem({ value, active, onSelect, children }: { value: string; active: boolean; onSelect: () => void; children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  return (
    <CommandItem
      value={value}
      onSelect={onSelect}
      className={cn("isolate h-10 gap-3 rounded-lg px-3 data-[selected=true]:bg-transparent", active && "text-foreground")}
    >
      {active && (
        <motion.span
          aria-hidden
          layoutId="command-menu-highlight"
          className="absolute inset-0 -z-10 rounded-lg bg-accent"
          transition={reduceMotion ? { duration: 0 } : SPRING}
        />
      )}
      {children}
    </CommandItem>
  );
}
