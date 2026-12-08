"use client";

import { Suspense, use, useState, type ComponentProps } from "react";
import Link from "next/link";
import { ArrowDownToLine, Braces, FolderOpen, House, LayoutGrid, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { go, linkTo, quotaUrl, type Place } from "../client/place";
import { Confirm } from "./confirm";
import { GitHubMark } from "./github-mark";
import { Logo } from "./logo";

const REPO = "https://github.com/Yash-Timbadiya/TeraFuse";

export function Rail({ place, ...props }: { place: Place } & ComponentProps<typeof Sidebar>) {
  const { accounts, downloads } = useHub();
  const browsing = !place.connect && !place.downloads;
  const activeDownloads = downloads?.jobs.filter(isActive).length ?? 0;

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild className="data-[slot=sidebar-menu-button]:p-1.5!">
              <a {...linkTo({})}>
                <span className="flex h-8 shrink-0 items-center justify-center">
                  <Logo className="h-6 w-auto text-brand" />
                </span>
                <span className="grid flex-1 text-left leading-tight">
                  <span className="truncate text-base font-semibold text-foreground">TeraFuse</span>
                  <span className="truncate text-xs text-muted-foreground">{formatCount(accounts.length, "account")}</span>
                </span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent className="flex flex-col gap-2">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  tooltip="Connect an account"
                  className="min-w-8 bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground data-[active=true]:bg-primary data-[active=true]:text-primary-foreground"
                  isActive={place.connect}
                >
                  <a {...linkTo({ connect: true })}>
                    <Plus />
                    <span>Connect account</span>
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
            {accounts.length > 0 && (
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild tooltip="All accounts" isActive={browsing && place.scope === "all"}>
                    <a {...linkTo({})}>
                      <LayoutGrid />
                      <span>All accounts</span>
                    </a>
                  </SidebarMenuButton>
                  <SidebarMenuBadge>{accounts.length}</SidebarMenuBadge>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild tooltip="Downloads" isActive={place.downloads && !place.connect}>
                    <a {...linkTo({ downloads: true })}>
                      <ArrowDownToLine />
                      <span>Downloads</span>
                    </a>
                  </SidebarMenuButton>
                  {activeDownloads > 0 && <SidebarMenuBadge>{activeDownloads}</SidebarMenuBadge>}
                </SidebarMenuItem>
              </SidebarMenu>
            )}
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

        <SidebarGroup className="mt-auto">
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
        {accounts.length > 0 && <ExportCard />}
        <p className="px-2 pb-1 text-xs text-muted-foreground">Sessions stay on this computer, in data/accounts.json.</p>
      </SidebarFooter>
    </Sidebar>
  );
}

function ExportCard() {
  const { busy, save } = useExport("all", "/");
  return (
    <Card className="gap-3 py-4 shadow-none">
      <CardHeader className="gap-1 px-4">
        <span className="mb-2 flex size-8 items-center justify-center rounded-full bg-foreground text-background">
          <Braces className="size-4" aria-hidden="true" />
        </span>
        <CardTitle className="text-sm">Export as JSON</CardTitle>
        <CardDescription className="text-xs">Every folder and file from all accounts, with sizes.</CardDescription>
      </CardHeader>
      <CardContent className="px-4">
        <Button size="sm" className="w-full" onClick={save} disabled={busy}>
          {busy ? "Reading folders…" : "Export everything"}
        </Button>
      </CardContent>
    </Card>
  );
}

function AccountItem({ account, current }: { account: PublicAccount; current: boolean }) {
  const { refresh } = useHub();
  const { isMobile } = useSidebar();
  const [removing, setRemoving] = useState(false);

  async function remove(): Promise<string | void> {
    const result = await send(`/api/accounts/${encodeURIComponent(account.id)}`, { method: "DELETE" });
    if (!result.ok) return result.error;
    if (current) go({});
    toast.success(`${account.label} removed`, { description: "Its files are still in TeraBox." });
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
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(true)}>
            <Trash2 />
            Remove from TeraFuse…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Confirm
        open={removing}
        onOpenChange={setRemoving}
        title={`Remove ${account.label}?`}
        description="TeraFuse forgets this account and its session. The files stay in TeraBox, and you can connect it again any time with a fresh cookie."
        action="Remove account"
        busyAction="Removing…"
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
