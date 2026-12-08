"use client";

import { Fragment, Suspense, use, type FormEvent } from "react";
import { CircleAlert, Download, FolderOpen, FolderPlus, Search, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { Listing } from "@/lib/types";
import { load } from "../client/data";
import { useQueueDownloads } from "../client/downloads";
import { formatCount } from "../client/format";
import { useHub } from "../client/hub-context";
import { go, linkTo, listingUrl, type Place } from "../client/place";
import { ActionBar } from "./action-bar";
import { FileTable, toRows } from "./file-table";
import { AccountBars, CardWait, FolderMix, SpaceCard } from "./overview";
import { Topbar } from "./topbar";

export function Browser({ place }: { place: Place }) {
  const { accounts, setPending } = useHub();
  const queue = useQueueDownloads();
  const scopeAccount = accounts.find((account) => account.id === place.scope);
  const scopeLabel = scopeAccount?.label ?? "All accounts";
  const segments = place.dir.split("/").filter(Boolean);
  const url = listingUrl(place);
  const title = place.q ? `Results for “${place.q}”` : (segments.at(-1) ?? scopeLabel);
  const atRoot = segments.length === 0 && !place.q;

  /** Everything in the open folder, from each account that is in view. */
  function downloadFolder() {
    const owners = scopeAccount ? [scopeAccount] : accounts;
    void queue(owners.map((account) => ({ accountId: account.id, path: place.dir, name: segments.at(-1) ?? "", size: 0, isDir: true })));
  }

  return (
    <>
      <Topbar>
        <SearchBox key={`${place.scope}:${place.q}`} place={place} scopeLabel={scopeLabel} />
      </Topbar>

      <div className="mt-2 mb-6 flex min-w-0 flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
        {/* At the top level the title already says where you are. */}
        <Breadcrumb className={atRoot ? "hidden" : undefined}>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink {...linkTo({ scope: place.scope })}>{scopeLabel}</BreadcrumbLink>
            </BreadcrumbItem>
            {!place.q &&
              segments.map((segment, index) => (
                <Fragment key={index}>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    {index === segments.length - 1 ? (
                      <BreadcrumbPage>{segment}</BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink {...linkTo({ scope: place.scope, dir: `/${segments.slice(0, index + 1).join("/")}` })}>
                        {segment}
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                </Fragment>
              ))}
            {place.q && (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>Search</BreadcrumbPage>
                </BreadcrumbItem>
              </>
            )}
          </BreadcrumbList>
        </Breadcrumb>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight break-words">{title}</h1>
        {atRoot && (
          <p className="text-sm text-muted-foreground">
            {scopeAccount ? scopeAccount.host : `${formatCount(accounts.length, "account")} shown as one drive, merged by folder`}
          </p>
        )}
        </div>
        {!place.q && (
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="outline" onClick={() => setPending({ kind: "mkdir" })}>
              <FolderPlus />
              New folder
            </Button>
            {/* Not at the top level: one click there would queue a whole drive. Folder rows still offer it. */}
            {!atRoot && (
              <Button variant="outline" onClick={downloadFolder} title="Every file in this folder and its subfolders">
                <Download />
                Download folder
              </Button>
            )}
          </div>
        )}
      </div>

      {!place.q && (
        <div className="mb-4 grid gap-4 @2xl/main:grid-cols-2 @5xl/main:grid-cols-3">
          <Suspense fallback={<CardWait />}>
            <SpaceCard />
          </Suspense>
          <Suspense fallback={<CardWait />}>
            <AccountBars />
          </Suspense>
          <Suspense key={url} fallback={<CardWait />}>
            <FolderMixFor url={url} place={place} />
          </Suspense>
        </div>
      )}

      <ActionBar place={place} />

      <Suspense key={url} fallback={<TableWait />}>
        <Ledger url={url} place={place} />
      </Suspense>
    </>
  );
}

function SearchBox({ place, scopeLabel }: { place: Place; scopeLabel: string }) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    go(q ? { scope: place.scope, q } : { scope: place.scope });
  }
  return (
    <form className="relative w-full max-w-sm" role="search" onSubmit={submit}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <Input
        name="q"
        type="search"
        defaultValue={place.q}
        placeholder={place.scope === "all" ? "Search all accounts" : `Search ${scopeLabel}`}
        aria-label="Search by file name"
        autoComplete="off"
        className="bg-background pl-9 [&::-webkit-search-cancel-button]:hidden"
      />
      {place.q && (
        <Button asChild variant="ghost" size="icon" className="absolute top-1/2 right-1 size-7 -translate-y-1/2">
          <a {...linkTo({ scope: place.scope })} aria-label="Clear search" title="Clear search">
            <X />
          </a>
        </Button>
      )}
    </form>
  );
}

function FolderMixFor({ url, place }: { url: string; place: Place }) {
  const { epoch } = useHub();
  const result = use(load<Listing>(url, epoch));
  if (!result.ok) return <CardWait />;
  return <FolderMix rows={toRows(result.data.entries, place.scope === "all")} />;
}

function Ledger({ url, place }: { url: string; place: Place }) {
  const { accounts, epoch } = useHub();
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
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
              <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <FolderOpen className="size-5" aria-hidden="true" />
              </span>
              <p className="max-w-md text-sm text-muted-foreground">
                {place.q
                  ? `No file or folder has “${place.q}” in its name. Search matches names only, not what is inside files.`
                  : place.dir === "/"
                    ? "Nothing has been uploaded here yet. Files you add in TeraBox show up after Refresh."
                    : "This folder is empty."}
              </p>
            </CardContent>
          </Card>
        )
      ) : (
        <FileTable rows={rows} place={place} truncated={truncated} />
      )}
    </div>
  );
}

function TableWait() {
  return (
    <Card role="status" aria-label="Loading files">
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
