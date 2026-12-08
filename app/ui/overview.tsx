"use client";

import { use } from "react";
import { ArrowDownToLine, HardDrive } from "lucide-react";
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart";
import { EvilPieChart } from "@/components/evilcharts/charts/recharts-pie-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import type { Listing, PublicAccount, Quota } from "@/lib/types";
import { load } from "../client/data";
import { summarize } from "../client/downloads";
import { formatBytes, formatCount, formatShare, formatSpeed, KIND_COLORS, KIND_LABELS, type Kind } from "../client/format";
import { useHub } from "../client/hub-context";
import { linkTo, quotaUrl, type Place } from "../client/place";
import { toRows } from "./file-table";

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

function useListing(url: string, place: Place) {
  const { epoch } = useHub();
  const result = use(load<Listing>(url, epoch));
  return result.ok ? toRows(result.data.entries, place.scope === "all") : null;
}

/** A summary card in the dashboard-01 shape: a label, one figure, a badge, and two lines that explain the figure. */
function Summary({
  label,
  value,
  badge,
  lead,
  note,
}: {
  label: string;
  value: string;
  badge?: React.ReactNode;
  lead: React.ReactNode;
  note: React.ReactNode;
}) {
  return (
    <Card className="@container/card gap-4 shadow-xs">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl font-semibold tracking-tight whitespace-nowrap tabular-nums @[250px]/card:text-3xl">{value}</CardTitle>
        {badge && <CardAction>{badge}</CardAction>}
      </CardHeader>
      <CardFooter className="mt-auto flex-col items-start gap-1 text-sm">
        <div className="line-clamp-1 font-medium">{lead}</div>
        <div className="line-clamp-2 text-muted-foreground">{note}</div>
      </CardFooter>
    </Card>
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
      label="Free space"
      value={readable.length === 0 ? "Unknown" : formatBytes(Math.max(total - used, 0))}
      badge={<Badge variant="outline">{formatCount(reads.length, "account")}</Badge>}
      lead={readable.length === 0 ? "No account could be read" : `${formatBytes(used)} used of ${formatBytes(total)}`}
      note={unread > 0 ? `${formatCount(unread, "account")} could not be read and is left out.` : "Every account added together."}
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
      label="Space used"
      value={shares.length ? `${Math.round(average * 100)}%` : "Unknown"}
      badge={fullest && <Badge variant="outline">Fullest {Math.round(fullest.share * 100)}%</Badge>}
      lead={fullest ? `${fullest.account.label} is the fullest` : "No account could be read"}
      note="Average share of each account that is full."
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
      label="This folder"
      value={files.length > 0 ? formatBytes(bytes) : formatCount(folders, "folder")}
      badge={<Badge variant="outline">{formatCount(rows.length, "item")}</Badge>}
      lead={`${formatCount(files.length, "file")}, ${formatCount(folders, "folder")}`}
      note={folders > 0 ? "Files at this level only, not inside folders." : "Every file at this level."}
    />
  );
}

export function DownloadsCard() {
  const { downloads } = useHub();
  const now = summarize(downloads);
  return (
    <Summary
      label="Downloads"
      value={now.speed > 0 ? formatSpeed(now.speed) : now.running > 0 ? "Starting" : now.active > 0 ? "Waiting" : "Idle"}
      badge={
        now.active > 0 && (
          <Badge variant="outline" className="gap-1.5">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            {now.active} active
          </Badge>
        )
      }
      lead={now.active > 0 ? `${formatBytes(now.received)} of ${formatBytes(now.total)} received` : "Nothing downloading"}
      note={
        <a className="inline-flex items-center gap-1 text-link underline-offset-4 hover:underline" {...linkTo({ downloads: true })}>
          <ArrowDownToLine className="size-3.5" aria-hidden="true" />
          Open the download list
        </a>
      }
    />
  );
}

const GB = 1024 ** 3;

const SPACE_CONFIG = {
  used: { label: "Used", colors: { light: ["#38b000"], dark: ["#38b000"] } },
  free: { label: "Free", colors: { light: ["#d4d4d8"], dark: ["#3f3f46"] } },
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
    <Empty className="min-h-40 border border-dashed p-6">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <HardDrive />
        </EmptyMedia>
        <EmptyTitle className="text-base">{title}</EmptyTitle>
        <EmptyDescription>{text}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

export function CardWait({ chart = false }: { chart?: boolean }) {
  return (
    <Card className="shadow-xs" role="status" aria-label="Loading">
      <CardHeader>
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-36" />
      </CardHeader>
      <CardContent className="grid gap-3">
        {chart ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <>
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </>
        )}
      </CardContent>
    </Card>
  );
}
