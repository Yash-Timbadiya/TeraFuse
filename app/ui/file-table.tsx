"use client";

import { Suspense, use, useRef, useState, type ReactNode } from "react";
import { endOfDay, startOfDay } from "date-fns";
import { toast } from "sonner";
import type { ColumnDef, Row as TableRow } from "@tanstack/react-table";
import {
  Braces,
  Copy,
  Download,
  ExternalLink,
  FolderInput,
  FolderOpen,
  Link2,
  MoreHorizontal,
  Pencil,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useIsMobile } from "@/hooks/use-mobile";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDataTable } from "@/hooks/use-data-table";
import type { DataTableFeatures } from "@/lib/data-table-features";
import type { Entry, PublicAccount } from "@/lib/types";
import type { Tree } from "@/lib/walk";
import { load, send } from "../client/data";
import { useQueueDownloads } from "../client/downloads";
import { exportUrl, useExport } from "../client/export";
import { formatBytes, formatCount, formatDay, formatMoment, KIND_LABELS, kindOf, tint, viewerFor, type Kind } from "../client/format";
import { useHub, type Pending, type Subject } from "../client/hub-context";
import { KIND_ICONS } from "./kind-icons";
import { go, linkTo, parentOf, streamUrl, type Place } from "../client/place";
import { Confirm } from "./confirm";

export type Row = {
  key: string;
  name: string;
  path: string;
  isDir: boolean;
  kind: Kind;
  size: number;
  mtime: number;
  accountIds: string[];
  entry: Entry;
};

/** Across accounts, folders with the same path become one row. Files never merge. */
export function toRows(entries: Entry[], mergeFolders: boolean): Row[] {
  const rows: Row[] = [];
  const folders = new Map<string, Row>();
  for (const entry of entries) {
    const merging = mergeFolders && entry.isDir;
    const seen = merging ? folders.get(entry.path) : undefined;
    if (seen) {
      seen.accountIds.push(entry.accountId);
      seen.mtime = Math.max(seen.mtime, entry.mtime);
      continue;
    }
    const row: Row = {
      key: merging ? `dir:${entry.path}` : `${entry.accountId}:${entry.path}`,
      name: entry.name,
      path: entry.path,
      isDir: entry.isDir,
      kind: kindOf(entry.name, entry.isDir),
      size: entry.size,
      mtime: entry.mtime,
      accountIds: [entry.accountId],
      entry,
    };
    if (merging) folders.set(entry.path, row);
    rows.push(row);
  }
  return rows;
}

const KIND_ORDER: Kind[] = ["folder", "video", "image", "audio", "archive", "document", "file"];
const KIND_OPTIONS = KIND_ORDER.map((value) => ({ label: KIND_LABELS[value], value }));
export { KIND_ICONS };

function tabLabel(kind: Kind): string {
  if (kind === "audio" || kind === "file") return KIND_LABELS[kind];
  return `${KIND_LABELS[kind]}s`;
}

const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/**
 * Folders stay above files whichever way a column is sorted. TanStack flips the
 * comparator's sign for descending order, so the folder rule is flipped first.
 */
function foldersFirst(compare: (a: Row, b: Row) => number) {
  return (a: TableRow<DataTableFeatures, Row>, b: TableRow<DataTableFeatures, Row>, columnId: string) => {
    if (a.original.isDir !== b.original.isDir) {
      const descending = a.table.store.state.sorting.find((sort) => sort.id === columnId)?.desc ?? false;
      const folderFirst = a.original.isDir ? -1 : 1;
      return descending ? -folderFirst : folderFirst;
    }
    return compare(a.original, b.original);
  };
}

