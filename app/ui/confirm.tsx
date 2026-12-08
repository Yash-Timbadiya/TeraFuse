"use client";

import { useState, type ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/**
 * Asks before something that cannot be undone from here: removing an account,
 * deleting a file, throwing away a half-finished download. Focus starts on the
 * choice that changes nothing. `run` returns an error to show, or nothing when
 * it worked, and the dialog closes only then.
 */
export function Confirm({
  open,
  onOpenChange,
  title,
  description,
  action,
  busyAction,
  keep = "Keep",
  run,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description: ReactNode;
  action: string;
  busyAction: string;
  keep?: string;
  run: () => Promise<string | void>;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  function change(next: boolean) {
    if (busy) return;
    if (!next) setProblem("");
    onOpenChange(next);
  }

  async function confirm() {
    setBusy(true);
    setProblem("");
    const error = await run();
    setBusy(false);
    if (error) setProblem(error);
    else onOpenChange(false);
  }

  return (
    <AlertDialog open={open} onOpenChange={change}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="break-words">{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {problem && (
          <p className="text-sm text-destructive" role="alert">
            {problem}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>{keep}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={busy}
            onClick={(event) => {
              // The dialog stays open until the change has gone through.
              event.preventDefault();
              void confirm();
            }}
          >
            {busy ? busyAction : action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
