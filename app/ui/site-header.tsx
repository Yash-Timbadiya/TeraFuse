"use client";

import { Fragment } from "react";
import { ArrowDownToLine, Plus, RotateCw, Search } from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { summarize } from "../client/downloads";
import { formatSpeed } from "../client/format";
import { useHub } from "../client/hub-context";
import { linkTo, type Place } from "../client/place";
import { ThemeToggle } from "./theme-toggle";
import { UploadsButton } from "./uploads-button";

type Crumb = { label: string; place?: Partial<Place> };

function crumbsFor(place: Place, scopeLabel: string): Crumb[] {
  if (place.connect) return [{ label: "Connect account" }];
  if (place.downloads) return [{ label: "Downloads" }];
  if (place.shares) return [{ label: "Shared links" }];
  if (place.bin) return [{ label: "Recycle bin" }];
  const root: Crumb = { label: scopeLabel, place: { scope: place.scope } };
  if (place.q) return [root, { label: "Search" }];
  const segments = place.dir.split("/").filter(Boolean);
  return [
    root,
    ...segments.map((segment, index) => ({
      label: segment,
      place: { scope: place.scope, dir: `/${segments.slice(0, index + 1).join("/")}` },
    })),
  ];
}

/** ⌘ on a Mac, Ctrl everywhere else. The hub only renders in the browser. */
export const MOD_KEY = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";

/** The bar above every view: sidebar switch, where you are, search, and the global actions. */
export function SiteHeader({ place, onSearch }: { place: Place; onSearch: () => void }) {
  const { accounts, refresh, refreshing, downloads, config } = useHub();
  const now = summarize(downloads);
  const scopeLabel = accounts.find((account) => account.id === place.scope)?.label ?? "All accounts";
  const crumbs = crumbsFor(place, scopeLabel);
  const downloadsLabel = now.active > 0 ? `Downloads: ${now.active} active, ${formatSpeed(now.speed)}` : "Downloads";

  return (
    <header className="sticky top-0 z-30 flex h-(--header-height) shrink-0 items-center gap-2 border-b bg-background/95 backdrop-blur-sm supports-backdrop-filter:bg-background/80 md:rounded-t-xl">
      <div className="flex w-full min-w-0 items-center gap-1 px-4 lg:gap-2 lg:px-6">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mx-2 data-[orientation=vertical]:h-4" />

        <Breadcrumb className="min-w-0 flex-1">
          <BreadcrumbList className="flex-nowrap">
            {crumbs.map((crumb, index) => {
              const last = index === crumbs.length - 1;
              // On small screens only the page you are on is shown.
              const hidden = !last ? "hidden md:inline-flex" : undefined;
              return (
                <Fragment key={index}>
                  {index > 0 && <BreadcrumbSeparator className={hidden} />}
                  <BreadcrumbItem className={hidden ?? "min-w-0"}>
                    {last || !crumb.place ? (
                      <BreadcrumbPage className="truncate font-medium">{crumb.label}</BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink className="max-w-40 truncate" {...linkTo(crumb.place)}>
                        {crumb.label}
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                </Fragment>
              );
            })}
          </BreadcrumbList>
        </Breadcrumb>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            className="hidden h-8 w-56 justify-start gap-2 px-2.5 font-normal text-muted-foreground shadow-none sm:inline-flex lg:w-72"
            onClick={onSearch}
          >
            <Search />
            <span className="flex-1 text-left">Search files…</span>
            <KbdGroup>
              <Kbd>{MOD_KEY}</Kbd>
              <Kbd>K</Kbd>
            </KbdGroup>
          </Button>
          <Button variant="outline" size="icon-sm" className="sm:hidden" onClick={onSearch} aria-label="Search files">
            <Search />
          </Button>

          <ButtonGroup className="hidden sm:flex">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={refresh}
                  disabled={refreshing}
                  aria-label={refreshing ? "Refreshing" : "Refresh"}
                >
                  <RotateCw className={refreshing ? "animate-spin" : undefined} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Read accounts and folders again</TooltipContent>
            </Tooltip>
            <ThemeToggle size="icon-sm" />
          </ButtonGroup>

          <UploadsButton />

          {!config.hosted && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button asChild variant={place.downloads ? "secondary" : "outline"} size={now.active > 0 ? "sm" : "icon-sm"}>
                  <a {...linkTo({ downloads: true })} aria-label={downloadsLabel}>
                    <ArrowDownToLine className={now.running > 0 ? "text-success" : undefined} />
                    {now.active > 0 && (
                      <span className="tabular-nums">
                        {now.speed > 0 ? formatSpeed(now.speed) : now.running > 0 ? "Starting" : `${now.active} waiting`}
                      </span>
                    )}
                  </a>
                </Button>
              </TooltipTrigger>
              <TooltipContent>{downloadsLabel}</TooltipContent>
            </Tooltip>
          )}

          {!place.connect && (
            <Button asChild size="sm" className="hidden md:inline-flex">
              <a {...linkTo({ connect: true })}>
                <Plus />
                Connect
              </a>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