export function FileTable({ rows, place, truncated }: { rows: Row[]; place: Place; truncated: boolean }) {
  const { accounts } = useHub();
  const merged = place.scope === "all";
  const accountById = new Map(accounts.map((account) => [account.id, account]));

  const columns: ColumnDef<DataTableFeatures, Row, unknown>[] = [
    {
      id: "name",
      accessorKey: "name",
      header: ({ column }) => <DataTableColumnHeader column={column} label="Name" />,
      cell: ({ row }) => <NameCell row={row.original} place={place} />,
      sortFn: foldersFirst((a, b) => byName.compare(a.name, b.name)),
      meta: { label: "Name", placeholder: "Filter names on this page…", variant: "text" },
      enableColumnFilter: true,
      enableHiding: false,
      size: 280,
    },
    {
      id: "kind",
      accessorKey: "kind",
      header: ({ column }) => <DataTableColumnHeader column={column} label="Type" />,
      cell: ({ row }) => (
        <Badge variant="outline" className="gap-1.5 font-normal text-muted-foreground" data-kind={row.original.kind}>
          <span className="size-1.5 rounded-full bg-(--k)" aria-hidden="true" />
          {KIND_LABELS[row.original.kind]}
        </Badge>
      ),
      sortFn: foldersFirst((a, b) => a.kind.localeCompare(b.kind) || byName.compare(a.name, b.name)),
      // Filtered by the tabs above the table rather than a toolbar menu.
      meta: { label: "Type", variant: "select", options: KIND_OPTIONS, hideInToolbar: true },
      enableColumnFilter: true,
      size: 104,
    },
    ...(merged
      ? [
          {
            id: "account",
            accessorFn: (row: Row) => row.accountIds[0],
            header: ({ column }) => <DataTableColumnHeader column={column} label="Account" />,
            cell: ({ row }) => <Owners owners={row.original.accountIds.flatMap((id) => accountById.get(id) ?? [])} />,
            sortFn: foldersFirst(
              (a, b) =>
                byName.compare(accountById.get(a.accountIds[0])?.label ?? "", accountById.get(b.accountIds[0])?.label ?? "") ||
                byName.compare(a.name, b.name),
            ),
            // A merged folder belongs to every account it was found in.
            filterFn: (row, _columnId, value: unknown) =>
              !Array.isArray(value) || value.length === 0 || row.original.accountIds.some((id) => value.includes(id)),
            meta: {
              label: "Account",
              variant: "select",
              options: accounts.map((account) => ({ label: account.label, value: account.id })),
            },
            enableColumnFilter: true,
            size: 152,
          } satisfies ColumnDef<DataTableFeatures, Row, unknown>,
        ]
      : []),
    {
      id: "size",
      accessorKey: "size",
      header: ({ column }) => <DataTableColumnHeader column={column} label="Size" className="ms-auto" />,
      cell: ({ row }) =>
        row.original.isDir ? (
          <FolderSize scope={merged ? "all" : row.original.entry.accountId} path={row.original.path} />
        ) : (
          <span className="block text-end font-medium tabular-nums">{formatBytes(row.original.size)}</span>
        ),
      sortFn: foldersFirst((a, b) => a.size - b.size || byName.compare(a.name, b.name)),
      size: 110,
    },
    {
      id: "mtime",
      accessorKey: "mtime",
      header: ({ column }) => <DataTableColumnHeader column={column} label="Modified" />,
      cell: ({ row }) => <span className="text-muted-foreground tabular-nums">{formatDay(row.original.mtime)}</span>,
      sortFn: foldersFirst((a, b) => a.mtime - b.mtime || byName.compare(a.name, b.name)),
      // The toolbar's date picker stores one day, or the first and last day of a range, in milliseconds.
      filterFn: (row, _columnId, value: unknown) => {
        const days = (Array.isArray(value) ? value : [value]).map(Number).filter((day) => Number.isFinite(day) && day > 0);
        if (days.length === 0) return true;
        const when = row.original.mtime * 1000;
        return when >= startOfDay(days[0]).getTime() && when <= endOfDay(days[1] ?? days[0]).getTime();
      },
      meta: { label: "Modified", variant: "date" },
      enableColumnFilter: true,
      size: 120,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => <RowActions row={row.original} place={place} />,
      enableSorting: false,
      enableHiding: false,
      size: 48,
    },
  ];

  const { table } = useDataTable({
    mode: "client",
    data: rows,
    columns,
    getRowId: (row) => row.key,
    config: {
      defaultSorting: [{ id: "name", desc: false }],
      defaultPageSize: 50,
      pageSizeOptions: [25, 50, 100, 250],
      enableGlobalFilter: false,
    },
    clearOnDefault: true,
  });

  const counts = new Map<Kind, number>();
  for (const row of rows) counts.set(row.kind, (counts.get(row.kind) ?? 0) + 1);
  const tabs = KIND_ORDER.filter((kind) => counts.has(kind));
  const kindColumn = table.getColumn("kind");

  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle id="files-title" className="flex items-center gap-2">
          {place.q ? "Search results" : "Files"}
          <Badge variant="secondary" className="tabular-nums">
            {rows.length}
          </Badge>
        </CardTitle>
        {truncated && <CardDescription>Showing a partial list.</CardDescription>}
      </CardHeader>

      <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <table.Subscribe selector={(state) => state.columnFilters.find((filter) => filter.id === "kind")?.value}>
          {(value) => {
            const active = Array.isArray(value) && value.length === 1 ? String(value[0]) : "all";
            return (
              <Tabs value={active} onValueChange={(next) => kindColumn?.setFilterValue(next === "all" ? undefined : [next])}>
                <div className="no-scrollbar overflow-x-auto overflow-y-hidden p-px">
                  <TabsList aria-label="File type">
                    <TabsTrigger value="all">
                      All <span className="text-xs text-muted-foreground tabular-nums">{rows.length}</span>
                    </TabsTrigger>
                    {tabs.map((kind) => (
                      <TabsTrigger key={kind} value={kind}>
                        {tabLabel(kind)} <span className="text-xs text-muted-foreground tabular-nums">{counts.get(kind)}</span>
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </div>
              </Tabs>
            );
          }}
        </table.Subscribe>

        <DataTable table={table} aria-labelledby="files-title">
          <DataTableToolbar table={table}>
            <ExportButtons scope={place.scope} dir={place.dir} disabled={Boolean(place.q)} />
          </DataTableToolbar>
        </DataTable>
      </CardContent>
    </Card>
  );
}

const TAIL = 12;

/**
 * Long names are cut in the middle, not at the end: the tail is what tells
 * "holiday.part1.rar" from "holiday.part2.rar". The head shrinks with an
 * ellipsis and the tail never does.
 */
export function SplitName({ name }: { name: string }) {
  if (name.length <= TAIL * 2) return <span className="truncate whitespace-pre">{name}</span>;
  return (
    <>
      <span className="truncate whitespace-pre">{name.slice(0, -TAIL)}</span>
      <span className="shrink-0 whitespace-pre">{name.slice(-TAIL)}</span>
    </>
  );
}

function NameCell({ row, place }: { row: Row; place: Place }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Glyph row={row} />
      <span className="flex min-w-0 flex-col">
        {row.isDir ? (
          <a
            className="flex min-w-0 max-w-full font-semibold text-foreground hover:text-link hover:underline"
            {...linkTo({ scope: place.scope, dir: row.path })}
            title={row.name}
          >
            <SplitName name={row.name} />
          </a>
        ) : (
          <FileDetails row={row} place={place}>
            <button
              type="button"
              className="flex min-w-0 max-w-full cursor-pointer text-left font-medium text-foreground hover:text-link hover:underline"
              title={row.name}
            >
              <SplitName name={row.name} />
            </button>
          </FileDetails>
        )}
        {place.q && (
          <span className="truncate text-xs text-muted-foreground">
            {parentOf(row.path) === "/" ? "Top level" : parentOf(row.path)}
          </span>
        )}
      </span>
    </div>
  );
}

function Glyph({ row }: { row: Row }) {
  const [broken, setBroken] = useState(false);
  if (row.entry.thumb && !row.isDir && !broken) {
    return (
      // Signed, short-lived URLs on TeraBox's own hosts: nothing for next/image to optimise or cache.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        className="size-8 shrink-0 rounded-md bg-muted object-cover"
        src={row.entry.thumb}
        alt=""
        width={32}
        height={32}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
      />
    );
  }
  const Icon = KIND_ICONS[row.kind];
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
      <Icon className={row.isDir ? "size-4 fill-current text-foreground" : "size-4"} aria-hidden="true" />
    </span>
  );
}

