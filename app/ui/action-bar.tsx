"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { CircleAlert, CircleCheck, Copy, FolderInput, FolderPlus, LoaderCircle, Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { FileChange } from "@/lib/types";
import { send } from "../client/data";
import { useHub, type Pending, type Subject } from "../client/hub-context";
import { linkTo, parentOf, type Place } from "../client/place";

/**
 * One bar above the file list for every change to files: it asks for the new
 * name, the confirmation or the destination, and reports how it went. It stays
 * in view while the list scrolls, and while the user walks to another folder to
 * drop a moved or copied item there.
 */
export function ActionBar({ place }: { place: Place }) {
  const { pending } = useHub();
  if (!pending) return null;
  return (
    <div className="sticky top-2 z-20 mb-4 rounded-xl border bg-card px-4 py-3 text-sm shadow-sm" data-action-bar>
      {pending.kind === "note" ? (
        <Note note={pending} />
      ) : pending.kind === "mkdir" ? (
        <NewFolder key={`${place.scope}:${place.dir}`} place={place} />
      ) : pending.kind === "rename" ? (
        <Rename key={pending.subject.path} subject={pending.subject} />
      ) : pending.kind === "delete" ? (
        <Delete key={pending.subject.path} subject={pending.subject} />
      ) : (
        <Carry key={`${pending.kind}:${pending.subject.path}`} kind={pending.kind} subject={pending.subject} place={place} />
      )}
    </div>
  );
}

/** Sends one change, then refreshes the listing and says what happened. */
function useChange() {
  const { refresh, setPending } = useHub();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function apply(change: FileChange, done: string) {
    setBusy(true);
    setProblem("");
    const result = await send("/api/manage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(change),
    });
    setBusy(false);
    if (!result.ok) {
      setProblem(result.error);
      return;
    }
    setPending({ kind: "note", tone: "done", text: done });
    refresh();
  }

  return { busy, problem, apply };
}

