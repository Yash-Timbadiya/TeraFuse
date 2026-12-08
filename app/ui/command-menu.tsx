"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { defaultFilter } from "cmdk";
import {
  ArrowDownToLine,
  Braces,
  FolderPlus,
  HardDrive,
  House,
  LayoutGrid,
  Moon,
  Plus,
  RotateCw,
  Search,
  Sun,
} from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { setTheme, useTheme } from "@/hooks/use-theme";
import { useExport } from "../client/export";
import { tint } from "../client/format";
import { useHub } from "../client/hub-context";
import { go, type Place } from "../client/place";
import { MOD_KEY } from "./site-header";

/** The two search items echo whatever was typed, so they always match. Everything else is filtered as usual. */
function keepSearches(value: string, search: string, keywords?: string[]) {
  return value.startsWith("search ") ? 1 : defaultFilter(value, search, keywords);
}

/**
 * Search and every place in the app, from the keyboard. It opens with ⌘K or
 * Ctrl+K and has no open animation: something used this often should be instant.
 */
export function CommandMenu({ place, open, onOpenChange }: { place: Place; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { accounts, refresh, setPending } = useHub();
  const router = useRouter();
  const theme = useTheme();
  const exportAll = useExport("all", "/");
  const [query, setQuery] = useState("");
  const scopeAccount = accounts.find((account) => account.id === place.scope);
  const text = query.trim();
  const browsing = !place.connect && !place.downloads;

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

  return (
    <CommandDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setQuery("");
        onOpenChange(next);
      }}
      title="Search and go"
      description="Search file names across accounts, or jump to a place."
      className="data-[state=closed]:animate-none data-[state=open]:animate-none sm:max-w-xl"
      showCloseButton={false}
      filter={keepSearches}
    >
      <CommandInput placeholder="Search file names, or type a place…" value={query} onValueChange={setQuery} />
      <CommandList className="overscroll-contain">
        <CommandEmpty>Type to search file names, or the name of a place.</CommandEmpty>

        {text && (
          <CommandGroup heading="Search file names">
            <CommandItem value={`search all ${text}`} onSelect={() => run(() => go({ scope: "all", q: text }))}>
              <Search />
              <span className="truncate">
                Search all accounts for <b className="font-semibold">“{text}”</b>
              </span>
              <CommandShortcut>Enter</CommandShortcut>
            </CommandItem>
            {scopeAccount && (
              <CommandItem value={`search ${scopeAccount.label} ${text}`} onSelect={() => run(() => go({ scope: scopeAccount.id, q: text }))}>
                <Search />
                <span className="truncate">
                  Search {scopeAccount.label} for <b className="font-semibold">“{text}”</b>
                </span>
              </CommandItem>
            )}
          </CommandGroup>
        )}

        <CommandGroup heading="Go to">
          <CommandItem onSelect={() => run(() => go({}))}>
            <LayoutGrid />
            All accounts
          </CommandItem>
          <CommandItem onSelect={() => run(() => go({ downloads: true }))}>
            <ArrowDownToLine />
            Downloads
          </CommandItem>
          <CommandItem onSelect={() => run(() => go({ connect: true }))}>
            <Plus />
            Connect an account
          </CommandItem>
          <CommandItem onSelect={() => run(() => router.push("/"))}>
            <House />
            TeraFuse home page
          </CommandItem>
        </CommandGroup>

        {accounts.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Accounts">
              {accounts.map((account) => (
                <CommandItem key={account.id} value={`account ${account.label}`} onSelect={() => run(() => go({ scope: account.id }))}>
                  <HardDrive style={tint(account.color)} className="text-(--acct)" />
                  {account.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        <CommandSeparator />
        <CommandGroup heading="Actions">
          {browsing && !place.q && (
            <CommandItem onSelect={() => run(() => setPending({ kind: "mkdir" }))}>
              <FolderPlus />
              New folder here
            </CommandItem>
          )}
          <CommandItem onSelect={() => run(refresh)}>
            <RotateCw />
            Refresh
          </CommandItem>
          <CommandItem onSelect={() => run(() => setTheme(theme === "dark" ? "light" : "dark"))}>
            {theme === "dark" ? <Sun /> : <Moon />}
            {theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          </CommandItem>
          {accounts.length > 0 && (
            <CommandItem onSelect={() => run(() => void exportAll.save())}>
              <Braces />
              Export everything as JSON
            </CommandItem>
          )}
        </CommandGroup>
      </CommandList>
      <p className="flex items-center gap-1.5 border-t px-3 py-2 text-xs text-muted-foreground">
        {MOD_KEY} K opens this from anywhere in the dashboard.
      </p>
    </CommandDialog>
  );
}
