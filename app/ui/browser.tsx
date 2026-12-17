"use client";

import { Suspense, use, useEffect, useEffectEvent, useState } from "react";
import { ChevronDown, CircleAlert, Download, File, FolderOpen, FolderPlus, FolderUp, SearchX, Upload, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Card, CardContent } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Listing } from "@/lib/types";
import { load } from "../client/data";
import { useQueueDownloads } from "../client/downloads";
import { formatCount } from "../client/format";
import { useHub } from "../client/hub-context";
import { linkTo, listingUrl, parentOf, type Place } from "../client/place";
import { pickedFromDrop } from "../client/uploads";
import { ActionBar } from "./action-bar";
import { FileTable, toRows } from "./file-table";
import { CardWait, DownloadsCard, FolderCard, FolderChart, FreeSpaceCard, SpaceChart, UsedCard } from "./overview";

export function Browser({ place }: { place: Place }) {
  const { accounts, setPending, pickUploads, config } = useHub();
  const queue = useQueueDownloads();
  const scopeAccount = accounts.find((account) => account.id === place.scope);
  const scopeLabel = scopeAccount?.label ?? "All accounts";
  const segments = place.dir.split("/").filter(Boolean);
  const url = listingUrl(place);
  const atRoot = segments.length === 0 && !place.q;
  const title = place.q ? "Search results" : (segments.at(-1) ?? scopeLabel);

  /** Everything in the open folder, from each account that is in view. */
  function downloadFolder() {
    const owners = scopeAccount ? [scopeAccount] : accounts;
    void queue(owners.map((account) => ({ accountId: account.id, path: place.dir, name: segments.at(-1) ?? "", size: 0, isDir: true })));
  }

  return (
    <>
      <div className="flex min-w-0 flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight break-words text-balance">{title}</h1>
          {place.q ? (
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              File names with
              <Badge variant="secondary" className="gap-1 pr-1 font-medium">
                “{place.q}”
                <a
                  className="rounded-sm p-0.5 hover:bg-foreground/10"
                  aria-label="Clear search"
                  {...linkTo({ scope: place.scope })}
                >
                  <X className="size-3" />
                </a>
              </Badge>
              in {scopeAccount ? scopeAccount.label : formatCount(accounts.length, "account")}
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">
              {atRoot
                ? scopeAccount
                  ? `One account, on ${scopeAccount.host}`
                  : `${formatCount(accounts.length, "account")} in one drive`
                : parentOf(place.dir) === "/"
                  ? `In the top level of ${scopeLabel}`
                  : `In ${parentOf(place.dir)}`}
            </p>
          )}
        </div>
        {!place.q && (
          <ButtonGroup>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <Upload />
                  Upload
                  <ChevronDown className="text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48">
                <DropdownMenuItem onSelect={() => pickUploads("files")}>
                  <File />
                  Files
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => pickUploads("folder")}>
                  <FolderUp />
                  A folder
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" onClick={() => setPending({ kind: "mkdir" })}>
              <FolderPlus />
              <span className="max-sm:sr-only">New folder</span>
            </Button>
            {/* Not at the top level: one click there would queue a whole drive. Folder rows still offer it. */}
            {!atRoot && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline" onClick={downloadFolder}>
                    <Download />
                    <span className="max-sm:sr-only">Download folder</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{config.hosted ? "Every file in this folder and its subfolders, as one .zip" : "Every file in this folder and its subfolders"}</TooltipContent>
              </Tooltip>
            )}
          </ButtonGroup>
        )}
      </div>

      {!place.q && (
        <div role="group" aria-label="Drive summary" className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border shadow-xs @3xl/main:grid-cols-4">
          <Suspense fallback={<CardWait />}>
            <FreeSpaceCard />
          </Suspense>
          <Suspense fallback={<CardWait />}>
            <UsedCard />
          </Suspense>
          <Suspense key={url} fallback={<CardWait />}>
            <FolderCard url={url} place={place} />
          </Suspense>
          <DownloadsCard />
        </div>
      )}

      <ActionBar place={place} />
      <DropZone where={place.q ? "" : (segments.at(-1) ?? scopeLabel)} />

      <Suspense key={url} fallback={<TableWait />}>
        <Ledger url={url} place={place} />
      </Suspense>

      {!place.q && (
        <div className="grid grid-cols-1 gap-4 @4xl/main:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Suspense fallback={<CardWait chart />}>
            <SpaceChart />
          </Suspense>
          <Suspense key={url} fallback={<CardWait chart />}>
            <FolderChart url={url} place={place} />
          </Suspense>
        </div>
      )}
    </>
  );
}

