"use client";

import { Suspense } from "react";
import dynamic from "next/dynamic";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Skeleton } from "@/components/ui/skeleton";

/** The dashboard's frame while its code and the account list load: grey sidebar, white inset panel. */
function Opening() {
  return (
    <div className="flex min-h-dvh bg-sidebar" aria-busy="true" aria-label="Opening the dashboard">
      <div className="hidden w-72 flex-col gap-3 p-4 md:flex">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="mt-4 h-8 w-full" />
        <Skeleton className="h-6 w-3/4" />
      </div>
      <div className="flex-1 bg-background md:m-2 md:ml-0 md:rounded-xl md:shadow-sm">
        <div className="h-12 border-b" />
      </div>
    </div>
  );
}

// The hub reads everything from this machine's own API with relative URLs,
// so it has nothing useful to render on the server.
const Hub = dynamic(() => import("./hub"), { ssr: false, loading: Opening });

export function HubLoader() {
  return (
    <NuqsAdapter>
      <Suspense fallback={<Opening />}>
        <Hub />
      </Suspense>
    </NuqsAdapter>
  );
}