function Owners({ owners }: { owners: PublicAccount[] }) {
  if (owners.length === 1) {
    return (
      <Badge variant="outline" className="max-w-full gap-1.5 font-normal" style={tint(owners[0].color)}>
        <span className="size-1.5 shrink-0 rounded-full bg-(--acct)" aria-hidden="true" />
        <span className="truncate">{owners[0].label}</span>
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="max-w-full gap-1.5 font-normal" title={owners.map((owner) => owner.label).join(", ")}>
      <span className="flex gap-0.5">
        {owners.map((owner) => (
          <span key={owner.id} className="size-1.5 rounded-full bg-(--acct)" style={tint(owner.color)} aria-hidden="true" />
        ))}
      </span>
      {formatCount(owners.length, "account")}
    </Badge>
  );
}

/** TeraBox lists folders without a size; this walks one on request and adds up what is inside. */
function FolderSize({ scope, path }: { scope: string; path: string }) {
  const [asked, setAsked] = useState(false);
  if (!asked) {
    return (
      <Button variant="outline" size="sm" className="ms-auto flex h-7 px-2.5 text-xs" onClick={() => setAsked(true)}>
        Measure
      </Button>
    );
  }
  return (
    <Suspense fallback={<span className="block text-end text-muted-foreground">Measuring…</span>}>
      <MeasuredSize url={exportUrl(scope, path)} />
    </Suspense>
  );
}

function MeasuredSize({ url }: { url: string }) {
  const { epoch } = useHub();
  const result = use(load<Tree>(url, epoch));
  if (!result.ok) {
    return (
      <span className="block text-end text-destructive" title={result.error}>
        Failed
      </span>
    );
  }
  const { root, truncated } = result.data;
  return (
    <span className="block text-end font-medium tabular-nums" title={`${root.fileCount} files in ${root.folderCount} folders`}>
      {truncated ? "≥ " : ""}
      {formatBytes(root.size)}
    </span>
  );
}

/** Deleting one file or folder, asked in a dialog. Returns an error to show, or nothing when it worked. */
function useDelete(subject: Subject) {
  const { accounts, refresh } = useHub();
  const [asking, setAsking] = useState(false);
  const owner = accounts.find((account) => account.id === subject.accountId)?.label ?? "the account";

  async function run(): Promise<string | void> {
    const result = await send("/api/manage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op: "delete", accountId: subject.accountId, path: subject.path }),
    });
    if (!result.ok) return result.error;
    toast.success(`“${subject.name}” moved to the recycle bin`, {
      description: `Of ${owner}. It can be restored from there.`,
      action: { label: "Open bin", onClick: () => go({ bin: true }) },
    });
    refresh();
  }

  const dialog = (
    <Confirm
      open={asking}
      onOpenChange={setAsking}
      title={`Delete “${subject.name}”?`}
      description={`${subject.isDir ? "The folder and everything in it go" : "It goes"} to the recycle bin of ${owner}. It can be restored from there until TeraBox empties it.`}
      action="Delete"
      busyAction="Deleting…"
      run={run}
    />
  );
  return { ask: () => setAsking(true), dialog };
}

