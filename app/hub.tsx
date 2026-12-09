"use client";

import { use, useState, useTransition, type CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { PublicAccount } from "@/lib/types";
import { forget, load } from "./client/data";
import { useDownloadFeed } from "./client/downloads";
import { HubContext, type Pending } from "./client/hub-context";
import type { Place } from "./client/place";
import { Browser } from "./ui/browser";
import { CommandMenu } from "./ui/command-menu";
import { Connect } from "./ui/connect";
import { Downloads } from "./ui/downloads";
import { Rail } from "./ui/rail";
import { SiteHeader } from "./ui/site-header";

/** The sizes dashboard-01 uses: a wide sidebar and a 48px header. */
const FRAME = {
  "--sidebar-width": "calc(var(--spacing) * 72)",
  "--header-height": "calc(var(--spacing) * 12)",
} as CSSProperties;

export default function Hub() {
  const [epoch, setEpoch] = useState(0);
  const [refreshing, startRefresh] = useTransition();
  const [pending, setPending] = useState<Pending | null>(null);
  const [searching, setSearching] = useState(false);
  const feed = useDownloadFeed();
  const params = useSearchParams();
  const result = use(load<PublicAccount[]>("/api/accounts", epoch));

  function refresh() {
    forget();
    // As a transition, what is on screen stays put until the fresh data arrives.
    startRefresh(() => setEpoch((current) => current + 1));
  }

  if (!result.ok) {
    return (
      <main className="grid min-h-dvh place-items-center bg-canvas p-4">
        <Empty className="max-w-md border bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CircleAlert />
            </EmptyMedia>
            <EmptyTitle>The account list could not be read</EmptyTitle>
            <EmptyDescription>{result.error}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={refresh} disabled={refreshing}>
              Try again
            </Button>
          </EmptyContent>
        </Empty>
      </main>
    );
  }

  const accounts = result.data;
  const requested = params.get("a") ?? "all";
  const place: Place = {
    scope: accounts.some((account) => account.id === requested) ? requested : "all",
    dir: params.get("dir") || "/",
    q: (params.get("q") ?? "").trim(),
    connect: params.has("connect") || (accounts.length === 0 && !params.has("downloads")),
    downloads: params.has("downloads"),
  };
  const view = place.connect ? <Connect /> : place.downloads ? <Downloads /> : <Browser place={place} />;

  return (
    <HubContext
      value={{
        accounts,
        epoch,
        refresh,
        refreshing,
        downloads: feed.snapshot,
        downloadSpeeds: feed.speeds,
        rereadDownloads: feed.reread,
        pending,
        setPending,
      }}
    >
      <SidebarProvider style={FRAME}>
        {/* The sidebar's own provider shows tooltips at once; elsewhere they wait a moment, then follow each other at once. */}
        <TooltipProvider delayDuration={400}>
          <Rail place={place} variant="inset" />
          <SidebarInset className="min-w-0">
            <SiteHeader place={place} onSearch={() => setSearching(true)} />
            <div className="@container/main flex flex-1 flex-col gap-4 px-4 py-4 md:gap-6 md:py-6 lg:px-6">{view}</div>
          </SidebarInset>
          <CommandMenu place={place} open={searching} onOpenChange={setSearching} />
        </TooltipProvider>
      </SidebarProvider>
      <Toaster position="bottom-right" />
    </HubContext>
  );
}
