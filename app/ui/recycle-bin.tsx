"use client";

import { Suspense, use, useState } from "react";
import { ChevronDown, CircleAlert, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { PublicAccount, Trash, TrashItem } from "@/lib/types";
import { load, send } from "../client/data";
import { formatBytes, formatCount, formatDay, kindOf, tint } from "../client/format";
import { useHub } from "../client/hub-context";
import { parentOf } from "../client/place";
import { Confirm } from "./confirm";
import { KIND_ICONS, SplitName } from "./file-table";
import { Issues } from "./issues";
import { ListWait } from "./shares";

const BIN_URL = "/api/recycle?account=all";

function change(body: unknown) {
  return send<{ removed?: number }>("/api/recycle", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

/** What was deleted from the connected accounts and can still be put back. */
export function RecycleBin() {
  return (
    <>
      <div className="max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight">Recycle bin</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Deleted files and folders stay here until TeraBox removes them for good. Until then they can be put back where they were.
        </p>
      </div>
      <Suspense fallback={<ListWait label="Loading the recycle bin" />}>
        <Bin />
      </Suspense>
    </>
  );
}

function Bin() {
  const { accounts, epoch } = useHub();
  const result = use(load<Trash>(BIN_URL, epoch));

  if (!result.ok) {
    return (
      <Alert variant="destructive">
        <CircleAlert />
        <AlertTitle>The recycle bin could not be read</AlertTitle>
        <AlertDescription>{result.error}</AlertDescription>
      </Alert>
    );
  }

  const { items, issues, truncated } = result.data;
  const holders = accounts.filter((account) => items.some((item) => item.accountId === account.id));
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Issues issues={issues} />
      {items.length === 0 ? (
        issues.length === 0 && (
          <Empty className="border bg-card shadow-xs">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Trash2 />
              </EmptyMedia>
              <EmptyTitle>The recycle bin is empty</EmptyTitle>
              <EmptyDescription>What you delete here or in TeraBox shows up in this list first.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )
      ) : (
        <Card className="shadow-xs">
          <CardHeader>
            <CardTitle id="bin-title" className="flex items-center gap-2">
              Deleted
              <Badge variant="secondary" className="tabular-nums">
                {items.length}
              </Badge>
            </CardTitle>
            {truncated && <CardDescription>Showing a partial list.</CardDescription>}
            <CardAction>
              <EmptyBins holders={holders} items={items} />
            </CardAction>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-lg border">
              <Table aria-labelledby="bin-title">
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Account</TableHead>
                    <TableHead className="text-end">Size</TableHead>
                    <TableHead>Deleted</TableHead>
                    <TableHead>Removed in</TableHead>
                    <TableHead className="text-end">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <BinRow key={`${item.accountId}:${item.id}`} item={item} owner={accounts.find((account) => account.id === item.accountId)} />
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function BinRow({ item, owner }: { item: TrashItem; owner?: PublicAccount }) {
  const { refresh } = useHub();
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const kind = kindOf(item.name, item.isDir);
  const Icon = KIND_ICONS[kind];
  const home = parentOf(item.path);

  async function restore() {
    setBusy(true);
    const result = await change({ op: "restore", accountId: item.accountId, ids: [item.id] });
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(`“${item.name}” restored`, { description: `Back in ${home === "/" ? "the top level" : home}.` });
    refresh();
  }

  async function remove(): Promise<string | void> {
    const result = await change({ op: "delete", accountId: item.accountId, ids: [item.id] });
    if (!result.ok) return result.error;
    toast.success(`“${item.name}” deleted for good`);
    refresh();
  }

  return (
    <TableRow>
      <TableCell className="max-w-80 min-w-44">
        <span className="flex min-w-0 items-center gap-2.5" data-kind={kind}>
          <Icon className="size-4 shrink-0 text-(--k)" aria-hidden="true" />
          <span className="grid min-w-0">
            <span className="flex min-w-0 font-medium">
              <SplitName name={item.name} />
            </span>
            <span className="truncate text-xs text-muted-foreground">{home === "/" ? "Top level" : home}</span>
          </span>
        </span>
      </TableCell>
      <TableCell>
        {owner && (
          <span className="flex items-center gap-2 whitespace-nowrap" style={tint(owner.color)}>
            <span className="size-2 rounded-[2px] bg-(--acct)" aria-hidden="true" />
            {owner.label}
          </span>
        )}
      </TableCell>
      <TableCell className="text-end font-medium whitespace-nowrap tabular-nums">{item.isDir ? <span className="font-normal text-muted-foreground">Folder</span> : formatBytes(item.size)}</TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">{formatDay(item.deletedAt)}</TableCell>
      <TableCell className="whitespace-nowrap tabular-nums">{formatCount(item.daysLeft, "day")}</TableCell>
      <TableCell>
        <div className="flex items-center justify-end gap-1">
          <Button variant="outline" size="sm" onClick={restore} disabled={busy}>
            <RotateCcw />
            {busy ? "Restoring…" : "Restore"}
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setDeleting(true)}
                aria-label={`Delete ${item.name} for good`}
              >
                <Trash2 />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Delete for good</TooltipContent>
          </Tooltip>
        </div>
        <Confirm
          open={deleting}
          onOpenChange={setDeleting}
          title={`Delete “${item.name}” for good?`}
          description={`${item.isDir ? "The folder and everything in it are" : "It is"} removed from TeraBox and cannot be brought back.`}
          action="Delete for good"
          busyAction="Deleting…"
          run={remove}
        />
      </TableCell>
    </TableRow>
  );
}

/** Empties one account's bin. With several accounts holding deleted items, a menu picks which. */
function EmptyBins({ holders, items }: { holders: PublicAccount[]; items: TrashItem[] }) {
  const { refresh } = useHub();
  const [target, setTarget] = useState<PublicAccount | null>(null);
  const count = (account: PublicAccount) => items.filter((item) => item.accountId === account.id).length;

  async function empty(): Promise<string | void> {
    if (!target) return;
    const result = await change({ op: "empty", accountId: target.id });
    if (!result.ok) return result.error;
    toast.success(`The recycle bin of ${target.label} is empty`);
    refresh();
  }

  if (holders.length === 0) return null;
  return (
    <>
      {holders.length === 1 ? (
        <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => setTarget(holders[0])}>
          <Trash2 />
          Empty the bin
        </Button>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="text-destructive hover:text-destructive">
              <Trash2 />
              Empty a bin
              <ChevronDown />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Each account has its own bin</DropdownMenuLabel>
            {holders.map((account) => (
              <DropdownMenuItem key={account.id} variant="destructive" onSelect={() => setTarget(account)}>
                <span className="truncate">{account.label}</span>
                <span className="ml-auto text-xs tabular-nums">{formatCount(count(account), "item")}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <Confirm
        open={target !== null}
        onOpenChange={(open) => !open && setTarget(null)}
        title={`Empty the recycle bin of ${target?.label ?? "this account"}?`}
        description={`${target ? formatCount(count(target), "item") : "Everything in it"} will be removed from TeraBox and cannot be brought back.`}
        action="Empty the bin"
        busyAction="Emptying…"
        run={empty}
      />
    </>
  );
}
