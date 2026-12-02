"use client";

import { use, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import type { PublicAccount } from "@/lib/types";
import { forget, load } from "./client/data";
import { HubContext } from "./client/hub-context";
import type { Place } from "./client/place";
import { Browser } from "./ui/browser";
import { Connect } from "./ui/connect";
import { Rail } from "./ui/rail";

export default function Hub() {
  const [epoch, setEpoch] = useState(0);
  const [refreshing, startRefresh] = useTransition();
  const params = useSearchParams();
  const result = use(load<PublicAccount[]>("/api/accounts", epoch));

  function refresh() {
    forget();
    // As a transition, what is on screen stays put until the fresh data arrives.
    startRefresh(() => setEpoch((current) => current + 1));
  }

  if (!result.ok) {
    return (
      <main className="fatal">
        <h1>The account list could not be read</h1>
        <p>{result.error}</p>
        <button type="button" className="btn" onClick={refresh} disabled={refreshing}>
          Try again
        </button>
      </main>
    );
  }

  const accounts = result.data;
  const requested = params.get("a") ?? "all";
  const place: Place = {
    scope: accounts.some((account) => account.id === requested) ? requested : "all",
    dir: params.get("dir") || "/",
    q: (params.get("q") ?? "").trim(),
    connect: params.has("connect") || accounts.length === 0,
  };

  return (
    <HubContext value={{ accounts, epoch, refresh, refreshing }}>
      <div className="app">
        <Rail place={place} />
        <main className="main">{place.connect ? <Connect /> : <Browser place={place} />}</main>
      </div>
    </HubContext>
  );
}
