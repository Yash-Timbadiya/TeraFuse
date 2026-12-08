"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowDownToLine, Folder, FolderOpen, Pause, Play, X } from "lucide-react";
import { toast } from "sonner";
import { EvilAreaChart } from "@/components/evilcharts/charts/recharts-area-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { DownloadJob, DownloadSettings, DownloadsSnapshot, DownloadState } from "@/lib/types";
import type { Result } from "../client/data";
import {
  actOnAllDownloads,
  actOnDownload,
  isActive,
  removeDownload,
  saveDownloadSettings,
  summarize,
} from "../client/downloads";
import { formatBytes, formatCount, formatDuration, formatShare, formatSpeed, kindOf, tint } from "../client/format";
import { useHub } from "../client/hub-context";
import { linkTo } from "../client/place";
import { Confirm } from "./confirm";
import { KIND_ICONS, SplitName } from "./file-table";

/** The download list: what is running, waiting and finished, with the settings that decide how fast it goes. */
export function Downloads() {
  const { downloads } = useHub();

  return (
    <>
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">Downloads</h1>
        <p className="mt-1 text-sm break-all text-muted-foreground">
          {downloads ? `Saved to ${downloads.settings.folder}` : "Reading the download list…"}
        </p>
      </div>

      {downloads ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <div className="grid gap-4 @4xl/main:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <SpeedCard snapshot={downloads} />
            <SettingsCard settings={downloads.settings} />
          </div>
          <QueueCard snapshot={downloads} />
        </div>
      ) : (
        <Card role="status" aria-label="Loading downloads" className="shadow-xs">
          <CardContent className="grid gap-4">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-6 w-2/3" />
          </CardContent>
        </Card>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-xs text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

const SPEED_CONFIG = {
  speed: { label: "Speed", colors: { light: ["#38b000"], dark: ["#38b000"] } },
} satisfies ChartConfig;

/** The last minute of speed, one reading a second. The figure above it says the same in words. */
function SpeedGraph({ speeds }: { speeds: number[] }) {
  const data = speeds.map((speed, index) => ({ at: index - speeds.length + 1, speed }));
  return (
    // h-0 with flex-1: it takes the room the card has to spare, and never makes the card taller by itself.
    <div className="h-0 min-h-24 w-full flex-1">
      <EvilAreaChart data={data} config={SPEED_CONFIG} animationType="none" curveType="monotone" className="h-full w-full">
        <EvilAreaChart.Tooltip valueFormatter={formatSpeed} />
        <EvilAreaChart.Area dataKey="speed" variant="gradient" isClickable={false} areaProps={{ isAnimationActive: false }} />
      </EvilAreaChart>
    </div>
  );
}

function SpeedCard({ snapshot }: { snapshot: DownloadsSnapshot }) {
  const { downloadSpeeds } = useHub();
  const now = summarize(snapshot);
  const share = now.total > 0 ? Math.min(now.received / now.total, 1) : 0;
  const waiting = now.active - now.running;

  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardDescription>Download speed</CardDescription>
        <CardTitle className="text-4xl font-semibold tracking-tight tabular-nums">
          {now.speed > 0 ? formatSpeed(now.speed) : now.running > 0 ? "Starting" : now.active > 0 ? "Waiting" : "Idle"}
        </CardTitle>
        <CardAction>
          <Badge variant="outline">{now.active > 0 ? `${now.running} running${waiting > 0 ? `, ${waiting} waiting` : ""}` : "Nothing active"}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        {now.active === 0 ? (
          <p className="mt-auto text-sm text-muted-foreground">
            Choose Download in the menu at the end of a file&apos;s or folder&apos;s row. Downloads keep going while this page is closed, as long
            as the app is running.
          </p>
        ) : (
          <>
            <SpeedGraph speeds={downloadSpeeds} />
            <div>
              <div
                className="h-3 overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label={`${formatShare(now.received, now.total)} of the active downloads received`}
              >
                <div className="hatch h-full rounded-full bg-success" style={{ width: `${Math.max(share * 100, 1.5)}%` }} />
              </div>
              <div className="mt-2 flex justify-between text-xs text-muted-foreground tabular-nums">
                <span>{formatBytes(now.received)} received</span>
                <span>{formatBytes(now.total)}</span>
              </div>
            </div>
            <dl className="grid grid-cols-3 gap-3 border-t pt-4">
              <Stat label="Still to come" value={formatBytes(Math.max(now.total - now.received, 0))} />
              <Stat label="Time left" value={formatDuration(now.secondsLeft) || "Working it out"} />
              <Stat label="Connections" value={String(now.connections)} />
            </dl>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function SettingsCard({ settings }: { settings: DownloadSettings }) {
  const { rereadDownloads } = useHub();
  const [state, setState] = useState<{ busy: boolean; problem?: string }>({ busy: false });
  // What the fields start from. Replaced after a save, because the server may tidy what was typed.
  const [stored, setStored] = useState(settings);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setState({ busy: true });
    const result = await saveDownloadSettings({
      folder: String(form.get("folder") ?? ""),
      connections: Number(form.get("connections")),
      parallel: Number(form.get("parallel")),
    });
    setState(result.ok ? { busy: false } : { busy: false, problem: result.error });
    if (result.ok) {
      setStored(result.data.settings);
      rereadDownloads();
      toast.success("Download settings saved", { description: "They apply to downloads that start from now on." });
    }
  }

  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle>Speed and folder</CardTitle>
        <CardDescription>
          TeraBox limits each connection to about 1 MB/s on a free account, so a file is fetched over many at once. Use roughly as many
          connections as your line has MB/s: 16 fills a 10 MB/s line, and more than the line can carry adds nothing.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form key={JSON.stringify(stored)} className="grid gap-4" onSubmit={submit}>
          <div className="grid gap-4 @md/main:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="dl-connections">Connections per file</Label>
              <InputGroup>
                <InputGroupInput
                  id="dl-connections"
                  name="connections"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={100}
                  defaultValue={stored.connections}
                  required
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupText>per file</InputGroupText>
                </InputGroupAddon>
              </InputGroup>
              <p className="text-xs text-muted-foreground">1 to 100. Shared between TeraBox&apos;s file servers.</p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="dl-parallel">Files at the same time</Label>
              <InputGroup>
                <InputGroupInput id="dl-parallel" name="parallel" type="number" inputMode="numeric" min={1} max={5} defaultValue={stored.parallel} required />
                <InputGroupAddon align="inline-end">
                  <InputGroupText>files</InputGroupText>
                </InputGroupAddon>
              </InputGroup>
              <p className="text-xs text-muted-foreground">1 to 5. Each file gets its own connections.</p>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="dl-folder">Save downloads in</Label>
            <InputGroup>
              <InputGroupAddon>
                <Folder />
              </InputGroupAddon>
              <InputGroupInput id="dl-folder" name="folder" defaultValue={stored.folder} autoComplete="off" spellCheck={false} required />
            </InputGroup>
            <p className="text-xs text-muted-foreground">
              A full path on this computer. A downloaded folder keeps its subfolders. Changes apply to downloads that start afterwards.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={state.busy}>
              {state.busy ? "Saving…" : "Save"}
            </Button>
            {state.problem && (
              <p className="text-sm text-destructive" role="alert">
                {state.problem}
              </p>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function QueueCard({ snapshot }: { snapshot: DownloadsSnapshot }) {
  const { rereadDownloads } = useHub();
  const [problem, setProblem] = useState("");
  const { jobs } = snapshot;
  // Running first, then waiting, then stopped, then finished; newest first within the finished.
  const order: Record<DownloadState, number> = { downloading: 0, starting: 0, queued: 1, failed: 2, paused: 2, done: 3 };
  const sorted = jobs.toSorted(
    (a, b) => order[a.state] - order[b.state] || (a.state === "done" ? (b.finishedAt ?? 0) - (a.finishedAt ?? 0) : a.addedAt - b.addedAt),
  );
  const active = jobs.filter(isActive).length;
  const stopped = jobs.filter((job) => job.state === "paused" || job.state === "failed").length;
  const finished = jobs.filter((job) => job.state === "done").length;

  /** Runs an action, then reads the list again; a refusal is shown above the list. */
  async function run(action: Promise<Result<unknown>>) {
    const result = await action;
    setProblem(result.ok ? "" : result.error);
    rereadDownloads();
  }

  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle id="downloads-title" className="flex items-center gap-2">
          Files
          <Badge variant="secondary" className="tabular-nums">
            {jobs.length}
          </Badge>
        </CardTitle>
        <CardDescription>
          {jobs.length === 0
            ? "Nothing has been downloaded yet."
            : "A paused or interrupted download keeps what it has and carries on from there."}
        </CardDescription>
        {jobs.length > 0 && (
          <CardAction>
            <ButtonGroup>
              <Button variant="outline" size="sm" disabled={active === 0} onClick={() => run(actOnAllDownloads("pauseAll"))}>
                <Pause />
                Pause all
              </Button>
              <Button variant="outline" size="sm" disabled={stopped === 0} onClick={() => run(actOnAllDownloads("resumeAll"))}>
                <Play />
                Resume all
              </Button>
              <Button variant="outline" size="sm" disabled={finished === 0} onClick={() => run(actOnAllDownloads("clearFinished"))}>
                Clear finished
              </Button>
            </ButtonGroup>
          </CardAction>
        )}
      </CardHeader>

      <CardContent>
        {problem && (
          <p className="mb-3 text-sm text-destructive" role="alert">
            {problem}
          </p>
        )}
        {jobs.length === 0 ? (
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ArrowDownToLine />
              </EmptyMedia>
              <EmptyTitle>No downloads yet</EmptyTitle>
              <EmptyDescription>
                Open a folder, then choose Download in the menu at the end of a row. Downloading a folder brings everything inside it.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button asChild variant="outline">
                <a {...linkTo({})}>Browse files</a>
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <ul className="divide-y" aria-labelledby="downloads-title">
            {sorted.map((job) => (
              <JobRow key={job.id} job={job} run={run} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

const STATE_LABELS: Record<DownloadState, string> = {
  queued: "Waiting",
  starting: "Starting",
  downloading: "Downloading",
  paused: "Paused",
  failed: "Failed",
  done: "Done",
};

function describe(job: DownloadJob): string {
  const progress = `${formatBytes(job.received)} of ${formatBytes(job.size)}`;
  switch (job.state) {
    case "downloading": {
      const left = job.speed > 0 ? formatDuration((job.size - job.received) / job.speed) : "";
      const servers = job.servers > 1 ? ` on ${job.servers} servers` : "";
      return [progress, formatSpeed(job.speed), left && `${left} left`, `${formatCount(job.connections, "connection")}${servers}`]
        .filter(Boolean)
        .join(" · ");
    }
    case "starting":
      return "Asking TeraBox where the file is…";
    case "queued":
      return `${job.received > 0 ? progress : formatBytes(job.size)} · waiting for a free slot`;
    case "paused":
    case "failed":
      return job.received > 0 ? progress : formatBytes(job.size);
    case "done":
      return formatBytes(job.size);
  }
}

function JobRow({ job, run }: { job: DownloadJob; run: (action: Promise<Result<unknown>>) => Promise<void> }) {
  const { accounts } = useHub();
  const [confirming, setConfirming] = useState(false);
  const account = accounts.find((candidate) => candidate.id === job.accountId);
  const Icon = KIND_ICONS[kindOf(job.name, false)];
  const share = job.state === "done" ? 1 : job.size > 0 ? Math.min(job.received / job.size, 1) : 0;
  const unfinished = job.state !== "done";

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0" style={account ? tint(account.color) : undefined}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <Icon className="size-4" aria-hidden="true" />
      </span>

      <div className="grid min-w-0 flex-1 basis-72 gap-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex min-w-0 font-medium" title={job.name}>
            <SplitName name={job.name} />
          </span>
          <Badge
            variant="outline"
            className={cn("shrink-0 gap-1.5 font-normal", job.state === "failed" ? "text-destructive" : "text-muted-foreground")}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                job.state === "downloading" || job.state === "done"
                  ? "bg-success"
                  : job.state === "failed"
                    ? "bg-destructive"
                    : "bg-muted-foreground/50",
              )}
              aria-hidden="true"
            />
            {STATE_LABELS[job.state]}
          </Badge>
        </div>

        {unfinished && (
          <div
            className="h-2 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label={`${job.name}: ${formatShare(job.received, job.size)} received`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(share * 100)}
          >
            <div
              className={cn("h-full rounded-full", job.state === "downloading" ? "hatch bg-success" : "bg-muted-foreground/40")}
              style={{ width: `${share * 100}%` }}
            />
          </div>
        )}

        <p className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-muted-foreground tabular-nums">
          {account && (
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="size-1.5 shrink-0 rounded-full bg-(--acct)" aria-hidden="true" />
              <span className="truncate">{account.label}</span>
            </span>
          )}
          <span>{describe(job)}</span>
        </p>
        {job.error && (
          <p className="text-xs text-destructive" role="alert">
            {job.error}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {isActive(job) && (
          <IconAction label="Pause" onClick={() => run(actOnDownload(job.id, "pause"))} name={`Pause ${job.name}`}>
            <Pause />
          </IconAction>
        )}
        {(job.state === "paused" || job.state === "failed") && (
          <IconAction
            label={job.state === "failed" ? "Try again" : "Resume"}
            onClick={() => run(actOnDownload(job.id, "resume"))}
            name={`Resume ${job.name}`}
          >
            <Play />
          </IconAction>
        )}
        {job.state === "done" && (
          <IconAction label="Show in folder" onClick={() => run(actOnDownload(job.id, "reveal"))} name={`Show ${job.name} in its folder`}>
            <FolderOpen />
          </IconAction>
        )}
        <IconAction
          label={unfinished ? "Cancel download" : "Remove from list (the file stays)"}
          // Only an unfinished download with data on disk has something to lose.
          onClick={() => (unfinished && job.received > 0 ? setConfirming(true) : run(removeDownload(job.id)))}
          name={unfinished ? `Cancel ${job.name}` : `Remove ${job.name} from the list`}
        >
          <X />
        </IconAction>
      </div>
      <Confirm
        open={confirming}
        onOpenChange={setConfirming}
        title={`Cancel “${job.name}”?`}
        description={`The ${formatBytes(job.received)} already downloaded is deleted from this computer. Pause it instead to keep it.`}
        action="Cancel download"
        busyAction="Cancelling…"
        keep="Keep downloading"
        run={async () => {
          await run(removeDownload(job.id));
        }}
      />
    </li>
  );
}

/** A small icon button with its name in a tooltip. */
function IconAction({ label, name, onClick, children }: { label: string; name: string; onClick: () => void; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button size="icon-sm" variant="ghost" onClick={onClick} aria-label={name}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
