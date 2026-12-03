"use client";

import type { ReactNode } from "react";
import { Plus, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useHub } from "../client/hub-context";
import { linkTo } from "../client/place";
import { ThemeToggle } from "./theme-toggle";

/** The row above every page: sidebar switch, an optional search box, and the global actions. */
export function Topbar({ children, connectAction = true }: { children?: ReactNode; connectAction?: boolean }) {
  const { refresh, refreshing } = useHub();
  return (
    <header className="flex min-h-16 flex-wrap items-center gap-2 py-3">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
      <div className="min-w-0 flex-1">{children}</div>
      <Button
        variant="outline"
        size="icon"
        onClick={refresh}
        disabled={refreshing}
        aria-label={refreshing ? "Refreshing" : "Refresh"}
        title="Refresh"
      >
        <RotateCw className={refreshing ? "animate-spin" : undefined} />
      </Button>
      <ThemeToggle />
      {connectAction && (
        <Button asChild>
          <a {...linkTo({ connect: true })}>
            <Plus />
            Connect
          </a>
        </Button>
      )}
    </header>
  );
}
