"use client";

import { createContext, use } from "react";
import type { PublicAccount } from "@/lib/types";

export type HubValue = {
  accounts: PublicAccount[];
  /** Bumped by `refresh`; pass it to `load` so refreshed data is read. */
  epoch: number;
  /** Re-reads accounts, quotas and the current listing. */
  refresh: () => void;
  refreshing: boolean;
};

export const HubContext = createContext<HubValue | null>(null);

export function useHub(): HubValue {
  const value = use(HubContext);
  if (!value) throw new Error("useHub must be used inside <Hub>");
  return value;
}
