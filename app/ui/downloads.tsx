"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Activity, ArrowRight, Folder, FolderOpen, Link2, Pause, Play, SlidersHorizontal, X } from "lucide-react";
import { toast } from "sonner";
import { EvilAreaChart } from "@/components/evilcharts/charts/recharts-area-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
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
  queueDownloadLink,
  removeDownload,
  saveDownloadSettings,
  summarize,
  startHostedLink,
} from "../client/downloads";
import { formatBytes, formatCount, formatDuration, formatShare, formatSpeed, kindOf, tint } from "../client/format";
import { useHub } from "../client/hub-context";
import { linkTo } from "../client/place";
import { Confirm } from "./confirm";
import { DownloadFolderPicker } from "./download-folder-picker";
import { KIND_ICONS, SplitName } from "./file-table";
import { TransferIllustration } from "./illustrations";

/** The download list: what is running, waiting and finished, with the settings that decide how fast it goes. */
export function Downloads({ dedicated = false }: { dedicated?: boolean }) {
  const { downloads, config } = useHub();

  if (dedicated && downloads) {
    const hasJobs = downloads.jobs.length > 0;
    const running = downloads.jobs.some(({ state }) => state === "starting" || state === "downloading");
    return (
      <div className={cn("mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4", hasJobs ? "sm:pt-8" : "justify-center py-6 sm:pb-16")}>
        <LinkCard settings={downloads.settings} />
        {running && <SpeedCard snapshot={downloads} />}
        {hasJobs && <QueueCard snapshot={downloads} />}
      </div>
    );
  }

  return (
    <>
      {!dedicated && <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">Downloads</h1>
        {/* break-all is for a long folder path; a sentence wraps between words. */}
        <p className={cn("mt-1 text-sm text-muted-foreground", !config.hosted && "break-all")}>
          {!downloads
            ? "Loading downloads…"
            : config.hosted
              ? "Your browser saves each file in its own download folder. This page shows how they are going."
              : `Saved to ${downloads.settings.folder}`}
        </p>
      </div>}

      {downloads && config.hosted ? (
        // grid-cols-1 lets the column shrink to a phone; an auto column grows with the chart.
        <div className="grid min-w-0 grid-cols-1 gap-4">
          {config.downloadHosts?.length ? <LinkCard /> : null}
          <SpeedCard snapshot={downloads} />
          <QueueCard snapshot={downloads} />
        </div>
      ) : downloads ? (
        <div className="grid min-w-0 items-start gap-4 @3xl/main:grid-cols-[minmax(0,1fr)_minmax(17rem,0.68fr)]">
          <div className="grid min-w-0 gap-4">
            <SpeedCard snapshot={downloads} />
            <LinkCard />
            <QueueCard snapshot={downloads} />
          </div>
          <SettingsCard settings={downloads.settings} />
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
  speed: { label: "Speed", colors: { light: ["var(--success)"], dark: ["var(--success)"] } },
} satisfies ChartConfig;

/** The last minute of speed, one reading a second. The figure above it says the same in words. */
function SpeedGraph({ speeds, capped }: { speeds: number[]; capped: boolean }) {
  const data = speeds.map((speed, index) => ({ at: index - speeds.length + 1, speed }));
  return (
    // h-0 with flex-1: it takes the room the card has to spare, and never makes the card taller by itself.
    // Capped when the card is the whole width of the page: hosted mode has no settings column beside it to set its height.
    <div className={cn("h-0 min-h-24 w-full flex-1", capped && "h-56 flex-none")}>
      <EvilAreaChart data={data} config={SPEED_CONFIG} animationType="none" curveType="monotone" className="h-full w-full">
        <EvilAreaChart.Tooltip valueFormatter={formatSpeed} />
        <EvilAreaChart.Area dataKey="speed" variant="gradient" isClickable={false} areaProps={{ isAnimationActive: false }} />
      </EvilAreaChart>
    </div>
  );
}

function SpeedCard({ snapshot }: { snapshot: DownloadsSnapshot }) {
  const { downloadSpeeds, config } = useHub();
  const now = summarize(snapshot);
  const share = now.total > 0 ? Math.min(now.received / now.total, 1) : 0;
  const waiting = now.active - now.running;

  return (
    <Card className="gap-4 shadow-xs">
      <CardHeader>
        <CardDescription className="flex items-center gap-2"><Activity className="size-4 text-link" aria-hidden="true" />Download speed</CardDescription>
        <CardTitle className="text-3xl font-semibold tracking-tight tabular-nums">
          {now.speed > 0 ? formatSpeed(now.speed) : now.running > 0 ? (now.received > 0 ? "Waiting for data" : "Starting") : now.active > 0 ? "Waiting" : "Idle"}
        </CardTitle>
        <CardAction>
          {now.active > 0 && <Badge variant="outline">{now.running} running{waiting > 0 ? `, ${waiting} waiting` : ""}</Badge>}
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        {now.active === 0 ? (
          <p className="text-sm text-muted-foreground">
            {config.hosted
              ? "A download you start shows up here while your browser receives it."
              : "Transfers continue in the background while TeraFuse is running."}
          </p>
        ) : (
          <>
            <SpeedGraph speeds={downloadSpeeds} capped={config.hosted} />
            <div>
              <div
                className="h-3 overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label={`${formatShare(now.received, now.total)} of the active downloads received`}
              >
                <ProgressFill share={Math.max(share, 0.015)} running />
              </div>
              <div className="mt-2 flex justify-between text-xs text-muted-foreground tabular-nums">
                <span>{formatBytes(now.received)} received</span>
                <span>{formatBytes(now.total)}</span>
              </div>
            </div>
            <dl className="grid grid-cols-3 gap-3 border-t pt-4">
              <Stat label="Still to come" value={formatBytes(Math.max(now.total - now.received, 0))} />
              <Stat label="Time left" value={formatDuration(now.secondsLeft) || "Working it out"} />
              {config.hosted ? (
                <Stat label="Downloading" value={formatCount(now.running, "file")} />
              ) : (
                <Stat label="Connections" value={String(now.connections)} />
              )}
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
  const [folder, setFolder] = useState(settings.folder);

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
      setFolder(result.data.settings.folder);
      rereadDownloads();
      toast.success("Download settings saved", { description: "They apply to downloads that start from now on." });
    }
  }

  return (
    <Card className="gap-4 shadow-xs">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><SlidersHorizontal className="size-4 text-link" aria-hidden="true" />Download settings</CardTitle>
        <CardDescription>Changes apply to new transfers.</CardDescription>
      </CardHeader>
      <CardContent>
        <form key={JSON.stringify(stored)} className="@container/settings grid gap-4" onSubmit={submit}>
          <SettingsFields settings={stored} folder={folder} setFolder={setFolder} busy={state.busy} />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={state.busy}>
              {state.busy ? "Saving…" : "Save settings"}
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

function SettingsFields({ settings, folder, setFolder, busy, inline = false }: {
  settings: DownloadSettings;
  folder: string;
  setFolder?: (folder: string) => void;
  busy: boolean;
  inline?: boolean;
}) {
  return (
    <div className={cn("grid gap-4 @xs/settings:grid-cols-2", inline && "@xl/settings:grid-cols-[8.5rem_7rem_minmax(0,1fr)]")}>
      <div className="grid content-start gap-2">
        <Label htmlFor="dl-connections">Connections per file</Label>
        <Input
          id="dl-connections"
          name="connections"
          type="number"
          className="no-number-steppers"
          inputMode="numeric"
          min={1}
          max={setFolder ? 100 : 16}
          defaultValue={settings.connections}
          aria-describedby="dl-connections-range"
          required
        />
        <p id="dl-connections-range" className="text-xs text-muted-foreground">1 to {setFolder ? 100 : 16}</p>
      </div>
      <div className="grid content-start gap-2">
        <Label htmlFor="dl-parallel">Parallel files</Label>
        <Input
          id="dl-parallel"
          name="parallel"
          type="number"
          className="no-number-steppers"
          inputMode="numeric"
          min={1}
          max={5}
          defaultValue={settings.parallel}
          aria-describedby="dl-parallel-range"
          required
        />
        <p id="dl-parallel-range" className="text-xs text-muted-foreground">1 to 5</p>
      </div>
      {setFolder ? <div className={cn("grid min-w-0 content-start gap-2 @xs/settings:col-span-2", inline && "@xl/settings:col-span-1")}>
        <Label htmlFor="dl-folder">Save downloads in</Label>
        <InputGroup>
          <InputGroupAddon>
            <Folder />
          </InputGroupAddon>
          <InputGroupInput id="dl-folder" name="folder" value={folder} onChange={(event) => setFolder(event.target.value)} autoComplete="off" spellCheck={false} required />
          <InputGroupAddon align="inline-end">
            <DownloadFolderPicker value={folder} onSelect={setFolder} disabled={busy} />
          </InputGroupAddon>
        </InputGroup>
        <p className="text-xs text-muted-foreground">
          Use a full path on this computer.
        </p>
      </div> : (
        <div className={cn("grid min-w-0 content-start gap-2 @xs/settings:col-span-2", inline && "@xl/settings:col-span-1")}>
          <Label htmlFor="dl-folder">Save downloads in</Label>
          <Input id="dl-folder" value="Browser default download folder" readOnly />
          <p className="text-xs text-muted-foreground">Change the folder or turn on &quot;Ask where to save&quot; in your browser settings.</p>
        </div>
      )}
    </div>
  );
}

const HOSTED_DEFAULTS: DownloadSettings = { folder: "", connections: 4, parallel: 1 };

/** A link copied from a browser or a download page: a CDN video address, a TeraBox link with its token, and the like. */
function LinkCard({ settings }: { settings?: DownloadSettings }) {
  const { rereadDownloads, config } = useHub();
  const [folder, setFolder] = useState(settings?.folder ?? "");
  const defaults = config.hosted ? HOSTED_DEFAULTS : settings;
  const dedicated = !!settings;
  const available = !config.hosted || !!config.downloadHosts?.length;
  const [url, setUrl] = useState("");
  const [state, setState] = useState<{ busy: boolean; problem?: string }>({ busy: false });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const link = url.trim();
    if (!link || state.busy) return;
    setState({ busy: true });
    const form = new FormData(event.currentTarget);
    const connections = Number(form.get("connections"));
    const parallel = Number(form.get("parallel"));
    if (!config.hosted && defaults) {
      const saved = await saveDownloadSettings({ folder, connections, parallel });
      if (!saved.ok) {
        setState({ busy: false, problem: saved.error });
        return;
      }
      setFolder(saved.data.settings.folder);
    }
    const result = config.hosted
      ? await startHostedLink(link, connections, parallel)
      : await queueDownloadLink(link);
    rereadDownloads();
    if (!result.ok) {
      setState({ busy: false, problem: result.error });
      return;
    }
    setState({ busy: false });
    setUrl("");
    if (config.hosted) toast.success("Download sent to your browser.");
    else if (result.data.skipped > 0) toast.info("That link is already in Downloads.");
    else toast.success("Link added to Downloads", { description: "It is fetched in parts over the connections set on this page." });
  }

  return (
    <Card className={cn("gap-4 shadow-xs", dedicated && "gap-6 rounded-2xl py-6 sm:py-8")}>
      <CardHeader>
        {dedicated && <span className="mb-2 grid size-11 place-items-center rounded-xl bg-link/10 text-link"><Link2 className="size-5" aria-hidden="true" /></span>}
        <CardTitle className={cn("flex items-center gap-2", dedicated && "text-xl tracking-tight")}>
          {!dedicated && <Link2 className="size-4 text-link" aria-hidden="true" />}
          Download from a link
        </CardTitle>
        <CardDescription>
          {available
            ? "Paste a direct file link. TeraFuse uses parallel connections when the server supports byte ranges."
            : "Direct CDN downloads will be available once this site's operator enables a CDN host."}
          {config.hosted && available && !config.downloadHosts?.includes("*") && (
            <span className="mt-1 block">Supported hosts: {config.downloadHosts?.join(", ")}</span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {available && <form className="@container/settings grid gap-4" onSubmit={submit}>
          <div className="grid gap-2">
            <Label htmlFor="dl-link">Direct file URL</Label>
            <Input
              id="dl-link"
              name="url"
              type="url"
              inputMode="url"
              placeholder="https://cdn.example.com/file.mp4"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              disabled={state.busy}
              className="min-w-0"
              required
            />
          </div>
          {defaults && <SettingsFields settings={defaults} folder={folder} setFolder={config.hosted ? undefined : setFolder} busy={state.busy} inline={dedicated} />}
          {state.problem && (
            <p className="text-sm text-destructive" role="alert">
              {state.problem}
            </p>
          )}
          <div className={cn(dedicated && "flex justify-end border-t pt-4")}>
            <Button type="submit" disabled={state.busy || !url.trim()}>
              {state.busy ? "Checking link..." : dedicated ? "Continue" : "Download"}
              {dedicated && <ArrowRight aria-hidden="true" />}
            </Button>
          </div>
        </form>}
      </CardContent>
    </Card>
  );
}

function QueueCard({ snapshot }: { snapshot: DownloadsSnapshot }) {
  const { accounts, rereadDownloads, config } = useHub();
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
    <Card className="gap-4 shadow-xs">
      <CardHeader className="gap-3">
        <CardTitle id="downloads-title" className="flex items-center gap-2">
          {config.hosted ? "Recent downloads" : "Download queue"}
          <Badge variant="secondary" className="tabular-nums">
            {jobs.length}
          </Badge>
        </CardTitle>
        {jobs.length > 0 && (
          <div className="col-span-full">
            <ButtonGroup className="max-w-full flex-wrap gap-y-1">
              {/* Hosted, the browser pauses and resumes its own downloads. */}
              {!config.hosted && (
                <>
                  <Button variant="outline" size="sm" disabled={active === 0} onClick={() => run(actOnAllDownloads("pauseAll"))}>
                    <Pause />
                    Pause all
                  </Button>
                  <Button variant="outline" size="sm" disabled={stopped === 0} onClick={() => run(actOnAllDownloads("resumeAll"))}>
                    <Play />
                    Resume all
                  </Button>
                </>
              )}
              <Button variant="outline" size="sm" disabled={finished === 0} onClick={() => run(actOnAllDownloads("clearFinished"))}>
                Clear finished
              </Button>
            </ButtonGroup>
          </div>
        )}
      </CardHeader>

      <CardContent>
        {problem && (
          <p className="mb-3 text-sm text-destructive" role="alert">
            {problem}
          </p>
        )}
        {jobs.length === 0 ? (
          <Empty className="gap-4 border border-dashed bg-muted/20 p-5">
            <EmptyHeader>
              <div className="mb-2 flex w-full justify-center pr-14"><TransferIllustration /></div>
              <EmptyTitle>No downloads yet</EmptyTitle>
              <EmptyDescription>
                {config.hosted
                  ? "Choose Download from a file or folder’s row menu."
                  : accounts.length > 0
                    ? "Choose Download from a row menu, or paste a direct link above."
                    : "Connect an account to browse files, or paste a direct link above."}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button asChild variant="outline">
                <a {...linkTo({ connect: accounts.length === 0 })}>{accounts.length > 0 ? "Browse files" : "Connect account"}</a>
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

/** The site a pasted link points at, shown where an account's name would be. */
function linkHost(link: string): string {
  try {
    return new URL(link).host;
  } catch {
    return "Direct link";
  }
}

function describe(job: DownloadJob): string {
  const progress = `${formatBytes(job.received)} of ${formatBytes(job.size)}`;
  switch (job.state) {
    case "downloading": {
      const left = job.speed > 0 ? formatDuration((job.size - job.received) / job.speed) : "";
      const servers = job.servers > 1 ? ` on ${job.servers} servers` : "";
      const connections = job.connections > 0 && `${formatCount(job.connections, "connection")}${servers}`;
      return [progress, formatSpeed(job.speed), left && `${left} left`, connections]
        .filter(Boolean)
        .join(" · ");
    }
    case "starting":
      return job.link ? "Opening the link…" : "Asking TeraBox where the file is…";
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
  const { accounts, config } = useHub();
  const hosted = config.hosted;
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
            <ProgressFill share={share} running={job.state === "downloading"} />
          </div>
        )}

        <p className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-muted-foreground tabular-nums">
          {account && (
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="size-1.5 shrink-0 rounded-full bg-(--acct)" aria-hidden="true" />
              <span className="truncate">{account.label}</span>
            </span>
          )}
          {(job.source || job.link) && (
            <span className="flex min-w-0 items-center gap-1.5">
              <Link2 className="size-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{job.source ?? linkHost(job.link ?? "")}</span>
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
        {isActive(job) && !hosted && (
          <IconAction label="Pause" onClick={() => run(actOnDownload(job.id, "pause"))} name={`Pause ${job.name}`}>
            <Pause />
          </IconAction>
        )}
        {(job.state === "paused" || job.state === "failed") && !hosted && (
          <IconAction
            label={job.state === "failed" ? "Try again" : "Resume"}
            onClick={() => run(actOnDownload(job.id, "resume"))}
            name={`Resume ${job.name}`}
          >
            <Play />
          </IconAction>
        )}
        {job.state === "done" && !hosted && (
          <IconAction label="Show in folder" onClick={() => run(actOnDownload(job.id, "reveal"))} name={`Show ${job.name} in its folder`}>
            <FolderOpen />
          </IconAction>
        )}
        <IconAction
          label={hosted && isActive(job) ? "Stop download" : unfinished && !hosted ? "Cancel download" : "Remove from list (the file stays)"}
          // Only an unfinished download with data on disk has something to lose; hosted, only a running one.
          onClick={() => ((hosted ? isActive(job) : unfinished && job.received > 0) ? setConfirming(true) : run(removeDownload(job.id)))}
          name={hosted && isActive(job) ? `Stop ${job.name}` : unfinished && !hosted ? `Cancel ${job.name}` : `Remove ${job.name} from the list`}
        >
          <X />
        </IconAction>
      </div>
      <Confirm
        open={confirming}
        onOpenChange={setConfirming}
        title={hosted ? `Stop “${job.name}”?` : `Cancel “${job.name}”?`}
        description={
          hosted
            ? "Your browser's download of it stops with an error. Its download list can try it again later."
            : `The ${formatBytes(job.received)} already downloaded is deleted from this computer. Pause it instead to keep it.`
        }
        action={hosted ? "Stop download" : "Cancel download"}
        busyAction={hosted ? "Stopping…" : "Cancelling…"}
        keep="Keep downloading"
        run={async () => {
          await run(removeDownload(job.id));
        }}
      />
    </li>
  );
}

function ProgressFill({ share, running }: { share: number; running: boolean }) {
  return (
    <div
      className={cn(
        "size-full rounded-full motion-safe:transition-[clip-path] motion-safe:duration-500 motion-safe:ease-linear",
        running ? "hatch bg-success" : "bg-muted-foreground/40",
      )}
      style={{ clipPath: `inset(0 ${(1 - share) * 100}% 0 0 round 999px)` }}
    />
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
