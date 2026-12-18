"use client";

import { Suspense, use, useState, type ComponentProps } from "react";
import Link from "next/link";
import { ArrowDownToLine, Braces, ChevronDown, FolderOpen, House, LayoutGrid, Link2, MoreHorizontal, Pencil, Plus, Trash2, Unlink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  useSidebar,
} from "@/components/ui/sidebar";
import type { PublicAccount, Quota } from "@/lib/types";
import { load, send } from "../client/data";
import { isActive } from "../client/downloads";
import { useExport } from "../client/export";
import { formatBytes, formatCount, formatShare, tint } from "../client/format";
import { useHub } from "../client/hub-context";
import { go, isBrowsing, linkTo, quotaUrl, type Place } from "../client/place";
import { Confirm } from "./confirm";
import { GitHubMark } from "./github-mark";
import { Logo } from "./logo";

const REPO = "https://github.com/Yash-Timbadiya/TeraFuse";

export function Rail({ place, ...props }: { place: Place } & ComponentProps<typeof Sidebar>) {
  const { accounts, downloads, config } = useHub();
  const browsing = isBrowsing(place);
  const activeDownloads = downloads?.jobs.filter(isActive).length ?? 0;

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader className="h-(--header-height) justify-center border-b px-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild className="data-[slot=sidebar-menu-button]:p-1.5!">
              <a {...linkTo({})}>
                <span className="flex h-8 shrink-0 items-center justify-center">
                  <Logo className="h-6 w-auto text-brand" />
                </span>
                <span className="grid flex-1 text-left leading-tight">
                  <span className="truncate text-lg font-bold tracking-tight text-foreground">TeraFuse</span>
                  <span className="truncate text-xs text-muted-foreground">{formatCount(accounts.length, "account")}</span>
                </span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="gap-4 px-2 pt-3 [&_[data-slot=sidebar-menu-button]]:min-h-9">
        <SidebarGroup>
          <SidebarGroupContent className="flex flex-col gap-2">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  tooltip="Connect an account"
                  className="min-w-8 justify-center bg-primary text-primary-foreground hover:bg-primary-hover hover:text-primary-foreground active:bg-primary-active active:text-primary-foreground data-[active=true]:bg-primary data-[active=true]:text-primary-foreground"
                  isActive={place.connect}
                >
                  <a {...linkTo({ connect: true })}>
                    <Plus />
                    <span>Connect account</span>
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
            <SidebarMenu>
              {accounts.length > 0 && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild tooltip="All accounts" isActive={browsing && place.scope === "all"}>
                    <a {...linkTo({})}>
                      <LayoutGrid />
                      <span>All accounts</span>
                    </a>
                  </SidebarMenuButton>
                  <SidebarMenuBadge>{accounts.length}</SidebarMenuBadge>
                </SidebarMenuItem>
              )}
              {/* A hosted server keeps no download list: the browser saves files itself. */}
              {!config.hosted && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild tooltip="Downloads" isActive={place.downloads && !place.connect}>
                    <a {...linkTo({ downloads: true })}>
                      <ArrowDownToLine />
                      <span>Downloads</span>
                    </a>
                  </SidebarMenuButton>
                  {activeDownloads > 0 && <SidebarMenuBadge>{activeDownloads}</SidebarMenuBadge>}
                </SidebarMenuItem>
              )}
              {accounts.length > 0 && (
                <>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild tooltip="Shared links" isActive={place.shares && !place.connect}>
                      <a {...linkTo({ shares: true })}>
                        <Link2 />
                        <span>Shared links</span>
                      </a>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild tooltip="Recycle bin" isActive={place.bin && !place.connect}>
                      <a {...linkTo({ bin: true })}>
                        <Trash2 />
                        <span>Recycle bin</span>
                      </a>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {accounts.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Accounts</SidebarGroupLabel>
            <SidebarMenu>
              {accounts.map((account) => (
                <AccountItem key={account.id} account={account} current={browsing && place.scope === account.id} />
              ))}
            </SidebarMenu>
          </SidebarGroup>
        )}

        <SidebarGroup className="mt-auto border-t pt-4">
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild size="sm">
                  <Link href="/">
                    <House />
                    <span>Home page</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild size="sm">
                  <a href={REPO} target="_blank" rel="noreferrer">
                    <GitHubMark />
                    <span>Source on GitHub</span>
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        {accounts.length > 0 && <ExportPanel />}
      </SidebarFooter>
    </Sidebar>
  );
}

const EXPORT_PANEL_KEY = "terafuse:sidebar-export-expanded";