/**
 * Files dragged in from the computer are uploaded to the folder on screen. The
 * whole window takes the drop, and says so while something is held over it.
 * Search results are not a folder, so there (`where` empty) nothing is taken.
 */
function DropZone({ where }: { where: string }) {
  const { takeUploads } = useHub();
  const [over, setOver] = useState(false);
  const dropped = useEffectEvent(async (transfer: DataTransfer) => takeUploads(await pickedFromDrop(transfer)));

  useEffect(() => {
    if (!where) return;
    // Entering a child element fires another "enter" before the parent's "leave".
    let depth = 0;
    const carriesFiles = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false;
    function enter(event: DragEvent) {
      if (!carriesFiles(event)) return;
      depth++;
      setOver(true);
    }
    function leave(event: DragEvent) {
      if (!carriesFiles(event)) return;
      depth = Math.max(depth - 1, 0);
      if (depth === 0) setOver(false);
    }
    function hold(event: DragEvent) {
      // Without this the browser opens the file instead of handing it over.
      if (carriesFiles(event)) event.preventDefault();
    }
    function drop(event: DragEvent) {
      if (!carriesFiles(event) || !event.dataTransfer) return;
      event.preventDefault();
      depth = 0;
      setOver(false);
      void dropped(event.dataTransfer);
    }
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", hold);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", hold);
      window.removeEventListener("drop", drop);
    };
  }, [where]);

  if (!over || !where) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-background/75 p-6" aria-hidden="true">
      <div className="grid max-w-sm justify-items-center gap-2 rounded-2xl border-2 border-dashed border-primary bg-card px-10 py-8 text-center shadow-lg">
        <Upload className="size-6 text-primary" />
        <p className="text-sm font-medium break-words">Drop to upload to {where}</p>
      </div>
    </div>
  );
}

function Ledger({ url, place }: { url: string; place: Place }) {
  const { accounts, epoch, setPending, pickUploads } = useHub();
  const result = use(load<Listing>(url, epoch));

  if (!result.ok) {
    return (
      <Alert variant="destructive">
        <CircleAlert />
        <AlertTitle>The file list could not be read</AlertTitle>
        <AlertDescription>{result.error}</AlertDescription>
      </Alert>
    );
  }

  const { entries, issues, truncated } = result.data;
  const rows = toRows(entries, place.scope === "all");
  const accountById = new Map(accounts.map((account) => [account.id, account]));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {issues.map((issue) => (
        <Alert key={issue.accountId} variant="destructive">
          <CircleAlert />
          <AlertTitle>{accountById.get(issue.accountId)?.label ?? "An account"} was left out</AlertTitle>
          <AlertDescription>
            <p>
              {issue.message}{" "}
              {issue.expired && (
                <a className="font-medium underline underline-offset-4" {...linkTo({ connect: true })}>
                  Reconnect
                </a>
              )}
            </p>
          </AlertDescription>
        </Alert>
      ))}

      {rows.length === 0 ? (
        issues.length === 0 && (
          <Empty className="border bg-card shadow-xs">
            <EmptyHeader>
              <EmptyMedia variant="icon">{place.q ? <SearchX /> : <FolderOpen />}</EmptyMedia>
              <EmptyTitle>{place.q ? `Nothing named “${place.q}”` : place.dir === "/" ? "Nothing here yet" : "This folder is empty"}</EmptyTitle>
              <EmptyDescription>
                {place.q
                  ? "Search matches file and folder names, not what is inside files. Try part of the name."
                  : "Drop files anywhere on this page to upload them here, or choose them with the button."}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              {place.q ? (
                <Button asChild variant="outline">
                  <a {...linkTo({ scope: place.scope })}>Clear search</a>
                </Button>
              ) : (
                <div className="flex flex-wrap justify-center gap-2">
                  <Button onClick={() => pickUploads("files")}>
                    <Upload />
                    Upload files
                  </Button>
                  <Button variant="outline" onClick={() => setPending({ kind: "mkdir" })}>
                    <FolderPlus />
                    New folder
                  </Button>
                </div>
              )}
            </EmptyContent>
          </Empty>
        )
      ) : (
        <FileTable rows={rows} place={place} truncated={truncated} />
      )}
    </div>
  );
}

function TableWait() {
  return (
    <Card role="status" aria-label="Loading files" className="shadow-xs">
      <CardContent className="grid gap-4">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-9 w-full max-w-md" />
        {[62, 38, 71, 45, 54].map((width) => (
          <Skeleton key={width} className="h-6" style={{ width: `${width}%` }} />
        ))}
      </CardContent>
    </Card>
  );
}
