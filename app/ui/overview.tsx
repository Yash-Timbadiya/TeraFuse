"use client";

import { use } from "react";
import { ArrowDownToLine, ArrowUpFromLine, ArrowUpRight, ChartPie, FolderClosed, HardDrive, type LucideIcon } from "lucide-react";
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart";
import { EvilPieChart } from "@/components/evilcharts/charts/recharts-pie-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import type { Listing, PublicAccount, Quota } from "@/lib/types";
import { load } from "../client/data";
import { summarize } from "../client/downloads";
import { formatBytes, formatCount, formatShare, formatSpeed, KIND_COLORS, KIND_LABELS, type Kind } from "../client/format";
import { useHub } from "../client/hub-context";
import { linkTo, quotaUrl, type Place } from "../client/place";
import { summarizeUploads, useUploads } from "../client/uploads";
import { toRows } from "./file-table";
import { FolderIllustration } from "./illustrations";

type Read = { account: PublicAccount; quota: Quota | null };
const SUMMARY_TILE = "flex min-h-32 min-w-0 flex-col gap-3 rounded-xl border bg-card p-3 text-card-foreground @xl/main:p-5";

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

function useListing(url: string, place: Place) {
  const { epoch } = useHub();
  const result = use(load<Listing>(url, epoch));
  return result.ok ? toRows(result.data.entries, place.scope === "all") : null;
}

function Summary({
  icon: Icon,
  label,
  value,
  note,
  meter,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  note: React.ReactNode;
  meter?: number;
}) {
  return (
    <div className={SUMMARY_TILE}>
      <div className="flex min-h-7 items-center gap-2 text-xs leading-tight font-medium text-muted-foreground">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-link/10 text-link">
          <Icon aria-hidden="true" className="size-3.5" />
        </span>
        {label}
      </div>
      <div className="grid gap-1">
        <div className="text-xl leading-tight font-semibold tracking-tight tabular-nums @xl/main:text-3xl">{value}</div>
        <div className="text-xs leading-snug text-muted-foreground">{note}</div>
      </div>
      {meter !== undefined && (
        <div className="mt-auto h-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className="size-full origin-left bg-link motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-linear" style={{ transform: `scaleX(${Math.max(0, Math.min(meter, 1))})` }} />
        </div>
      )}
    </div>
  );
}

export function FreeSpaceCard() {
  const reads = useQuotas();
  const readable = reads.filter((read) => read.quota);
  const total = readable.reduce((sum, read) => sum + read.quota!.total, 0);
  const used = readable.reduce((sum, read) => sum + read.quota!.used, 0);
  const unread = reads.length - readable.length;
  return (
    <Summary
      icon={HardDrive}
      label="Free space"
      value={readable.length === 0 ? "Unknown" : formatBytes(Math.max(total - used, 0))}
      meter={total > 0 ? Math.max(0, total - used) / total : undefined}
      note={unread > 0 ? `${formatCount(unread, "account")} unavailable` : `of ${formatBytes(total)} total`}
    />
  );
}

export function UsedCard() {
  const reads = useQuotas().filter((read) => read.quota);
  const shares = reads.map((read) => ({ account: read.account, share: read.quota!.used / read.quota!.total }));
  const average = shares.length ? shares.reduce((sum, s) => sum + s.share, 0) / shares.length : 0;
  const fullest = shares.toSorted((a, b) => b.share - a.share)[0];
  return (
    <Summary
      icon={ChartPie}
      label="Average space used"
      value={shares.length ? `${Math.round(average * 100)}%` : "Unknown"}
      note={fullest ? `Fullest account at ${Math.round(fullest.share * 100)}%` : "No quota data"}
      meter={fullest ? average : undefined}
    />
  );
}

export function FolderCard({ url, place }: { url: string; place: Place }) {
  const rows = useListing(url, place);
  if (!rows) return <CardWait />;
  const files = rows.filter((row) => !row.isDir);
  const bytes = files.reduce((sum, row) => sum + row.size, 0);
  const folders = rows.length - files.length;
  return (
    <Summary
      icon={FolderClosed}
      label="This folder"
      value={files.length > 0 ? formatBytes(bytes) : formatCount(folders, "folder")}
      note={files.length === 0 ? "No files at this level" : `${formatCount(files.length, "file")}, ${formatCount(folders, "folder")}`}
    />
  );
}

/** Hosted mode's fourth tile while files are uploading and none are downloading. */
function UploadsCard() {
  const now = summarizeUploads(useUploads());
  return (
    <Summary
      icon={ArrowUpFromLine}
      label="Uploads"
      value={now.live > 0 ? `${Math.round(now.share * 100)}%` : "Idle"}
      note={
        now.live > 0
          ? `${formatCount(now.live, "file")} to go, ${formatBytes(now.sent)} of ${formatBytes(now.total)}`
          : now.done > 0
            ? `${formatCount(now.done, "file")} uploaded this visit`
            : "Drop files on this page to upload them"
      }
      meter={now.live > 0 ? now.share : undefined}
    />
  );
}

export function DownloadsCard() {
  const { downloads, config } = useHub();
  const now = summarize(downloads);
  const uploading = summarizeUploads(useUploads()).live > 0;
  // Hosted, with nothing downloading, the tile reports uploads while any are going.
  if (config.hosted && now.active === 0 && uploading) return <UploadsCard />;
  return (
    <Summary
      icon={ArrowDownToLine}
      label="Downloads"
      value={now.speed > 0 ? formatSpeed(now.speed) : now.running > 0 ? "Starting" : now.active > 0 ? "Waiting" : "Idle"}
      note={
        <a className="inline-flex items-center gap-1 rounded-sm text-link underline-offset-4 hover:underline focus-visible:outline-2" {...linkTo({ downloads: true })}>
          {now.active > 0 ? `${now.active} active · View queue` : "View queue"}
          <ArrowUpRight aria-hidden="true" className="size-3 shrink-0" />
        </a>
      }
      meter={now.active > 0 && now.total > 0 ? now.received / now.total : undefined}
    />
  );
}

