"use client";

import { Suspense } from "react";
import dynamic from "next/dynamic";
import { BrandMark } from "./ui/icons";

function Opening() {
  return (
    <div className="app" aria-busy="true">
      <aside className="rail">
        <span className="brand">
          <BrandMark />
          TeraBox Hub
        </span>
      </aside>
      <main className="main" />
    </div>
  );
}

// The hub reads everything from this machine's own API with relative URLs,
// so it has nothing useful to render on the server.
const Hub = dynamic(() => import("./hub"), { ssr: false, loading: Opening });

export function HubLoader() {
  return (
    <Suspense fallback={<Opening />}>
      <Hub />
    </Suspense>
  );
}
