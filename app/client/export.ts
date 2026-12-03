"use client";

import { useState } from "react";

export function exportUrl(scope: string, dir: string): string {
  return `/api/export?${new URLSearchParams({ account: scope, dir })}`;
}

/**
 * Walks a folder and everything below it on the server, then saves the tree as
 * a .json file: folder names with total sizes, file names with sizes.
 */
export function useExport(scope: string, dir: string) {
  const [state, setState] = useState<{ busy: boolean; error?: string }>({ busy: false });

  async function save() {
    setState({ busy: true });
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
      setState({ busy: false });
    } catch (error) {
      setState({ busy: false, error: error instanceof Error ? error.message : "Export failed." });
    }
  }

  return { ...state, save, viewUrl: exportUrl(scope, dir) };
}