function Layout({
  icon,
  children,
  actions,
  problem,
}: {
  icon: ReactNode;
  children: ReactNode;
  actions: ReactNode;
  problem?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="flex shrink-0 text-muted-foreground [&>svg]:size-4" aria-hidden="true">
        {icon}
      </span>
      <div className="flex min-w-0 flex-1 basis-64 flex-wrap items-center gap-2">{children}</div>
      <div className="flex shrink-0 items-center gap-2">{actions}</div>
      {problem && (
        <p className="basis-full text-destructive" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

function Name({ children }: { children: string }) {
  return <b className="font-medium text-foreground">“{children}”</b>;
}

/**
 * `first` marks where keyboard focus should land when the bar opens from a
 * row's menu (see RowActions in file-table.tsx): the field to type in, or the
 * choice that changes nothing.
 */
function Cancel({ label = "Cancel", first = false }: { label?: string; first?: boolean }) {
  const { setPending } = useHub();
  return (
    <Button type="button" size="sm" variant="outline" onClick={() => setPending(null)} data-first={first || undefined}>
      {label}
    </Button>
  );
}

function Note({ note }: { note: Extract<Pending, { kind: "note" }> }) {
  const { setPending } = useHub();

  // Good news does not need dismissing; anything else stays until it is read.
  useEffect(() => {
    if (note.tone !== "done") return;
    const timer = setTimeout(() => setPending(null), 6000);
    return () => clearTimeout(timer);
  }, [note, setPending]);

  const icon =
    note.tone === "busy" ? (
      <LoaderCircle className="animate-spin" />
    ) : note.tone === "done" ? (
      <CircleCheck className="text-success" />
    ) : (
      <CircleAlert className="text-destructive" />
    );
  return (
    <Layout
      icon={icon}
      actions={
        note.tone !== "busy" && (
          <Button size="icon-sm" variant="ghost" onClick={() => setPending(null)} aria-label="Dismiss">
            <X />
          </Button>
        )
      }
    >
      <p role={note.tone === "error" ? "alert" : "status"}>
        {note.text}{" "}
        {note.toDownloads && (
          <a className="font-medium text-link underline underline-offset-4" {...linkTo({ downloads: true })}>
            Open Downloads
          </a>
        )}
      </p>
    </Layout>
  );
}

function NewFolder({ place }: { place: Place }) {
  const { accounts } = useHub();
  const { busy, problem, apply } = useChange();
  const choices = place.scope === "all" ? accounts : accounts.filter((account) => account.id === place.scope);
  const [accountId, setAccountId] = useState(choices[0]?.id ?? "");
  const where = place.dir === "/" ? "the top level" : (place.dir.split("/").at(-1) ?? "");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    if (name) void apply({ op: "mkdir", accountId, dir: place.dir, name }, `Folder “${name}” created.`);
  }

  if (place.q) {
    return (
      <Layout icon={<FolderPlus />} actions={<Cancel label="Close" />}>
        <p>Open a folder first; a new folder cannot be made in search results.</p>
      </Layout>
    );
  }

  return (
    <form onSubmit={submit}>
      <Layout
        icon={<FolderPlus />}
        problem={problem}
        actions={
          <>
            <Button type="submit" size="sm" disabled={busy || !accountId}>
              {busy ? "Creating…" : "Create"}
            </Button>
            <Cancel />
          </>
        }
      >
        <label htmlFor="new-folder-name" className="shrink-0">
          New folder in {where}
        </label>
        <Input
          id="new-folder-name"
          name="name"
          className="h-8 max-w-64 flex-1 basis-40"
          placeholder="Folder name"
          autoComplete="off"
          autoFocus
          required
          maxLength={255}
        />
        {choices.length > 1 && (
          <Select value={accountId} onValueChange={setAccountId}>
            <SelectTrigger size="sm" className="max-w-48" aria-label="Account to create it in">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {choices.map((account) => (
                <SelectItem key={account.id} value={account.id}>
                  {account.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Layout>
    </form>
  );
}

function Rename({ subject }: { subject: Subject }) {
  const { busy, problem, apply } = useChange();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    if (!name || name === subject.name) return;
    void apply({ op: "rename", accountId: subject.accountId, path: subject.path, name }, `Renamed to “${name}”.`);
  }

  return (
    <form onSubmit={submit}>
      <Layout
        icon={<Pencil />}
        problem={problem}
        actions={
          <>
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? "Renaming…" : "Rename"}
            </Button>
            <Cancel />
          </>
        }
      >
        <label htmlFor="rename-name" className="shrink-0">
          Rename to
        </label>
        <Input
          id="rename-name"
          name="name"
          className="h-8 flex-1 basis-56"
          defaultValue={subject.name}
          autoComplete="off"
          autoFocus
          data-first
          required
          maxLength={255}
          // Selects the name without its extension, which is the part that usually changes.
          onFocus={(event) => {
            const dot = subject.isDir ? -1 : subject.name.lastIndexOf(".");
            event.currentTarget.setSelectionRange(0, dot > 0 ? dot : subject.name.length);
          }}
        />
      </Layout>
    </form>
  );
}

function Delete({ subject }: { subject: Subject }) {
  const { accounts } = useHub();
  const { busy, problem, apply } = useChange();
  const owner = accounts.find((account) => account.id === subject.accountId)?.label ?? "the account";
  const remove = () =>
    apply({ op: "delete", accountId: subject.accountId, path: subject.path }, `“${subject.name}” moved to the recycle bin.`);

  return (
    <Layout
      icon={<Trash2 />}
      problem={problem}
      actions={
        <>
          <Button size="sm" variant="destructive" onClick={remove} disabled={busy}>
            {busy ? "Deleting…" : "Delete"}
          </Button>
          <Cancel label="Keep" first />
        </>
      }
    >
      <p className="min-w-0 break-words">
        Delete <Name>{subject.name}</Name>
        {subject.isDir ? " and everything in it" : ""}? <span className="text-muted-foreground">It goes to the TeraBox recycle bin of {owner}.</span>
      </p>
    </Layout>
  );
}

/** Move or copy: the item waits here while the user opens the folder it should go into. */
function Carry({ kind, subject, place }: { kind: "move" | "copy"; subject: Subject; place: Place }) {
  const { busy, problem, apply } = useChange();
  const verb = kind === "move" ? "Move" : "Copy";
  const here = place.dir === "/" ? "the top level" : `“${place.dir.split("/").at(-1)}”`;

  const blocked = place.q
    ? "Open a folder; search results are not a place to put it."
    : place.scope !== "all" && place.scope !== subject.accountId
      ? "It can only go to a folder of its own account."
      : place.dir === subject.path || place.dir.startsWith(`${subject.path}/`)
        ? "A folder cannot go inside itself."
        : kind === "move" && place.dir === parentOf(subject.path)
          ? "It is already in this folder. Open the folder it should go into."
          : "";

  const drop = () =>
    apply(
      { op: kind, accountId: subject.accountId, path: subject.path, dest: place.dir },
      `“${subject.name}” ${kind === "move" ? "moved" : "copied"} to ${here}.`,
    );

  return (
    <Layout
      icon={kind === "move" ? <FolderInput /> : <Copy />}
      problem={problem}
      actions={
        <>
          <Button size="sm" onClick={drop} disabled={busy || Boolean(blocked)} data-first>
            {busy ? `${verb === "Move" ? "Moving" : "Copying"}…` : `${verb} here`}
          </Button>
          <Cancel />
        </>
      }
    >
      <p className="min-w-0 break-words">
        {verb} <Name>{subject.name}</Name>.{" "}
        <span className="text-muted-foreground">{blocked || `Open the folder it should go into, then press ${verb} here.`}</span>
      </p>
    </Layout>
  );
}