async function copyPath(path: string) {
  try {
    await navigator.clipboard.writeText(path);
    toast.success("Path copied", { description: path });
  } catch {
    toast.error("The browser did not allow copying. Select the path and copy it by hand.");
  }
}

/** Opens the bar above the list for a change, and moves focus there once the menu or drawer has closed. */
function useOpenBar() {
  const { setPending } = useHub();
  const opened = useRef(false);

  function open(pending: Pending) {
    opened.current = true;
    setPending(pending);
  }

  /**
   * A closing menu hands focus back to its button. After an item that opened
   * the bar above the list, the bar is where the user carries on, so focus goes
   * to the control it marks with data-first, or its first usable button.
   */
  function focusBar(event: Event) {
    if (!opened.current) return;
    opened.current = false;
    const bar = document.querySelector("[data-action-bar]");
    const target =
      bar?.querySelector<HTMLElement>("[data-first]:not(:disabled)") ?? bar?.querySelector<HTMLElement>("button:not(:disabled)");
    if (!target) return;
    event.preventDefault();
    target.focus();
  }

  return { open, focusBar };
}

function subjectOf(row: Row): Subject {
  return { accountId: row.entry.accountId, path: row.path, name: row.name, isDir: row.isDir };
}

/**
 * A file's details in a drawer, as in the dashboard-01 table: from the right on
 * a wide screen, from the bottom on a phone. The actions are the row menu's.
 */