function ExportPanel() {
  const { busy, save } = useExport("all", "/");
  const [expanded, setExpanded] = useState(() => {
    try {
      return localStorage.getItem(EXPORT_PANEL_KEY) !== "false";
    } catch {
      return true;
    }
  });

  function toggle() {
    setExpanded(!expanded);
    try {
      localStorage.setItem(EXPORT_PANEL_KEY, String(!expanded));
    } catch {
      // The panel can still be collapsed for this visit.
    }
  }

  return (
    <section className="rounded-xl border border-sidebar-border bg-background">
      <button
        type="button"
        className="flex w-full items-center gap-2.5 rounded-xl p-2.5 text-left text-sm font-medium outline-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring"
        aria-expanded={expanded}
        aria-controls="sidebar-export-panel"
        onClick={toggle}
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-md border bg-secondary text-link">
          <Braces className="size-4" aria-hidden="true" />
        </span>
        <span className="flex-1">Export as JSON</span>
        <ChevronDown
          className="size-4 shrink-0 text-muted-foreground motion-safe:transition-transform motion-safe:duration-150"
          style={{ transform: expanded ? "rotate(180deg)" : undefined }}
          aria-hidden="true"
        />
      </button>
      <div id="sidebar-export-panel" hidden={!expanded} className="space-y-2.5 px-3 pt-1 pb-3">
        <p className="text-xs text-muted-foreground">Files and folders from all accounts, with sizes.</p>
        <Button size="sm" variant="outline" className="w-full" onClick={save} disabled={busy}>
          <ArrowDownToLine aria-hidden="true" />
          {busy ? "Reading folders…" : "Export everything"}
        </Button>
      </div>
    </section>
  );
}

function AccountItem({ account, current }: { account: PublicAccount; current: boolean }) {
  const { refresh, setPending, config } = useHub();
  const { isMobile } = useSidebar();
  const [removing, setRemoving] = useState(false);

  async function remove(): Promise<string | void> {
    const result = await send(`/api/accounts/${encodeURIComponent(account.id)}`, { method: "DELETE" });
    if (!result.ok) return result.error;
    if (current) go({});
    toast.success(`${account.label} disconnected`, { description: "Its files are still in TeraBox." });
    refresh();
  }

  return (
    <SidebarMenuItem style={tint(account.color)}>
      <SidebarMenuButton asChild isActive={current} className="h-auto items-start py-2 pr-8">
        <a {...linkTo({ scope: account.id })}>
          <span className="mt-1.5 size-2.5 shrink-0 rounded-[3px] bg-(--acct)" aria-hidden="true" />
          <span className="grid min-w-0 flex-1 gap-1.5">
            <span className="truncate leading-5">{account.label}</span>
            <Suspense fallback={<SidebarMenuSkeleton className="h-4 px-0" />}>
              <AccountQuota account={account} />
            </Suspense>
          </span>
        </a>
      </SidebarMenuButton>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarMenuAction showOnHover className="top-2 rounded-sm data-[state=open]:bg-sidebar-accent" aria-label={`More for ${account.label}`}>
            <MoreHorizontal />
          </SidebarMenuAction>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-52 rounded-lg" side={isMobile ? "bottom" : "right"} align={isMobile ? "end" : "start"}>
          <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">{account.host}</DropdownMenuLabel>
          <DropdownMenuItem asChild>
            <a {...linkTo({ scope: account.id })}>
              <FolderOpen />
              Open its files
            </a>
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              // The name is typed in the bar above the file list, so the files come on screen first.
              go({ scope: account.id });
              setPending({ kind: "account", accountId: account.id });
            }}
          >
            <Pencil />
            Rename
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" className="whitespace-nowrap" onSelect={() => setRemoving(true)}>
            <Unlink />
            Disconnect
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Confirm
        open={removing}
        onOpenChange={setRemoving}
        title={`Disconnect ${account.label}?`}
        description={`${config.hosted ? "This browser" : "TeraFuse"} forgets this account and its session. The files stay in TeraBox, and you can connect it again any time.`}
        action="Disconnect account"
        busyAction="Disconnecting…"
        run={remove}
      />
    </SidebarMenuItem>
  );
}

function AccountQuota({ account }: { account: PublicAccount }) {
  const { epoch } = useHub();
  const result = use(load<Quota>(quotaUrl(account.id), epoch));

  if (!result.ok) {
    return (
      <span className="text-xs text-destructive">
        {result.expired ? "Session expired. Reconnect it." : "Can't read this account."}
      </span>
    );
  }

  const { total, used } = result.data;
  const share = total > 0 ? Math.min(used / total, 1) : 0;
  return (
    <>
      <span className="block h-1 overflow-hidden rounded-full bg-sidebar-border" aria-hidden="true">
        <span className="block h-full origin-left rounded-full bg-(--acct)" style={{ transform: `scaleX(${share})` }} />
      </span>
      <span className="flex justify-between gap-2 text-xs font-normal text-muted-foreground">
        <span className="truncate">{formatBytes(Math.max(total - used, 0))} free</span>
        <span>{formatShare(used, total)} used</span>
      </span>
    </>
  );
}
