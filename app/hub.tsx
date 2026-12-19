"use client";

import { use, useEffect, useEffectEvent, useRef, useState, useTransition, type CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import { CircleAlert, Wrench } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { AppConfig, PublicAccount } from "@/lib/types";
import { forget, load } from "./client/data";
import { useDownloadFeed } from "./client/downloads";
import { formatCount } from "./client/format";
import { HubContext, type Pending } from "./client/hub-context";
import { isBrowsing, type Place } from "./client/place";
import { beginUploads, onUploadLanded, onUploadsSettled, pickedFrom, type Picked, type Upload } from "./client/uploads";
import { Browser } from "./ui/browser";
import { CommandMenu } from "./ui/command-menu";
import { Connect } from "./ui/connect";
import { Downloads } from "./ui/downloads";
import { Rail } from "./ui/rail";
import { RecycleBin } from "./ui/recycle-bin";
import { Shares } from "./ui/shares";
import { SiteHeader } from "./ui/site-header";

/** The sizes dashboard-01 uses: a wide sidebar and a 48px header. */
const FRAME = {
  "--sidebar-width": "calc(var(--spacing) * 64)",
  "--header-height": "calc(var(--spacing) * 15)",
} as CSSProperties;

/** Asks for folders instead of files. Not in React's own list of input attributes. */
const FOLDERS = { webkitdirectory: "" } as object;

export default function Hub({ downloadsPage = false }: { downloadsPage?: boolean }) {
  const [epoch, setEpoch] = useState(0);
  const [refreshing, startRefresh] = useTransition();
  const [pending, setPending] = useState<Pending | null>(null);
  const [searching, setSearching] = useState(false);
  const filesInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const params = useSearchParams();
  const settings = use(load<AppConfig>("/api/config", epoch));
  const result = use(load<PublicAccount[]>("/api/accounts", epoch));
  const hosted = settings.ok && settings.data.hosted;
  const feed = useDownloadFeed(settings.ok, hosted);

  function refresh() {
    forget();
    // As a transition, what is on screen stays put until the fresh data arrives.
    startRefresh(() => setEpoch((current) => current + 1));
  }

  // Files that arrive show up in the list without a press on Refresh; a burst of them refreshes once.
  const landed = useEffectEvent(refresh);
  const settled = useEffectEvent((batch: Upload[]) => {
    const done = batch.filter((upload) => upload.state === "done").length;
    const failed = batch.filter((upload) => upload.state === "failed");
    if (failed.length > 0) {
      toast.error(`${formatCount(failed.length, "file")} could not be uploaded`, {
        description: `${failed[0].error ?? ""}${done > 0 ? ` ${formatCount(done, "file")} arrived.` : ""} The list is under Uploads in the top bar.`.trim(),
      });
    } else if (done > 0) {
      toast.success(done === 1 ? `“${batch.find((upload) => upload.state === "done")?.name}” uploaded` : `${formatCount(done, "file")} uploaded`);
    }
  });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const offLanded = onUploadLanded(() => {
      clearTimeout(timer);
      timer = setTimeout(landed, 1500);
    });
    const offSettled = onUploadsSettled(settled);
    return () => {
      offLanded();
      offSettled();
      clearTimeout(timer);
    };
  }, []);

  if (!settings.ok || !result.ok) {
    return (
      <main className="grid min-h-dvh place-items-center bg-canvas p-4">
        <Empty className="max-w-md border bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CircleAlert />
            </EmptyMedia>
            <EmptyTitle>The account list could not be read</EmptyTitle>
            <EmptyDescription>{!settings.ok ? settings.error : !result.ok ? result.error : ""}</EmptyDescription>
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

  if (settings.data.problem) {
    return (
      <main className="grid min-h-dvh place-items-center bg-canvas p-4">
        <Empty className="max-w-md border bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Wrench />
            </EmptyMedia>
            <EmptyTitle>This server is not set up yet</EmptyTitle>
            <EmptyDescription>{settings.data.problem}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={refresh} disabled={refreshing}>
              Check again
            </Button>
          </EmptyContent>
        </Empty>
      </main>
    );
  }

  const accounts = result.data;
  const requested = params.get("a") ?? "all";
  const downloads = downloadsPage || params.has("downloads");
  const place: Place = {
    scope: accounts.some((account) => account.id === requested) ? requested : "all",
    dir: params.get("dir") || "/",
    q: (params.get("q") ?? "").trim(),
    connect: !downloadsPage && (params.has("connect") || (accounts.length === 0 && !downloads)),
    downloads,
    shares: params.has("shares"),
    bin: params.has("bin"),
  };
  const view = place.connect ? (
    <Connect />
  ) : place.downloads ? (
    <Downloads dedicated={downloadsPage} />
  ) : place.shares ? (
    <Shares />
  ) : place.bin ? (
    <RecycleBin />
  ) : (
    <Browser place={place} />
  );

  function takeUploads(files: Picked[]) {
    if (files.length === 0) return;
    if (!isBrowsing(place) || place.q) {
      toast.info("Open the folder the files should go into first.");
      return;
    }
    const owner = accounts.find((account) => account.id === place.scope) ?? (accounts.length === 1 ? accounts[0] : undefined);
    if (owner) beginUploads(files, owner, place.dir);
    // Looking at all accounts, the files wait in the bar above the list for the account to be chosen.
    else setPending({ kind: "upload", files, dir: place.dir });
  }

  function picked(input: HTMLInputElement) {
    const files = pickedFrom(input);
    // Emptied so that choosing the same file again is still a change.
    input.value = "";
    takeUploads(files);
  }

  return (
    <HubContext
      value={{
        config: settings.data,
        accounts,
        epoch,
        refresh,
        refreshing,
        downloads: feed.snapshot,
        downloadSpeeds: feed.speeds,
        rereadDownloads: feed.reread,
        pending,
        setPending,
        pickUploads: (kind) => (kind === "folder" ? folderInput : filesInput).current?.click(),
        takeUploads,
      }}
    >
      <SidebarProvider style={FRAME}>
        {/* The sidebar's own provider shows tooltips at once; elsewhere they wait a moment, then follow each other at once. */}
        <TooltipProvider delayDuration={400}>
          <Rail place={place} variant="sidebar" />
          <SidebarInset className="min-w-0 bg-canvas **:data-[slot=card]:shadow-none">
            <SiteHeader place={place} onSearch={() => setSearching(true)} />
            <div className="@container/main mx-auto flex w-full max-w-370 flex-1 flex-col gap-4 px-4 py-6 md:gap-5 lg:px-8 lg:py-8">{view}</div>
          </SidebarInset>
          <CommandMenu place={place} open={searching} onOpenChange={setSearching} />
        </TooltipProvider>
      </SidebarProvider>
      <input ref={filesInput} type="file" multiple hidden tabIndex={-1} aria-hidden="true" onChange={(event) => picked(event.currentTarget)} />
      <input ref={folderInput} type="file" hidden tabIndex={-1} aria-hidden="true" {...FOLDERS} onChange={(event) => picked(event.currentTarget)} />
      <Toaster position="bottom-right" />
    </HubContext>
  );
}
