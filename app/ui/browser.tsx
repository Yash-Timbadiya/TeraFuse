"use client";

import { Fragment, Suspense, use, useState, type CSSProperties, type FormEvent } from "react";
import type { Entry, Listing, PublicAccount } from "@/lib/types";
import { load } from "../client/data";
import { formatBytes, formatCount, formatDay, formatMoment, kindOf, tint } from "../client/format";
import { useHub } from "../client/hub-context";
import { go, linkTo, listingUrl, parentOf, type Place } from "../client/place";
import { KindIcon } from "./icons";

export function Browser({ place }: { place: Place }) {
  const { accounts, refresh, refreshing } = useHub();
  const scopeAccount = accounts.find((account) => account.id === place.scope);
  const scopeLabel = scopeAccount?.label ?? "All accounts";
  const segments = place.dir.split("/").filter(Boolean);
  const atRoot = segments.length === 0 && !place.q;
  const url = listingUrl(place);

  return (
    <section className="browser">
      <header className="place">
        <div className="place-title">
          {atRoot ? (
            <p className="trail">
              {scopeAccount ? scopeAccount.host : `${formatCount(accounts.length, "account")} merged by folder`}
            </p>
          ) : (
            <nav className="trail" aria-label="Folder path">
              <a {...linkTo({ scope: place.scope })}>{scopeLabel}</a>
              {!place.q &&
                segments.slice(0, -1).map((segment, index) => (
                  <Fragment key={index}>
                    <span aria-hidden="true">/</span>
                    <a {...linkTo({ scope: place.scope, dir: `/${segments.slice(0, index + 1).join("/")}` })}>
                      {segment}
                    </a>
                  </Fragment>
                ))}
              {place.q && (
                <>
                  <span aria-hidden="true">/</span>
                  <span>Search</span>
                </>
              )}
            </nav>
          )}
          <h1>{place.q ? `“${place.q}”` : (segments.at(-1) ?? scopeLabel)}</h1>
        </div>

        <div className="tools">
          <SearchBox key={`${place.scope}:${place.q}`} place={place} scopeLabel={scopeLabel} />
          <button type="button" className="link" onClick={refresh} disabled={refreshing}>
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      <Suspense key={url} fallback={<LedgerWait />}>
        <Ledger url={url} place={place} />
      </Suspense>
    </section>
  );
}

function SearchBox({ place, scopeLabel }: { place: Place; scopeLabel: string }) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    go(q ? { scope: place.scope, q } : { scope: place.scope });
  }
  return (
    <form className="search" role="search" onSubmit={submit}>
      <input
        name="q"
        type="search"
        defaultValue={place.q}
        placeholder={place.scope === "all" ? "Search every account" : `Search ${scopeLabel}`}
        aria-label="Search by file name"
        autoComplete="off"
      />
      {place.q && (
        <a className="link" {...linkTo({ scope: place.scope })}>
          Clear
        </a>
      )}
    </form>
  );
}

type Row = {
  key: string;
  name: string;
  path: string;
  isDir: boolean;
  size: number;
  mtime: number;
  accountIds: string[];
  entry: Entry;
};

/** Across accounts, folders with the same path become one row. Files never merge. */
function toRows(entries: Entry[], mergeFolders: boolean): Row[] {
  const rows: Row[] = [];
  const folders = new Map<string, Row>();
  for (const entry of entries) {
    const merging = mergeFolders && entry.isDir;
    const seen = merging ? folders.get(entry.path) : undefined;
    if (seen) {
      seen.accountIds.push(entry.accountId);
      seen.mtime = Math.max(seen.mtime, entry.mtime);
      continue;
    }
    const row: Row = {
      key: merging ? `dir:${entry.path}` : `${entry.accountId}:${entry.path}`,
      name: entry.name,
      path: entry.path,
      isDir: entry.isDir,
      size: entry.size,
      mtime: entry.mtime,
      accountIds: [entry.accountId],
      entry,
    };
    if (merging) folders.set(entry.path, row);
    rows.push(row);
  }
  return rows;
}

type SortKey = "name" | "size" | "mtime";
type Sort = { by: SortKey; descending: boolean };

