"use client";

import { use } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { PublicAccount, Quota } from "@/lib/types";
import { load } from "../client/data";
import { formatBytes, formatCount, formatShare, KIND_LABELS, tint, type Kind } from "../client/format";
import { useHub } from "../client/hub-context";
import { quotaUrl } from "../client/place";
import type { Row } from "./file-table";

type Read = { account: PublicAccount; quota: Quota | null };

/** Every account's quota. Accounts that can't be read come back with `quota: null`. */
function useQuotas(): Read[] {
  const { accounts, epoch } = useHub();
  const reads: Read[] = [];
  for (const account of accounts) {
    const result = use(load<Quota>(quotaUrl(account.id), epoch));
    reads.push({ account, quota: result.ok && result.data.total > 0 ? result.data : null });
  }
  return reads;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-xs text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm font-semibold">{value}</dd>
    </div>
  );
}

/** Free space across every account, with one striped bar for what is used. */
export function SpaceCard() {
  const reads = useQuotas();
  const readable = reads.filter((read) => read.quota);
  const total = readable.reduce((sum, read) => sum + read.quota!.total, 0);
  const used = readable.reduce((sum, read) => sum + read.quota!.used, 0);
  const unread = reads.length - readable.length;
  const share = total > 0 ? Math.min(used / total, 1) : 0;

  return (
    <Card>
      <CardHeader>
        <CardDescription>Combined free space</CardDescription>
        <CardTitle className="text-4xl font-semibold tracking-tight tabular-nums">
          {readable.length === 0 ? "Unknown" : formatBytes(Math.max(total - used, 0))}
        </CardTitle>
        <CardAction>
          <Badge variant="outline">{formatCount(reads.length, "account")}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="mt-auto grid gap-4">
        {readable.length === 0 ? (
          <p className="text-sm text-muted-foreground">No account could be read just now.</p>
        ) : (
          <>
            <div>
              <div
                className="h-3 overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label={`${formatShare(used, total)} of all space used`}
              >
                <div className="hatch h-full rounded-full bg-success" style={{ width: `${Math.max(share * 100, 1.5)}%` }} />
              </div>
              <div className="mt-2 flex justify-between text-xs text-muted-foreground tabular-nums">
                <span>{formatBytes(used)} used</span>
                <span>{formatBytes(total)}</span>
              </div>
            </div>
            <dl className="grid grid-cols-3 gap-3 border-t pt-4">
              <Stat label="Used" value={formatShare(used, total)} />
              <Stat label="Total" value={formatBytes(total)} />
              <Stat label={unread > 0 ? "Not readable" : "Readable"} value={formatCount(unread > 0 ? unread : readable.length, "account")} />
            </dl>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** One bar per account, as tall as the share of its space in use. Grey, with the fullest in green. */
export function AccountBars() {
  const reads = useQuotas();
  const shares = reads.map((read) => ({
    ...read,
    share: read.quota ? Math.min(read.quota.used / read.quota.total, 1) : null,
  }));
  const known = shares.filter((s) => s.share !== null);
  const average = known.length ? known.reduce((sum, s) => sum + s.share!, 0) / known.length : 0;
  const fullest = known.reduce<number>((max, s) => Math.max(max, s.share!), 0);
  // Bars are drawn against half full at least, so low usage still reads as a bar, not a sliver.
  const scale = Math.max(fullest, 0.5);
  const topId = known.find((s) => s.share === fullest)?.account.id;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Space used per account</CardTitle>
        <CardDescription>Share of each account that is full</CardDescription>
        {known.length > 1 && (
          <CardAction>
            <Badge variant="outline">Average {Math.round(average * 100)}%</Badge>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="mt-auto">
        <div className="relative flex h-36 items-end gap-2">
          {known.length > 1 && (
            <div
              className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-muted-foreground/60"
              style={{ bottom: `${(average / scale) * 100}%` }}
              aria-hidden="true"
            />
          )}
          {shares.map(({ account, quota, share }) => {
            const top = account.id === topId;
            return (
              <div
                key={account.id}
                className={cn(
                  "min-w-0 flex-1 rounded-lg px-2.5 py-1.5 text-sm font-semibold tabular-nums",
                  share === null
                    ? "bg-destructive/10 text-destructive"
                    : top
                      ? "hatch bg-success text-white"
                      : "bg-muted text-foreground",
                )}
                style={{ height: `${Math.max(((share ?? 0.1) / scale) * 100, 24)}%` }}
                title={quota ? `${formatBytes(quota.used)} of ${formatBytes(quota.total)}` : "Could not be read"}
              >
                {share === null ? "?" : `${Math.round(share * 100)}%`}
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex gap-2">
          {shares.map(({ account }) => (
            <span key={account.id} className="flex min-w-0 flex-1 items-center gap-1.5 text-xs text-muted-foreground" style={tint(account.color)}>
              <span className="size-2 shrink-0 rounded-full bg-(--acct)" aria-hidden="true" />
              <span className="truncate">{account.label}</span>
            </span>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

const MIX_ORDER: Kind[] = ["video", "archive", "image", "audio", "document", "file"];

/** What the open folder holds, by type and by bytes. */
export function FolderMix({ rows }: { rows: Row[] }) {
  const files = rows.filter((row) => !row.isDir);
  const bytes = files.reduce((sum, row) => sum + row.size, 0);
  const folders = rows.length - files.length;
  const groups = MIX_ORDER.map((kind) => {
    const of = files.filter((row) => row.kind === kind);
    return { kind, count: of.length, size: of.reduce((sum, row) => sum + row.size, 0) };
  }).filter((group) => group.count > 0);

  return (
    <Card>
      <CardHeader>
        <CardDescription>This folder</CardDescription>
        <CardTitle className="text-4xl font-semibold tracking-tight tabular-nums">
          {files.length > 0 ? formatBytes(bytes) : formatCount(folders, "folder")}
        </CardTitle>
        <CardAction>
          <Badge variant="outline">{formatCount(rows.length, "item")}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="mt-auto grid gap-4">
        {groups.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No files at this level. Open a folder, or press Measure on its row to add up what is inside.
          </p>
        ) : (
          <>
            <div className="flex h-3 gap-1" role="img" aria-label="Space by file type">
              {groups.map((group) => (
                <span
                  key={group.kind}
                  data-kind={group.kind}
                  className="hatch rounded-full bg-(--k)"
                  style={{ flexGrow: Math.max(group.size, bytes / 50), flexBasis: 0 }}
                />
              ))}
            </div>
            <ul className="grid gap-1.5 text-sm">
              {groups.map((group) => (
                <li key={group.kind} data-kind={group.kind} className="flex items-center gap-2 text-muted-foreground">
                  <span className="size-2 shrink-0 rounded-full bg-(--k)" aria-hidden="true" />
                  <span className="flex-1 truncate">{KIND_LABELS[group.kind]}</span>
                  <span className="text-xs tabular-nums">{formatCount(group.count, "file")}</span>
                  <span className="w-10 text-right font-medium text-foreground tabular-nums">{formatShare(group.size, bytes)}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">
              Files at this level only{folders > 0 ? `, plus ${formatCount(folders, "folder")} not counted` : ""}.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function CardWait() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-9 w-40" />
      </CardHeader>
      <CardContent className="grid gap-3">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-16 w-full" />
      </CardContent>
    </Card>
  );
}
