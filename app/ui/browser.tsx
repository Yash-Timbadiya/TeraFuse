"use client";

import { Suspense, use } from "react";
import { CircleAlert, Download, FolderOpen, FolderPlus, SearchX, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Card, CardContent } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Listing } from "@/lib/types";
import { load } from "../client/data";
import { useQueueDownloads } from "../client/downloads";
import { formatCount } from "../client/format";
import { useHub } from "../client/hub-context";
import { linkTo, listingUrl, parentOf, type Place } from "../client/place";
import { ActionBar } from "./action-bar";
import { FileTable, toRows } from "./file-table";
import { CardWait, DownloadsCard, FolderCard, FolderChart, FreeSpaceCard, SpaceChart, UsedCard } from "./overview";

export function Browser({ place }: { place: Place }) {
  const { accounts, setPending } = useHub();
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
            <Button variant="outline" onClick={() => setPending({ kind: "mkdir" })}>
              <FolderPlus />
              New folder
            </Button>
            {/* Not at the top level: one click there would queue a whole drive. Folder rows still offer it. */}
            {!atRoot && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline" onClick={downloadFolder}>
                    <Download />
                    Download folder
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Every file in this folder and its subfolders</TooltipContent>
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

function Ledger({ url, place }: { url: string; place: Place }) {
  const { accounts, epoch, setPending } = useHub();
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
                  : place.dir === "/"
                    ? "Files you add in TeraBox show up here after Refresh."
                    : "Make a folder here, or move something in from another folder."}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              {place.q ? (
                <Button asChild variant="outline">
                  <a {...linkTo({ scope: place.scope })}>Clear search</a>
                </Button>
              ) : (
                <Button variant="outline" onClick={() => setPending({ kind: "mkdir" })}>
                  <FolderPlus />
                  New folder
                </Button>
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