const GB = 1024 ** 3;

const SPACE_CONFIG = {
  used: { label: "Used", colors: { light: ["var(--success)"], dark: ["var(--success)"] } },
  free: { label: "Free", colors: { light: ["var(--border)"], dark: ["var(--muted)"] } },
} satisfies ChartConfig;

/** Used and free space per account, as stacked bars. */
export function SpaceChart() {
  const reads = useQuotas();
  const data = reads
    .filter((read) => read.quota)
    .map(({ account, quota }) => ({
      account: account.label,
      used: quota!.used / GB,
      free: Math.max(quota!.total - quota!.used, 0) / GB,
    }));
  const unread = reads.length - data.length;

  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle>Space per account</CardTitle>
        <CardDescription>
          Used and free, in each account{unread > 0 ? `. ${formatCount(unread, "account")} could not be read.` : "."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <ChartEmpty title="No account could be read" text="Refresh in a moment, or reconnect an account whose session expired." />
        ) : (
          <div style={{ height: Math.max(data.length * 44 + 48, 168) }}>
          <EvilBarChart
            data={data}
            config={SPACE_CONFIG}
            layout="horizontal"
            stackType="stacked"
            barRadius={6}
            animationType="left-to-right"
            className="h-full w-full"
          >
            <EvilBarChart.Grid />
            <EvilBarChart.XAxis hide />
            <EvilBarChart.YAxis dataKey="account" width={96} tickFormatter={(value: string) => (value.length > 14 ? `${value.slice(0, 13)}…` : value)} />
            <EvilBarChart.Tooltip valueFormatter={(value) => formatBytes(value * GB)} />
            <EvilBarChart.Legend />
            <EvilBarChart.Bar dataKey="used" variant="hatched" />
            <EvilBarChart.Bar dataKey="free" variant="default" />
          </EvilBarChart>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

const MIX_ORDER: Kind[] = ["video", "archive", "image", "audio", "document", "file"];

const MIX_CONFIG = Object.fromEntries(
  MIX_ORDER.map((kind) => [kind, { label: KIND_LABELS[kind], colors: { light: [KIND_COLORS[kind][0]], dark: [KIND_COLORS[kind][1]] } }]),
) satisfies ChartConfig;

/** What the open folder holds, by type and by bytes, as a donut. */
export function FolderChart({ url, place }: { url: string; place: Place }) {
  const rows = useListing(url, place);
  if (!rows) return <CardWait chart />;
  const files = rows.filter((row) => !row.isDir);
  const bytes = files.reduce((sum, row) => sum + row.size, 0);
  const data = MIX_ORDER.map((kind) => {
    const of = files.filter((row) => row.kind === kind);
    return { kind, bytes: of.reduce((sum, row) => sum + row.size, 0), count: of.length };
  }).filter((group) => group.count > 0);

  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle>This folder by type</CardTitle>
        <CardDescription>{files.length > 0 ? `${formatBytes(bytes)} in ${formatCount(files.length, "file")}` : "Files at this level, by size"}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {data.length === 0 ? (
          <ChartEmpty title="No files at this level" text="Open a folder, or press Measure on a folder's row to add up what is inside." />
        ) : (
          <div className="grid items-center gap-4 @lg/main:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <EvilPieChart data={data} dataKey="bytes" nameKey="kind" config={MIX_CONFIG} className="mx-auto aspect-square h-52">
              <EvilPieChart.Pie innerRadius="62%" paddingAngle={2} cornerRadius={4} />
              <EvilPieChart.Tooltip valueFormatter={formatBytes} />
            </EvilPieChart>
            <ul className="grid gap-2 text-sm">
              {data.map((group) => (
                <li key={group.kind} data-kind={group.kind} className="flex items-center gap-2 text-muted-foreground">
                  <span className="size-2 shrink-0 rounded-full bg-(--k)" aria-hidden="true" />
                  <span className="flex-1 truncate">{KIND_LABELS[group.kind]}</span>
                  <span className="text-xs tabular-nums">{formatCount(group.count, "file")}</span>
                  <span className="w-10 text-right font-medium text-foreground tabular-nums">{formatShare(group.bytes, bytes)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ChartEmpty({ title, text }: { title: string; text: string }) {
  return (
    <Empty className="min-h-40 gap-2 border border-dashed p-4">
      <FolderIllustration />
      <EmptyHeader>
        <EmptyTitle className="text-base">{title}</EmptyTitle>
        <EmptyDescription>{text}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

export function CardWait({ chart = false }: { chart?: boolean }) {
  if (!chart) {
    return (
      <div className={SUMMARY_TILE} role="status" aria-label="Loading">
        <div className="flex items-center gap-2">
          <Skeleton className="size-7 shrink-0 rounded-md" />
          <Skeleton className="h-3 w-2/3" />
        </div>
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-3 w-3/4" />
      </div>
    );
  }

  return (
    <Card className="shadow-xs" role="status" aria-label="Loading">
      <CardHeader>
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-36" />
      </CardHeader>
      <CardContent className="grid gap-3">
        <Skeleton className="h-40 w-full" />
      </CardContent>
    </Card>
  );
}
