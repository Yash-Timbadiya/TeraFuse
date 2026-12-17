"use client";

import { Suspense, use, useState } from "react";
import { CircleAlert, Copy, ExternalLink, Link2, Link2Off } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ShareLink, Shares as ShareList } from "@/lib/types";
import { load, send } from "../client/data";
import { formatCount, formatDay, tint } from "../client/format";
import { useHub } from "../client/hub-context";
import { copyText } from "../client/copy";
import { linkTo, SHARES_URL } from "../client/place";
import { Confirm } from "./confirm";
import { SplitName } from "./file-table";
import { Issues } from "./issues";

/** Every TeraBox link the connected accounts have made that still works. */
export function Shares() {
  const { config } = useHub();
  return (
    <>
      <div className="max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight">Shared links</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          TeraBox links to your files that still work. Cancelling one turns the link off; the files stay where they are.
          {config.directLinks && " Direct links are not listed: the server keeps no record of them."}
        </p>
      </div>
      <Suspense fallback={<ListWait label="Loading shared links" />}>
        <Links />
      </Suspense>
    </>
  );
}

function Links() {
  const { accounts, epoch } = useHub();
  const result = use(load<ShareList>(SHARES_URL, epoch));

  if (!result.ok) {
    return (
      <Alert variant="destructive">
        <CircleAlert />
        <AlertTitle>The shared links could not be read</AlertTitle>
        <AlertDescription>{result.error}</AlertDescription>
      </Alert>
    );
  }

  const { links, issues } = result.data;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Issues issues={issues} />
      {links.length === 0 ? (
        issues.length === 0 && (
          <Empty className="border bg-card shadow-xs">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Link2 />
              </EmptyMedia>
              <EmptyTitle>Nothing is shared</EmptyTitle>
              <EmptyDescription>Open the menu at the end of a file or folder&apos;s row and choose Share to make a link.</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button asChild variant="outline">
                <a {...linkTo({})}>Go to the files</a>
              </Button>
            </EmptyContent>
          </Empty>
        )
      ) : (
        <Card className="shadow-xs">
          <CardHeader>
            <CardTitle id="shares-title" className="flex items-center gap-2">
              Links
              <Badge variant="secondary" className="tabular-nums">
                {links.length}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-lg border">
              <Table aria-labelledby="shares-title">
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Account</TableHead>
                    <TableHead>Password</TableHead>
                    <TableHead>Made</TableHead>
                    <TableHead>Works until</TableHead>
                    <TableHead className="text-end">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {links.map((link) => {
                    const owner = accounts.find((account) => account.id === link.accountId);
                    return (
                      <TableRow key={`${link.accountId}:${link.id}`}>
                        <TableCell className="max-w-72 min-w-40">
                          <span className="flex min-w-0 items-center gap-2 font-medium">
                            <SplitName name={link.name || "Untitled"} />
                            {link.files > 1 && (
                              <Badge variant="outline" className="shrink-0 font-normal text-muted-foreground">
                                {formatCount(link.files, "item")}
                              </Badge>
                            )}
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
                        <TableCell>
                          {link.password ? (
                            <button
                              type="button"
                              className="rounded-sm font-mono text-sm underline-offset-4 hover:underline focus-visible:outline-2"
                              onClick={() => copyText(link.password, "Password copied")}
                              aria-label={`Copy the password ${link.password}`}
                            >
                              {link.password}
                            </button>
                          ) : (
                            <span className="text-muted-foreground">None</span>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">{formatDay(link.createdAt)}</TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {link.expiresAt > 0 ? formatDay(link.expiresAt) : <span className="text-muted-foreground">You cancel it</span>}
                        </TableCell>
                        <TableCell>
                          <LinkActions link={link} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function LinkActions({ link }: { link: ShareLink }) {
  const { refresh } = useHub();
  const [cancelling, setCancelling] = useState(false);

  async function cancel(): Promise<string | void> {
    const result = await send("/api/share", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountId: link.accountId, ids: [link.id] }),
    });
    if (!result.ok) return result.error;
    toast.success(`The link to “${link.name}” is cancelled`, { description: "The files are still in TeraBox." });
    refresh();
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <Button variant="outline" size="sm" onClick={() => copyText(link.link, "Link copied")}>
        <Copy />
        Copy link
      </Button>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button asChild variant="ghost" size="icon-sm">
            <a href={link.link} target="_blank" rel="noreferrer" aria-label={`Open the link to ${link.name} on TeraBox`}>
              <ExternalLink />
            </a>
          </Button>
        </TooltipTrigger>
        <TooltipContent>Open on TeraBox</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-destructive hover:text-destructive"
            onClick={() => setCancelling(true)}
            aria-label={`Cancel the link to ${link.name}`}
          >
            <Link2Off />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Cancel this link</TooltipContent>
      </Tooltip>
      <Confirm
        open={cancelling}
        onOpenChange={setCancelling}
        title={`Cancel the link to “${link.name}”?`}
        description="Anyone who has the link can no longer open it. The files stay in TeraBox, and you can share them again with a new link."
        action="Cancel link"
        busyAction="Cancelling…"
        keep="Keep link"
        run={cancel}
      />
    </div>
  );
}

export function ListWait({ label }: { label: string }) {
  return (
    <Card role="status" aria-label={label} className="shadow-xs">
      <CardContent className="grid gap-4">
        <Skeleton className="h-5 w-24" />
        {[62, 38, 71, 45].map((width) => (
          <Skeleton key={width} className="h-6" style={{ width: `${width}%` }} />
        ))}
      </CardContent>
    </Card>
  );
}
