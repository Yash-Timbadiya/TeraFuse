"use client";

import { Suspense, use, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, Download, ExternalLink, FolderArchive, RotateCw, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import type { SharedEntry, SharedListing } from "@/lib/types";
import { forgetOne, load } from "../client/data";
import { formatBytes, formatCount, formatDay, formatMoment, kindOf, viewerFor } from "../client/format";
import { KIND_ICONS } from "../ui/kind-icons";
import { Logo } from "../ui/logo";

/**
 * The page behind a direct link. The link is `/s#TOKEN`, and inside a shared
 * folder `/s#TOKEN/folder/inside`, so moving through folders changes only the
 * part after the # and the browser's back button walks the same way out.
 */

function onHash(changed: () => void) {
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
}

function unescape(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

/** The token, and the folder below the shared one as its parts. */
function readHash(hash: string): { token: string; parts: string[] } {
  const [token = "", ...rest] = hash.replace(/^#/, "").split("/");
  return { token, parts: rest.map(unescape).filter(Boolean) };
}

function hashFor(token: string, parts: string[]): string {
  return `#${[token, ...parts.map(encodeURIComponent)].join("/")}`;
}

function listUrl(token: string, dir: string): string {
  return `/api/shared?t=${token}&dir=${encodeURIComponent(dir)}`;
}

function fileUrl(token: string, rel: string, download = false): string {
  return `/api/shared/stream?t=${token}&path=${encodeURIComponent(rel)}${download ? "&dl=1" : ""}`;
}

function zipUrl(token: string, dir: string): string {
  return `/api/shared/zip?t=${token}&path=${encodeURIComponent(dir)}`;
}

export function Shared() {
  // Null on the server, which never sees the part after the #.
  const hash = useSyncExternalStore(onHash, () => window.location.hash, () => null);
  const [epoch, setEpoch] = useState(0);
  const { token, parts } = readHash(hash ?? "");
  const dir = parts.join("/");

  return (
    <main className="min-h-dvh bg-canvas">
      <div className="mx-auto grid max-w-3xl gap-6 px-4 py-6 sm:py-10">
        <header>
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold">
            <Logo className="size-4 text-brand" />
            TeraFuse
          </Link>
        </header>

        {hash === null ? (
          <Wait />
        ) : !/^[\w-]{40,}$/.test(token) ? (
          <Stop title="This link is not complete">Copy the whole link again, up to its last character, and open it once more.</Stop>
        ) : (
          <Suspense fallback={<Wait />}>
            <Listing
              key={`${hash}:${epoch}`}
              token={token}
              parts={parts}
              epoch={epoch}
              again={() => {
                forgetOne(listUrl(token, dir));
                setEpoch((value) => value + 1);
              }}
            />
          </Suspense>
        )}

        <footer className="text-xs leading-relaxed text-muted-foreground">
          These files are kept in TeraBox and pass through this site while you download them. Your browser may not show how much of a
          download is left.
        </footer>
      </div>
    </main>
  );
}

function Wait() {
  return (
    <Card className="shadow-xs" aria-busy="true" aria-label="Opening the link">
      <CardContent className="grid gap-4">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </CardContent>
    </Card>
  );
}

function Stop({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <Empty className="border bg-card">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Unlink />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}

function Listing({ token, parts, epoch, again }: { token: string; parts: string[]; epoch: number; again: () => void }) {
  const dir = parts.join("/");
  const result = use(load<SharedListing>(listUrl(token, dir), epoch));

  if (!result.ok) {
    // A link that has run out, or points at nothing, will not get better by asking again.
    const final = result.status === 410 || result.status === 404;
    return (
      <Stop
        title={result.status === 410 ? "This link no longer works" : result.status === 404 ? "Nothing to show here" : "This could not be opened"}
        action={
          !final && (
            <Button onClick={again}>
              <RotateCw />
              Try again
            </Button>
          )
        }
      >
        {result.error}
      </Stop>
    );
  }

  const shared = result.data;
  const until = shared.expiresAt > 0 && <p className="text-xs text-muted-foreground">This link works until {formatMoment(shared.expiresAt)}.</p>;
  if (!shared.isDir) return <OneFile token={token} entry={shared.entries[0]} until={until} />;
  return <Folder token={token} parts={parts} shared={shared} until={until} />;
}

function OneFile({ token, entry, until }: { token: string; entry: SharedEntry; until: ReactNode }) {
  const viewer = viewerFor(entry.name);
  const Icon = KIND_ICONS[kindOf(entry.name, false)];
  const source = fileUrl(token, "");

  return (
    <Card className="shadow-xs">
      <CardContent className="grid gap-5">
        {viewer === "video" ? (
          <video className="aspect-video w-full rounded-lg bg-black" controls preload="none" playsInline src={source}>
            <track kind="captions" />
          </video>
        ) : viewer === "image" ? (
          // Passed through from TeraBox by this site's own API: nothing for next/image to optimise or cache.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={source} alt="" className="max-h-[60dvh] w-full rounded-lg bg-muted object-contain" />
        ) : (
          <div className="flex aspect-[3/1] w-full items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <Icon className="size-10" aria-hidden="true" />
          </div>
        )}
        {viewer === "audio" && (
          <audio className="w-full" controls preload="none" src={source}>
            <track kind="captions" />
          </audio>
        )}

        <div className="grid gap-1">
          <h1 className="text-xl font-semibold tracking-tight break-words">{entry.name}</h1>
          <p className="text-sm text-muted-foreground tabular-nums">
            {formatBytes(entry.size)}
            {entry.mtime > 0 && ` · Changed ${formatDay(entry.mtime)}`}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild size="lg">
            <a href={fileUrl(token, "", true)} download>
              <Download />
              Download
            </a>
          </Button>
          {viewer === "page" && (
            <Button asChild size="lg" variant="outline">
              <a href={source} target="_blank" rel="noreferrer">
                <ExternalLink />
                Open in a new tab
              </a>
            </Button>
          )}
        </div>
        {until}
      </CardContent>
    </Card>
  );
}

function Folder({ token, parts, shared, until }: { token: string; parts: string[]; shared: SharedListing; until: ReactNode }) {
  const dir = parts.join("/");
  const files = shared.entries.filter((entry) => !entry.isDir);
  const folders = shared.entries.length - files.length;
  const counts = [folders > 0 && formatCount(folders, "folder"), files.length > 0 && formatCount(files.length, "file")].filter(Boolean).join(", ");

  return (
    <Card className="shadow-xs">
      <CardContent className="grid gap-5">
        <div className="grid gap-1">
          <nav aria-label="Folders" className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
            {parts.length > 0 && (
              <>
                <a href={hashFor(token, [])} className="hover:text-foreground hover:underline">
                  {shared.name}
                </a>
                {parts.slice(0, -1).map((part, index) => (
                  <span key={index} className="inline-flex items-center gap-1">
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                    <a href={hashFor(token, parts.slice(0, index + 1))} className="hover:text-foreground hover:underline">
                      {part}
                    </a>
                  </span>
                ))}
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </>
            )}
          </nav>
          <h1 className="text-xl font-semibold tracking-tight break-words">{parts.at(-1) ?? shared.name}</h1>
          <p className="text-sm text-muted-foreground tabular-nums">{counts || "This folder is empty."}</p>
        </div>

        {shared.entries.length > 0 && (
          <>
            <Button asChild size="lg" className="w-full sm:w-fit">
              <a href={zipUrl(token, dir)} download>
                <FolderArchive />
                {parts.length > 0 ? "Download this folder as .zip" : "Download all as .zip"}
              </a>
            </Button>

            <ul className="divide-y border-t">
              {shared.entries.map((entry) => (
                <Row key={entry.rel} token={token} entry={entry} />
              ))}
            </ul>
          </>
        )}
        {shared.truncated && <p className="text-xs text-muted-foreground">This folder holds more than is listed here. The .zip has all of it.</p>}
        {until}
      </CardContent>
    </Card>
  );
}

function Row({ token, entry }: { token: string; entry: SharedEntry }) {
  const Icon = KIND_ICONS[kindOf(entry.name, entry.isDir)];
  const inside = hashFor(token, entry.rel.split("/"));
  const name = "min-w-0 text-sm font-medium break-words";

  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <Icon className={entry.isDir ? "size-4 fill-current text-foreground" : "size-4"} aria-hidden="true" />
      </span>
      <div className="grid min-w-0 flex-1 gap-0.5">
        {entry.isDir ? (
          <a href={inside} className={`${name} hover:underline`}>
            {entry.name}
          </a>
        ) : viewerFor(entry.name) ? (
          <a href={fileUrl(token, entry.rel)} target="_blank" rel="noreferrer" className={`${name} hover:underline`}>
            {entry.name}
          </a>
        ) : (
          <span className={name}>{entry.name}</span>
        )}
        <span className="text-xs text-muted-foreground tabular-nums">
          {entry.isDir ? "Folder" : formatBytes(entry.size)}
          {entry.mtime > 0 && ` · ${formatDay(entry.mtime)}`}
        </span>
      </div>
      {entry.isDir ? (
        <Button asChild variant="ghost" size="icon-sm">
          <a href={inside} aria-label={`Open the folder ${entry.name}`}>
            <ChevronRight />
          </a>
        </Button>
      ) : (
        <Button asChild variant="outline" size="sm">
          <a href={fileUrl(token, entry.rel, true)} download aria-label={`Download ${entry.name}`}>
            <Download />
            <span className="max-sm:sr-only">Download</span>
          </a>
        </Button>
      )}
    </li>
  );
}
