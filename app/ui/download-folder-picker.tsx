"use client";

import { useState } from "react";
import { FolderOpen, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { InputGroupButton } from "@/components/ui/input-group";
import { send } from "../client/data";

export function DownloadFolderPicker({ value, onSelect, disabled }: { value: string; onSelect: (folder: string) => void; disabled: boolean }) {
  const [busy, setBusy] = useState(false);

  async function browse() {
    setBusy(true);
    const result = await send<{ folder: string | null }>("/api/downloads/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ folder: value }),
    });
    setBusy(false);
    if (!result.ok) toast.error(result.error);
    else if (result.data.folder !== null) onSelect(result.data.folder);
  }

  return (
    <InputGroupButton
      type="button"
      disabled={disabled || busy}
      aria-busy={busy}
      onClick={browse}
    >
      {busy ? <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" /> : <FolderOpen aria-hidden="true" />}
      Browse
    </InputGroupButton>
  );
}