function FileDetails({ row, place, children }: { row: Row; place: Place; children: ReactNode }) {
  const { accounts } = useHub();
  const isMobile = useIsMobile();
  const queue = useQueueDownloads();
  const [open, setOpen] = useState(false);
  const { open: openBar } = useOpenBar();
  const subject = subjectOf(row);
  const remove = useDelete(subject);
  const owners = row.accountIds.flatMap((id) => accounts.find((account) => account.id === id) ?? []);
  const Icon = KIND_ICONS[row.kind];

  function change(pending: Pending) {
    setOpen(false);
    openBar(pending);
  }

  return (
    <>
      <Drawer direction={isMobile ? "bottom" : "right"} open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>{children}</DrawerTrigger>
        <DrawerContent>
          <DrawerHeader className="gap-1">
            <DrawerTitle className="break-all">{row.name}</DrawerTitle>
            <DrawerDescription>
              {KIND_LABELS[row.kind]} · {formatBytes(row.size)}
            </DrawerDescription>
          </DrawerHeader>
          <div className="flex flex-col gap-5 overflow-y-auto overscroll-contain px-4 text-sm">
            <Preview row={row} icon={Icon} />
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-3">
              <dt className="text-muted-foreground">Size</dt>
              <dd className="font-medium tabular-nums">{formatBytes(row.size)}</dd>
              <dt className="text-muted-foreground">Type</dt>
              <dd>{KIND_LABELS[row.kind]}</dd>
              <dt className="text-muted-foreground">Account</dt>
              <dd>
                <Owners owners={owners} />
              </dd>
              <dt className="text-muted-foreground">Modified</dt>
              <dd className="tabular-nums">{formatMoment(row.mtime)}</dd>
            </dl>
            <div className="grid gap-2">
              <span className="text-muted-foreground" id={`path-${row.key}`}>
                Path
              </span>
              <InputGroup>
                <InputGroupInput readOnly value={row.path} aria-labelledby={`path-${row.key}`} className="font-mono text-xs" />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton size="icon-xs" aria-label="Copy path" onClick={() => copyPath(row.path)}>
                    <Copy />
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
            </div>
            {place.q && (
              <Button asChild variant="outline" className="w-fit">
                <a {...linkTo({ scope: row.entry.accountId, dir: parentOf(row.path) })}>
                  <FolderOpen />
                  Open its folder
                </a>
              </Button>
            )}
          </div>
          <DrawerFooter>
            <div className="grid grid-cols-2 gap-2">
              <Button
                onClick={() => {
                  setOpen(false);
                  void queue([{ accountId: row.entry.accountId, path: row.path, name: row.name, size: row.size, isDir: false }]);
                }}
              >
                <Download />
                Download
              </Button>
              <Button variant="outline" onClick={() => change({ kind: "share", subject })}>
                <Link2 />
                Share
              </Button>
            </div>
            <ButtonGroup className="w-full *:flex-1">
              <Button variant="outline" onClick={() => change({ kind: "rename", subject })}>
                <Pencil />
                Rename
              </Button>
              <Button variant="outline" onClick={() => change({ kind: "move", subject })}>
                <FolderInput />
                Move
              </Button>
              <Button variant="outline" onClick={() => change({ kind: "copy", subject })}>
                <Copy />
                Copy
              </Button>
            </ButtonGroup>
            <Button
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={() => {
                setOpen(false);
                remove.ask();
              }}
            >
              <Trash2 />
              Delete
            </Button>
            <DrawerClose asChild>
              <Button variant="outline">Close</Button>
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
      {remove.dialog}
    </>
  );
}

/**
 * The top of a file's details: a player for video and sound the browser can
 * play, the picture for an image, and the file's own kind of icon otherwise.
 * What plays or opens is passed through from TeraBox by this app's server, so
 * a video can be watched from any point without downloading it first.
 */
function Preview({ row, icon: Icon }: { row: Row; icon: LucideIcon }) {
  const viewer = viewerFor(row.name);
  const source = streamUrl(row.entry.accountId, row.path);
  const frame = "aspect-video w-full rounded-lg bg-muted outline -outline-offset-1 outline-black/10 dark:outline-white/10";
  // TeraBox names a picture for kinds it has none for; one that does not load gives way to the icon.
  const [broken, setBroken] = useState(false);
  const picture = broken ? undefined : (row.entry.preview ?? row.entry.thumb);

  return (
    <div className="grid gap-2">
      {viewer === "video" ? (
        <video className={`${frame} bg-black object-contain`} controls preload="none" playsInline poster={picture} src={source}>
          <track kind="captions" />
        </video>
      ) : picture ? (
        // Signed, short-lived URLs on TeraBox's own hosts: nothing for next/image to optimise or cache.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={picture}
          alt=""
          className={`${frame} ${viewer === "image" ? "object-contain" : "object-cover"}`}
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
        />
      ) : (
        <div className={`${frame} flex items-center justify-center text-muted-foreground`}>
          <Icon className="size-10" aria-hidden="true" />
        </div>
      )}
      {viewer === "audio" && (
        <audio className="w-full" controls preload="none" src={source}>
          <track kind="captions" />
        </audio>
      )}
      {viewer && (
        <Button asChild variant="outline" size="sm" className="w-fit">
          <a href={source} target="_blank" rel="noreferrer">
            <ExternalLink />
            {viewer === "image" ? "Open the full picture" : viewer === "page" ? "Open in a new tab" : "Open the player in a new tab"}
          </a>
        </Button>
      )}
    </div>
  );
}

