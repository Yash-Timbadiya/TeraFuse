"use client";

import { useEffect } from "react";
import { ArrowUpFromLine, Check, CircleAlert, RotateCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatBytes, formatCount } from "../client/format";
import { useHub } from "../client/hub-context";
import {
  cancelAllUploads,
  cancelUpload,
  clearSettledUploads,
  isLiveUpload,
  retryUpload,
  summarizeUploads,
  useUploads,
  type Upload,
} from "../client/uploads";

/**
 * The uploads of this visit, in the top bar: how far along they are, and a list
 * to cancel or retry from. It is not there until something has been uploaded.
 */
export function UploadsButton() {
  const uploads = useUploads();
  const now = summarizeUploads(uploads);
  const percent = Math.round(now.share * 100);

  // Uploads live in this page; leaving it ends them, so the browser asks first.
  useEffect(() => {
    if (now.live === 0) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [now.live]);

  if (uploads.length === 0) return null;
  const label = now.live > 0 ? `Uploads: ${now.live} to go, ${percent}% sent` : now.failed > 0 ? `Uploads: ${now.failed} failed` : "Uploads: all done";

  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button variant="outline" size={now.live > 0 || now.failed > 0 ? "sm" : "icon-sm"} aria-label={label}>
              <ArrowUpFromLine className={now.live > 0 ? "text-success" : undefined} />
              {now.live > 0 ? (
                <span className="tabular-nums">{percent}%</span>
              ) : (
                now.failed > 0 && <span className="text-destructive tabular-nums">{now.failed} failed</span>
              )}
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <div className="grid gap-0.5">
            <p className="text-sm font-medium">Uploads</p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {now.live > 0
                ? `${formatBytes(now.sent)} of ${formatBytes(now.total)} · ${formatCount(now.live, "file")} to go`
                : `${formatCount(now.done, "file")} uploaded${now.failed > 0 ? `, ${now.failed} failed` : ""}`}
            </p>
          </div>
          {now.live > 0 ? (
            <Button variant="outline" size="sm" onClick={cancelAllUploads}>
              Cancel all
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={clearSettledUploads}>
              Clear list
            </Button>
          )}
        </div>
        <ul className="max-h-80 overflow-y-auto overscroll-contain py-1">
          {uploads.toReversed().map((upload) => (
            <UploadRow key={upload.id} upload={upload} />
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function UploadRow({ upload }: { upload: Upload }) {
  const { accounts } = useHub();
  const owner = accounts.find((account) => account.id === upload.accountId)?.label ?? "Account";
  const share = upload.size > 0 ? Math.min(upload.sent / upload.size, 1) : upload.state === "done" ? 1 : 0;
  const live = isLiveUpload(upload);
  const where = `${owner} · ${upload.dir === "/" ? "Top level" : upload.dir}`;

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-2 text-sm">
      <div className="grid min-w-0 gap-0.5">
        <span className="truncate font-medium">{upload.name}</span>
        <span className={upload.state === "failed" ? "text-xs text-destructive" : "truncate text-xs text-muted-foreground"}>
          {upload.state === "failed" ? upload.error : upload.state === "cancelled" ? "Cancelled" : where}
        </span>
      </div>
      <div className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
        {upload.state === "done" ? (
          <Check className="size-4 text-success" aria-label="Uploaded" />
        ) : upload.state === "failed" ? (
          <CircleAlert className="size-4 text-destructive" aria-hidden="true" />
        ) : upload.state === "uploading" ? (
          `${Math.round(share * 100)}%`
        ) : upload.state === "waiting" ? (
          "Waiting"
        ) : null}
        {live ? (
          <Button variant="ghost" size="icon-xs" onClick={() => cancelUpload(upload.id)} aria-label={`Cancel the upload of ${upload.name}`}>
            <X />
          </Button>
        ) : (
          upload.state !== "done" && (
            <Button variant="ghost" size="icon-xs" onClick={() => retryUpload(upload.id)} aria-label={`Upload ${upload.name} again`}>
              <RotateCw />
            </Button>
          )
        )}
      </div>
      {upload.state === "uploading" && (
        <div className="col-span-2 h-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div
            className="size-full origin-left bg-success motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-linear"
            style={{ transform: `scaleX(${share})` }}
          />
        </div>
      )}
    </li>
  );
}