const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function sortRows(rows: Row[], sort: Sort): Row[] {
  const direction = sort.descending ? -1 : 1;
  return rows.toSorted((a, b) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    const primary = sort.by === "name" ? 0 : (a[sort.by] - b[sort.by]) * direction;
    return primary || byName.compare(a.name, b.name) * (sort.by === "name" ? direction : 1);
  });
}

const PAGE = 300;

function Ledger({ url, place }: { url: string; place: Place }) {
  const { accounts, epoch } = useHub();
  const result = use(load<Listing>(url, epoch));
  const [sort, setSort] = useState<Sort>({ by: "name", descending: false });
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);

  if (!result.ok) {
    return (
      <p className="notice notice-problem" role="alert">
        {result.error}
      </p>
    );
  }

  const { entries, issues, truncated } = result.data;
  const merged = place.scope === "all";
  const rows = sortRows(toRows(entries, merged), sort);
  const shown = rows.slice(0, limit);
  const accountById = new Map(accounts.map((account) => [account.id, account]));
  const folderCount = rows.filter((row) => row.isDir).length;
  const bytes = rows.reduce((sum, row) => sum + (row.isDir ? 0 : row.size), 0);
  const columns = merged ? 4 : 3;

  function header(by: SortKey, label: string, className?: string) {
    const active = sort.by === by;
    return (
      <th scope="col" className={className} aria-sort={active ? (sort.descending ? "descending" : "ascending") : undefined}>
        <button
          type="button"
          onClick={() => setSort({ by, descending: active ? !sort.descending : by !== "name" })}
          data-active={active}
        >
          {label}
          <span aria-hidden="true">{active ? (sort.descending ? "↓" : "↑") : ""}</span>
        </button>
      </th>
    );
  }

  return (
    <>
      {issues.length > 0 && (
        <ul className="issues">
          {issues.map((issue) => {
            const account = accountById.get(issue.accountId);
            return (
              <li key={issue.accountId} className="tint" style={account && tint(account.color)}>
                <span className="swatch" aria-hidden="true" />
                <span>
                  <b>{account?.label ?? "An account"}</b> was left out. {issue.message}{" "}
                  {issue.expired && (
                    <a className="link" {...linkTo({ connect: true })}>
                      Reconnect
                    </a>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {rows.length === 0 ? (
        issues.length === 0 && (
          <p className="notice">
            {place.q
              ? `No file or folder has “${place.q}” in its name. Search matches names only, not what is inside files.`
              : place.dir === "/"
                ? "Nothing has been uploaded here yet. Files you add in TeraBox show up after Refresh."
                : "This folder is empty."}
          </p>
        )
      ) : (
        <>
          <p className="tally">
            {formatCount(rows.length - folderCount, "file")}
            {folderCount > 0 && `, ${formatCount(folderCount, "folder")}`}
            {bytes > 0 && `, ${formatBytes(bytes)} in total`}
            {truncated && ". The list was cut short, so this is not everything."}
          </p>

          <table className="ledger" data-merged={merged}>
            <colgroup>
              <col />
              {merged && <col className="col-where" />}
              <col className="col-size" />
              <col className="col-mtime" />
            </colgroup>
            <thead>
              <tr>
                {header("name", "Name")}
                {merged && (
                  <th scope="col" className="where">
                    Account
                  </th>
                )}
                {header("size", "Size", "num")}
                {header("mtime", "Modified", "mtime")}
              </tr>
            </thead>
            <tbody>
              {shown.map((row, index) => {
                const open = openKey === row.key;
                const owners = row.accountIds.flatMap((id) => accountById.get(id) ?? []);
                return (
                  <Fragment key={row.key}>
                    <tr style={{ "--i": Math.min(index, 14) } as CSSProperties} data-open={open}>
                      <td>
                        <div className="name">
                          <Glyph row={row} />
                          <span className="name-text">
                            {row.isDir ? (
                              <a
                                className="name-main folder"
                                {...linkTo({ scope: place.scope, dir: row.path })}
                                title={row.name}
                              >
                                <SplitName name={row.name} />
                              </a>
                            ) : (
                              <button
                                type="button"
                                className="name-main"
                                aria-expanded={open}
                                onClick={() => setOpenKey(open ? null : row.key)}
                                title={row.name}
                              >
                                <SplitName name={row.name} />
                              </button>
                            )}
                            {place.q && (
                              <span className="name-path">
                                {parentOf(row.path) === "/" ? "Top level" : parentOf(row.path)}
                              </span>
                            )}
                          </span>
                        </div>
                      </td>
                      {merged && (
                        <td className="where">
                          <Owners owners={owners} />
                        </td>
                      )}
                      <td className="num">{row.isDir ? "" : formatBytes(row.size)}</td>
                      <td className="mtime">{formatDay(row.mtime)}</td>
                    </tr>
                    {open && (
                      <tr className="detail-row">
                        <td colSpan={columns}>
                          <Detail entry={row.entry} account={owners[0]} showFolderLink={Boolean(place.q)} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>

          {rows.length > limit && (
            <button type="button" className="btn btn-outline more" onClick={() => setLimit(limit + PAGE)}>
              Show {Math.min(PAGE, rows.length - limit)} more of {rows.length - limit} remaining
            </button>
          )}
        </>
      )}
    </>
  );
}

const TAIL = 12;

/**
 * Long names are cut in the middle, not at the end: the tail is what tells
 * "holiday.part1.rar" from "holiday.part2.rar".
 */
function SplitName({ name }: { name: string }) {
  if (name.length <= TAIL * 2) return <span className="name-head">{name}</span>;
  return (
    <>
      <span className="name-head">{name.slice(0, -TAIL)}</span>
      <span className="name-tail">{name.slice(-TAIL)}</span>
    </>
  );
}

function Glyph({ row }: { row: Row }) {
  const [broken, setBroken] = useState(false);
  const kind = kindOf(row.name, row.isDir);
  if (row.entry.thumb && !row.isDir && !broken) {
    return (
      // Signed, short-lived URLs on TeraBox's own hosts: nothing for next/image to optimise or cache.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        className="thumb"
        src={row.entry.thumb}
        alt=""
        width={32}
        height={32}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
      />
    );
  }
  return <KindIcon kind={kind} />;
}

function Owners({ owners }: { owners: PublicAccount[] }) {
  if (owners.length === 1) {
    return (
      <span className="owner tint" style={tint(owners[0].color)}>
        <span className="swatch" aria-hidden="true" />
        <span className="owner-label">{owners[0].label}</span>
      </span>
    );
  }
  return (
    <span className="owner" title={owners.map((owner) => owner.label).join(", ")}>
      {owners.map((owner) => (
        <span key={owner.id} className="swatch tint" style={tint(owner.color)} aria-hidden="true" />
      ))}
      <span className="owner-label">{owners.length} accounts</span>
    </span>
  );
}

function Detail({
  entry,
  account,
  showFolderLink,
}: {
  entry: Entry;
  account: PublicAccount | undefined;
  showFolderLink: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [previewBroken, setPreviewBroken] = useState(false);

  async function copyPath() {
    try {
      await navigator.clipboard.writeText(entry.path);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="detail">
      {entry.preview && !previewBroken && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="detail-preview"
          src={entry.preview}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setPreviewBroken(true)}
        />
      )}
      <dl>
        <div>
          <dt>Path</dt>
          <dd className="path">{entry.path}</dd>
        </div>
        <div>
          <dt>Account</dt>
          <dd>{account?.label ?? "Unknown"}</dd>
        </div>
        <div>
          <dt>Size</dt>
          <dd>
            {formatBytes(entry.size)} ({entry.size.toLocaleString()} bytes)
          </dd>
        </div>
        <div>
          <dt>Modified</dt>
          <dd>{formatMoment(entry.mtime)}</dd>
        </div>
        <div className="detail-actions">
          <button type="button" className="link" onClick={copyPath}>
            {copied ? "Path copied" : "Copy path"}
          </button>
          {showFolderLink && (
            <a className="link" {...linkTo({ scope: entry.accountId, dir: parentOf(entry.path) })}>
              Open its folder
            </a>
          )}
        </div>
      </dl>
    </div>
  );
}

function LedgerWait() {
  return (
    <div className="ledger-wait" role="status" aria-label="Loading files">
      {[62, 38, 71, 45, 54, 33].map((width, index) => (
        <span key={index} style={{ "--w": `${width}%`, "--i": index } as CSSProperties} />
      ))}
    </div>
  );
}
