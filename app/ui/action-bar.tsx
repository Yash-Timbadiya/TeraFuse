"use client";

import { Suspense, use, useState, type FormEvent, type ReactNode } from "react";
import { Check, Copy, FolderInput, FolderPlus, Link2, Pencil, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { FileChange, PublicAccount, Quota, ShareMade } from "@/lib/types";
import { forgetOne, load, send } from "../client/data";
import { formatBytes, formatCount, formatDay } from "../client/format";
import { useHub, type Subject } from "../client/hub-context";
import { copyText } from "../client/copy";
import { parentOf, quotaUrl, SHARES_URL, type Place } from "../client/place";
import { beginUploads, type Picked } from "../client/uploads";

/**
 * One bar above the file list for changes that need input: the new name, or the
 * folder to drop a moved or copied item in. It stays in view while the list
 * scrolls, and while the user walks to another folder. Results are told in toasts.
 */
export function ActionBar({ place }: { place: Place }) {
  const { pending } = useHub();
  if (!pending) return null;
  return (
    <div className="sticky top-14 z-20 rounded-xl border bg-card px-4 py-3 text-sm shadow-md" data-action-bar>
      {pending.kind === "mkdir" ? (
        <NewFolder key={`${place.scope}:${place.dir}`} place={place} />
      ) : pending.kind === "rename" ? (
        <Rename key={pending.subject.path} subject={pending.subject} />
      ) : pending.kind === "share" ? (
        <Share key={`${pending.subject.accountId}:${pending.subject.path}`} subject={pending.subject} />
      ) : pending.kind === "upload" ? (
        <Suspense fallback={<p className="text-muted-foreground">Reading how much room each account has…</p>}>
          <UploadTo files={pending.files} dir={pending.dir} />
        </Suspense>
      ) : pending.kind === "account" ? (
        <AccountName key={pending.accountId} accountId={pending.accountId} />
      ) : (
        <Carry key={`${pending.kind}:${pending.subject.path}`} kind={pending.kind} subject={pending.subject} place={place} />
      )}
    </div>
  );
}

/** Sends one change; on success closes the bar, refreshes the listing and says so in a toast. */
export function useChange() {
  const { refresh, setPending } = useHub();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function apply(change: FileChange, done: string): Promise<boolean> {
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
      return false;
    }
    setPending(null);
    toast.success(done);
    refresh();
    return true;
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

type AccountChoice = { value: string; label: string };

function NewFolder({ place }: { place: Place }) {
  const { accounts } = useHub();
  const { busy, problem, apply } = useChange();
  const choices: AccountChoice[] = (place.scope === "all" ? accounts : accounts.filter((account) => account.id === place.scope)).map(
    (account) => ({ value: account.id, label: account.label }),
  );
  const [owner, setOwner] = useState<AccountChoice | null>(choices[0] ?? null);
  const where = place.dir === "/" ? "the top level" : (place.dir.split("/").at(-1) ?? "");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    if (name && owner) void apply({ op: "mkdir", accountId: owner.value, dir: place.dir, name }, `Folder “${name}” created.`);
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
            <Button type="submit" size="sm" disabled={busy || !owner}>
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
          <Combobox
            items={choices}
            value={owner}
            onValueChange={(next: AccountChoice | null) => setOwner(next ?? owner)}
            isItemEqualToValue={(item: AccountChoice, value: AccountChoice) => item.value === value.value}
          >
            <ComboboxInput placeholder="Account" aria-label="Account to create it in" className="h-8 w-48" />
            <ComboboxContent>
              <ComboboxEmpty>No account by that name.</ComboboxEmpty>
              <ComboboxList>
                {(choice: AccountChoice) => (
                  <ComboboxItem key={choice.value} value={choice}>
                    {choice.label}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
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

function json(body: unknown): RequestInit {
  return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

type Made = { link: string; password: string; expiresAt: number; direct: boolean };

const PERIODS: { value: string; label: string }[] = [
  { value: "1", label: "1 day" },
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "0", label: "Until cancelled" },
];

/**
 * Makes a link to one file or folder. A TeraBox link opens on TeraBox's site.
 * On a hosted TeraFuse there is also the direct link, which opens on this site
 * and needs no TeraBox account. Once made, the link stays in the bar to be copied.
 */
function Share({ subject }: { subject: Subject }) {
  const { config } = useHub();
  const [direct, setDirect] = useState(false);
  const [days, setDays] = useState("7");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [made, setMade] = useState<Made | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = direct ? "" : String(new FormData(event.currentTarget).get("password") ?? "").trim();
    if (password && !/^[0-9a-zA-Z]{4}$/.test(password)) {
      setProblem("A link password is exactly four letters or digits.");
      return;
    }
    setBusy(true);
    setProblem("");
    let next: Made;
    if (direct) {
      const result = await send<{ token: string; expiresAt: number }>(
        "/api/share/direct",
        json({ accountId: subject.accountId, path: subject.path, isDir: subject.isDir, days: Number(days) }),
      );
      setBusy(false);
      if (!result.ok) return setProblem(result.error);
      next = { link: `${window.location.origin}/s#${result.data.token}`, password: "", expiresAt: result.data.expiresAt, direct: true };
    } else {
      const result = await send<ShareMade>("/api/share", json({ accountId: subject.accountId, paths: [subject.path], days: Number(days), password }));
      setBusy(false);
      if (!result.ok) return setProblem(result.error);
      next = { ...result.data, direct: false };
      forgetOne(SHARES_URL);
    }
    setMade(next);
    void copyText(next.link, "Link copied");
  }

  if (made) {
    return (
      <Layout
        icon={<Check className="text-success" />}
        actions={
          <>
            <Button size="sm" onClick={() => copyText(made.link, "Link copied")} data-first>
              <Copy />
              Copy link
            </Button>
            <Cancel label="Done" />
          </>
        }
      >
        <InputGroup className="h-8 max-w-md flex-1 basis-64">
          <InputGroupInput readOnly value={made.link} aria-label={`Link to ${subject.name}`} className="font-mono text-xs" onFocus={(event) => event.currentTarget.select()} />
        </InputGroup>
        <p className="min-w-0 text-muted-foreground">
          {made.password && (
            <>
              Password <b className="font-mono font-medium text-foreground">{made.password}</b>.{" "}
            </>
          )}
          {made.expiresAt > 0 ? `Works until ${formatDay(made.expiresAt)}.` : "Works until you cancel it."}
          {made.direct && " It cannot be cancelled before then."}
        </p>
      </Layout>
    );
  }

  const periods = direct ? PERIODS.filter((period) => period.value !== "0") : PERIODS;
  return (
    <form onSubmit={submit}>
      <Layout
        icon={<Link2 />}
        problem={problem}
        actions={
          <>
            <Button type="submit" size="sm" disabled={busy} data-first>
              {busy ? "Making the link…" : "Create link"}
            </Button>
            <Cancel />
          </>
        }
      >
        <p className="min-w-0 break-words">
          Share <Name>{subject.name}</Name>
        </p>
        {config.directLinks && (
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={direct ? "direct" : "terabox"}
            onValueChange={(value) => {
              if (!value) return;
              setDirect(value === "direct");
              if (value === "direct" && days === "0") setDays("7");
            }}
            aria-label="Kind of link"
          >
            <ToggleGroupItem value="terabox">TeraBox link</ToggleGroupItem>
            <ToggleGroupItem value="direct">Direct link</ToggleGroupItem>
          </ToggleGroup>
        )}
        <Select value={days} onValueChange={setDays}>
          <SelectTrigger size="sm" className="w-40" aria-label="How long the link works">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {periods.map((period) => (
              <SelectItem key={period.value} value={period.value}>
                {period.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!direct && (
          <Input
            name="password"
            className="h-8 w-36"
            placeholder="Password, optional"
            aria-label="Password for the link, four letters or digits, optional"
            autoComplete="off"
            spellCheck={false}
            maxLength={4}
            onChange={() => setProblem("")}
          />
        )}
        {direct && (
          <p className="basis-full text-xs text-muted-foreground">
            Opens on this site and downloads without a TeraBox account. It works until its time is up and cannot be cancelled before that.
          </p>
        )}
      </Layout>
    </form>
  );
}

type Target = { value: string; label: string; free: number | null };

/** Files chosen while all accounts are on screen: they go to one account, picked here. */
function UploadTo({ files, dir }: { files: Picked[]; dir: string }) {
  const { accounts, epoch, setPending } = useHub();
  const bytes = files.reduce((sum, picked) => sum + picked.file.size, 0);
  // The quotas are already on screen in the sidebar, so reading them here does not wait.
  const targets: Target[] = [];
  for (const account of accounts) {
    const quota = use(load<Quota>(quotaUrl(account.id), epoch));
    const free = quota.ok && quota.data.total > 0 ? Math.max(quota.data.total - quota.data.used, 0) : null;
    targets.push({ value: account.id, label: free === null ? account.label : `${account.label} · ${formatBytes(free)} free`, free });
  }
  // The account with the most room is offered first.
  const roomiest = targets.toSorted((a, b) => (b.free ?? -1) - (a.free ?? -1))[0] ?? null;
  const [target, setTarget] = useState<Target | null>(roomiest);
  const tight = target?.free !== null && target?.free !== undefined && target.free < bytes;

  function start() {
    const account: PublicAccount | undefined = accounts.find((candidate) => candidate.id === target?.value);
    if (!account) return;
    setPending(null);
    beginUploads(files, account, dir);
  }

  return (
    <Layout
      icon={<Upload />}
      problem={tight ? "That account does not have room for all of this. TeraBox will refuse what does not fit." : undefined}
      actions={
        <>
          <Button size="sm" onClick={start} disabled={!target} data-first>
            Upload
          </Button>
          <Cancel />
        </>
      }
    >
      <p className="min-w-0">
        Upload {formatCount(files.length, "file")} <span className="text-muted-foreground tabular-nums">({formatBytes(bytes)})</span> to
      </p>
      <Combobox
        items={targets}
        value={target}
        onValueChange={(next: Target | null) => setTarget(next ?? target)}
        isItemEqualToValue={(item: Target, value: Target) => item.value === value.value}
      >
        <ComboboxInput placeholder="Account" aria-label="Account to upload to" className="h-8 w-64" />
        <ComboboxContent>
          <ComboboxEmpty>No account by that name.</ComboboxEmpty>
          <ComboboxList>
            {(choice: Target) => (
              <ComboboxItem key={choice.value} value={choice}>
                {choice.label}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </Layout>
  );
}

/** Gives a connected account another name. Only the name in this app changes. */
function AccountName({ accountId }: { accountId: string }) {
  const { accounts, refresh, setPending } = useHub();
  const account = accounts.find((candidate) => candidate.id === accountId);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const label = String(new FormData(event.currentTarget).get("label") ?? "").trim();
    if (!label || !account || label === account.label) return;
    setBusy(true);
    setProblem("");
    const result = await send(`/api/accounts/${encodeURIComponent(accountId)}`, { ...json({ label }), method: "PATCH" });
    setBusy(false);
    if (!result.ok) return setProblem(result.error);
    setPending(null);
    toast.success(`Account renamed to “${label}”.`);
    refresh();
  }

  if (!account) return <Layout icon={<Pencil />} actions={<Cancel label="Close" />}>That account is no longer connected.</Layout>;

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
        <label htmlFor="account-name" className="shrink-0">
          Name for this account
        </label>
        <Input
          id="account-name"
          name="label"
          className="h-8 max-w-64 flex-1 basis-40"
          defaultValue={account.label}
          autoComplete="off"
          autoFocus
          data-first
          required
          maxLength={40}
          onFocus={(event) => event.currentTarget.select()}
        />
      </Layout>
    </form>
  );
}
