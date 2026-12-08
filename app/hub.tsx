"use client";

import { use, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import type { PublicAccount } from "@/lib/types";
import { forget, load } from "./client/data";
import { useDownloadFeed } from "./client/downloads";
import { HubContext, type Pending } from "./client/hub-context";
import type { Place } from "./client/place";
import { Browser } from "./ui/browser";
import { Connect } from "./ui/connect";
import { Downloads } from "./ui/downloads";
import { Rail } from "./ui/rail";

export default function Hub() {
  const [epoch, setEpoch] = useState(0);
  const [refreshing, startRefresh] = useTransition();
  const [pending, setPending] = useState<Pending | null>(null);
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
      <main className="grid min-h-dvh place-items-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>The account list could not be read</CardTitle>
            <CardDescription>{result.error}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={refresh} disabled={refreshing}>
              Try again
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  const accounts = result.data;
  const requested = params.get("a") ?? "all";
  const place: Place = {
    scope: accounts.some((account) => account.id === requested) ? requested : "all",
    dir: params.get("dir") || "/",
    q: (params.get("q") ?? "").trim(),
    connect: params.has("connect") || accounts.length === 0,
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
      <SidebarProvider>
        <Rail place={place} />
        <SidebarInset className="@container/main min-w-0 bg-canvas px-4 pb-10 lg:px-6">
          {view}
        </SidebarInset>
      </SidebarProvider>
    </HubContext>
  );
}
