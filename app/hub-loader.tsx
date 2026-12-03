"use client";

import { Suspense } from "react";
import dynamic from "next/dynamic";
import { NuqsAdapter } from "nuqs/adapters/next/app";

function Opening() {
  return (
    <div className="flex min-h-dvh" aria-busy="true">
      <div className="hidden w-64 border-r bg-sidebar md:block" />
      <div className="flex-1" />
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
