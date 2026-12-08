"use client";

import { Suspense, use, useRef, useState } from "react";
import type { ColumnDef, Row as TableRow } from "@tanstack/react-table";
import {
  Braces,
  Check,
  Copy,
  Download,
  File,
  FileArchive,
  FileText,
  Film,
  Folder,
  FolderInput,
  FolderOpen,
  Image as ImageIcon,
  MoreHorizontal,
  Music,
  Pencil,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { load } from "../client/data";
import { useQueueDownloads } from "../client/downloads";
import { exportUrl, useExport } from "../client/export";
import { formatBytes, formatCount, formatDay, KIND_LABELS, kindOf, tint, type Kind } from "../client/format";
import { useHub, type Pending } from "../client/hub-context";
import { linkTo, parentOf, type Place } from "../client/place";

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
export const KIND_ICONS: Record<Kind, LucideIcon> = {
  folder: Folder,
  video: Film,
  image: ImageIcon,
  audio: Music,
  archive: FileArchive,
  document: FileText,
  file: File,
};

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
      size: 330,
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
      size: 120,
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
            size: 170,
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
    <Card>
      <CardHeader>
        <CardTitle id="files-title" className="flex items-center gap-2">
          {place.q ? "Search results" : "Files"}
          <Badge variant="secondary" className="tabular-nums">
            {rows.length}
          </Badge>
        </CardTitle>
        <CardDescription>
          {truncated
            ? "The list was cut short, so this is not everything."
            : "Folders first. Download, rename, move or delete from the menu at the end of a row."}
        </CardDescription>
      </CardHeader>

      <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <table.Subscribe selector={(state) => state.columnFilters.find((filter) => filter.id === "kind")?.value}>
          {(value) => {
            const active = Array.isArray(value) && value.length === 1 ? String(value[0]) : "all";
            return (
              <Tabs value={active} onValueChange={(next) => kindColumn?.setFilterValue(next === "all" ? undefined : [next])}>
                <div className="overflow-x-auto">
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
          <span className="flex min-w-0 max-w-full font-medium text-foreground" title={row.name}>
            <SplitName name={row.name} />
          </span>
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

function RowActions({ row, place }: { row: Row; place: Place }) {
  const { accounts, setPending } = useHub();
  const queue = useQueueDownloads();
  const [copied, setCopied] = useState(false);
  // A folder merged from several accounts is several folders; changes are made in one account at a time.
  const single = row.accountIds.length === 1;
  const subject = { accountId: row.entry.accountId, path: row.path, name: row.name, isDir: row.isDir };
  const openedBar = useRef(false);

  function openBar(pending: Pending) {
    openedBar.current = true;
    setPending(pending);
  }

  /**
   * A closing menu hands focus back to its button. After an item that opened
   * the bar above the list, the bar is where the user carries on, so focus goes
   * to the control it marks with data-first, or its first usable button.
   */
  function focusBar(event: Event) {
    if (!openedBar.current) return;
    openedBar.current = false;
    const bar = document.querySelector("[data-action-bar]");
    const target =
      bar?.querySelector<HTMLElement>("[data-first]:not(:disabled)") ?? bar?.querySelector<HTMLElement>("button:not(:disabled)");
    if (!target) return;
    event.preventDefault();
    target.focus();
  }

  function download() {
    void queue(row.accountIds.map((accountId) => ({ accountId, path: row.path, name: row.name, size: row.size, isDir: row.isDir })));
  }

  async function copyPath() {
    try {
      await navigator.clipboard.writeText(row.path);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${row.name}`}>
          {copied ? <Check /> : <MoreHorizontal />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onCloseAutoFocus={focusBar}>
        <DropdownMenuItem onSelect={download}>
          <Download />
          {row.isDir ? "Download folder" : "Download"}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={copyPath}>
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
            <DropdownMenuItem variant="destructive" onSelect={() => openBar({ kind: "delete", subject })}>
              <Trash2 />
              Delete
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
  );
}

function ExportButtons({ scope, dir, disabled }: { scope: string; dir: string; disabled: boolean }) {
  const { busy, error, save, viewUrl } = useExport(scope, dir);
  const why = disabled ? "Export works on folders, not search results." : undefined;

  return (
    <div className="flex items-center gap-2">
      {error && (
        <span className="hidden max-w-72 text-xs text-destructive md:block" role="alert">
          {error}
        </span>
      )}
      <Button variant="ghost" asChild disabled={disabled}>
        <a href={disabled ? undefined : viewUrl} target="_blank" rel="noreferrer" aria-disabled={disabled} title={why}>
          <Braces />
          Open JSON
        </a>
      </Button>
      <Button onClick={save} disabled={disabled || busy} title={why ?? "Every folder and file below this one, with sizes"}>
        <Download />
        {busy ? "Reading folders…" : "Export JSON"}
      </Button>
    </div>
  );
}
