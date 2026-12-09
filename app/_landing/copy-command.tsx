"use client";

import { Fragment, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** A shell command with a button that copies it. Says "Copied" for a moment instead of a toast. */
export function CopyCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex items-center gap-2 rounded-lg border bg-background py-1.5 pr-1.5 pl-4">
      <code className="min-w-0 flex-1 font-mono text-sm wrap-break-word whitespace-pre-wrap text-foreground">
        <span className="text-muted-foreground select-none">$ </span>
        {/* A long URL may wrap only after a slash, never mid-word. */}
        {command.split(/(?<=\/)/).map((part, index) => (
          <Fragment key={index}>
            {part}
            <wbr />
          </Fragment>
        ))}
      </code>
      <Button
        size="icon-sm"
        variant="ghost"
        className="relative shrink-0 text-muted-foreground"
        onClick={copy}
        aria-label={copied ? "Copied" : `Copy “${command}”`}
      >
        {/* Both icons stay mounted and trade places, so the swap can be interrupted and never pops. */}
        <Copy
          className={cn(
            "transition-[opacity,scale,filter] duration-200 ease-(--ease-out)",
            copied && "scale-50 opacity-0 blur-[2px]",
          )}
        />
        <Check
          className={cn(
            "absolute text-success transition-[opacity,scale,filter] duration-200 ease-(--ease-out)",
            !copied && "scale-50 opacity-0 blur-[2px]",
          )}
        />
      </Button>
      <span className="sr-only" role="status">
        {copied ? "Copied" : ""}
      </span>
    </div>
  );
}
