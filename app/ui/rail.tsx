"use client";

import { Suspense, use, useState } from "react";
import { ArrowDownToLine, Braces, Layers, LayoutGrid, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import type { PublicAccount, Quota } from "@/lib/types";
import { load, send } from "../client/data";
import { isActive } from "../client/downloads";
import { useExport } from "../client/export";
import { formatBytes, formatCount, formatShare, tint } from "../client/format";
import { useHub } from "../client/hub-context";
import { go, linkTo, quotaUrl, type Place } from "../client/place";

export function Rail({ place }: { place: Place }) {
  const { accounts, downloads } = useHub();
  const browsing = !place.connect && !place.downloads;
  const activeDownloads = downloads?.jobs.filter(isActive).length ?? 0;

  return (
    <Sidebar>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <a {...linkTo({})}>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Layers className="size-4" aria-hidden="true" />
                </span>
                <span className="grid flex-1 text-left leading-tight">
                  <span className="truncate font-semibold text-foreground">TeraBox Hub</span>
                  <span className="truncate text-xs text-muted-foreground">{formatCount(accounts.length, "account")}</span>
                </span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {accounts.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Overview</SidebarGroupLabel>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={browsing && place.scope === "all"}>
                  <a {...linkTo({})}>
                    <LayoutGrid aria-hidden="true" />
                    <span>All accounts</span>
                  </a>
                </SidebarMenuButton>
                <SidebarMenuBadge>{accounts.length}</SidebarMenuBadge>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={place.downloads && !place.connect}>
                  <a {...linkTo({ downloads: true })}>
                    <ArrowDownToLine aria-hidden="true" />
                    <span>Downloads</span>
                  </a>
                </SidebarMenuButton>
                {activeDownloads > 0 && <SidebarMenuBadge>{activeDownloads}</SidebarMenuBadge>}
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        )}

        <SidebarGroup>
          <SidebarGroupLabel>Accounts</SidebarGroupLabel>
          <SidebarMenu>
            {accounts.map((account) => (
              <AccountItem key={account.id} account={account} current={browsing && place.scope === account.id} />
            ))}
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={place.connect}>
                <a {...linkTo({ connect: true })}>
                  <Plus aria-hidden="true" />
                  <span>Connect account</span>
                </a>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        {accounts.length > 0 && <ExportCard />}
        <p className="px-2 pb-1 text-xs text-muted-foreground">Sessions stay on this computer, in data/accounts.json.</p>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function ExportCard() {
  const { busy, error, save } = useExport("all", "/");
  return (
    <Card className="gap-3 py-4 shadow-none">
      <CardHeader className="gap-1 px-4">
        <span className="mb-2 flex size-8 items-center justify-center rounded-full bg-foreground text-background">
          <Braces className="size-4" aria-hidden="true" />
        </span>
        <CardTitle className="text-sm">Export as JSON</CardTitle>
        <CardDescription className={error ? "text-xs text-destructive" : "text-xs"} role={error ? "alert" : undefined}>
          {error ?? "Every folder and file from all accounts, with sizes."}
        </CardDescription>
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
  const [confirming, setConfirming] = useState(false);
  const [problem, setProblem] = useState("");

  async function remove() {
    const result = await send(`/api/accounts/${encodeURIComponent(account.id)}`, { method: "DELETE" });
    if (!result.ok) {
      setProblem(result.error);
      return;
    }
    if (current) go({});
    refresh();
  }

  return (
    <SidebarMenuItem style={tint(account.color)}>
      <SidebarMenuButton asChild isActive={current} className="h-auto items-start py-2">
        <a {...linkTo({ scope: account.id })}>
          <span className="mt-1.5 size-2.5 shrink-0 rounded-[3px] bg-(--acct)" aria-hidden="true" />
          <span className="grid min-w-0 flex-1 gap-1.5">
            <span className="truncate leading-5">{account.label}</span>
            <Suspense fallback={<span className="text-xs text-muted-foreground">Reading space…</span>}>
              <AccountQuota account={account} />
            </Suspense>
          </span>
        </a>
      </SidebarMenuButton>

      {confirming ? (
        <div className="grid gap-2 px-2 pt-1 pb-2 pl-7 text-xs text-muted-foreground">
          <span role={problem ? "alert" : undefined}>{problem || "Remove from this app? Files stay in TeraBox."}</span>
          <span className="flex gap-1.5">
            <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={remove}>
              Remove
            </Button>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setConfirming(false)}>
              Keep
            </Button>
          </span>
        </div>
      ) : (
        <SidebarMenuAction
          showOnHover
          onClick={() => setConfirming(true)}
          aria-label={`Remove ${account.label}`}
          title="Remove account"
        >
          <X />
        </SidebarMenuAction>
      )}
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
      <span className="block h-1 overflow-hidden rounded-full bg-border" aria-hidden="true">
        <span className="block h-full origin-left rounded-full bg-(--acct)" style={{ transform: `scaleX(${share})` }} />
      </span>
      <span className="flex justify-between gap-2 text-xs font-normal text-muted-foreground">
        <span className="truncate">{formatBytes(Math.max(total - used, 0))} free</span>
        <span>{formatShare(used, total)} used</span>
      </span>
    </>
  );
}
