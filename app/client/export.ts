"use client";

import { useState } from "react";
import { toast } from "sonner";

export function exportUrl(scope: string, dir: string): string {
  return `/api/export?${new URLSearchParams({ account: scope, dir })}`;
}

/**
 * Walks a folder and everything below it on the server, then saves the tree as
 * a .json file: folder names with total sizes, file names with sizes.
 */
export function useExport(scope: string, dir: string) {
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const id = toast.loading("Reading every folder below this one…");
    try {
      const response = await fetch(`${exportUrl(scope, dir)}&download=1`, { cache: "no-store" });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(typeof body?.error === "string" ? body.error : `Export failed (${response.status}).`);
      }
      const name = /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? "terabox.json";
      const href = URL.createObjectURL(await response.blob());
      Object.assign(document.createElement("a"), { href, download: name }).click();
      URL.revokeObjectURL(href);
      toast.success(`Saved ${name}`, { id, description: "Check your browser's downloads." });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Export failed.", { id });
    } finally {
      setBusy(false);
    }
  }

  return { busy, save, viewUrl: exportUrl(scope, dir) };
}