function RowActions({ row, place }: { row: Row; place: Place }) {
  const { accounts } = useHub();
  const queue = useQueueDownloads();
  const { open: openBar, focusBar } = useOpenBar();
  // A folder merged from several accounts is several folders; changes are made in one account at a time.
  const single = row.accountIds.length === 1;
  const subject = subjectOf(row);
  const remove = useDelete(subject);

  function download() {
    void queue(row.accountIds.map((accountId) => ({ accountId, path: row.path, name: row.name, size: row.size, isDir: row.isDir })));
  }

  return (
    <>
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8 data-[state=open]:bg-accent" aria-label={`Actions for ${row.name}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="left">Download, share, rename…</TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="end" className="w-52" onCloseAutoFocus={focusBar}>
          <DropdownMenuItem onSelect={download}>
            <Download />
            {row.isDir ? "Download folder" : "Download"}
          </DropdownMenuItem>
          {single && (
            <DropdownMenuItem onSelect={() => openBar({ kind: "share", subject })}>
              <Link2 />
              Share…
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => copyPath(row.path)}>
            <Copy />
            Copy path
          </DropdownMenuItem>
          {place.q && (
            <DropdownMenuItem asChild>
              <a {...linkTo({ scope: row.entry.accountId, dir: parentOf(row.path) })}>
                <FolderOpen />
                Open its folder
              </a>
            </DropdownMenuItem>
          )}
          {row.isDir && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <a href={exportUrl(place.scope === "all" ? "all" : row.entry.accountId, row.path)} target="_blank" rel="noreferrer">
                  <Braces />
                  View folder as JSON
                </a>
              </DropdownMenuItem>
            </>
          )}
          <DropdownMenuSeparator />
          {single ? (
            <>
              <DropdownMenuItem onSelect={() => openBar({ kind: "rename", subject })}>
                <Pencil />
                Rename
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => openBar({ kind: "move", subject })}>
                <FolderInput />
                Move to…
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => openBar({ kind: "copy", subject })}>
                <Copy />
                Copy to…
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={remove.ask}>
                <Trash2 />
                Delete…
              </DropdownMenuItem>
            </>
          ) : (
            <>
              <DropdownMenuLabel className="max-w-56 text-xs font-normal text-muted-foreground">
                This folder is in {formatCount(row.accountIds.length, "account")}. Open one to rename, move or delete it there.
              </DropdownMenuLabel>
              {row.accountIds.map((id) => (
                <DropdownMenuItem key={id} asChild>
                  <a {...linkTo({ scope: id, dir: parentOf(row.path) })}>
                    <FolderOpen />
                    Open in {accounts.find((account) => account.id === id)?.label ?? "account"}
                  </a>
                </DropdownMenuItem>
              ))}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {remove.dialog}
    </>
  );
}

function ExportButtons({ scope, dir, disabled }: { scope: string; dir: string; disabled: boolean }) {
  const { busy, save, viewUrl } = useExport(scope, dir);
  const why = disabled ? "Export works on folders, not search results." : "Every folder and file below this one, with sizes";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <ButtonGroup>
          <Button variant="outline" asChild disabled={disabled}>
            <a href={disabled ? undefined : viewUrl} target="_blank" rel="noreferrer" aria-disabled={disabled}>
              <Braces />
              Open JSON
            </a>
          </Button>
          <Button variant="outline" onClick={save} disabled={disabled || busy}>
            <Download />
            {busy ? "Reading folders…" : "Export JSON"}
          </Button>
        </ButtonGroup>
      </TooltipTrigger>
      <TooltipContent>{why}</TooltipContent>
    </Tooltip>
  );
}
