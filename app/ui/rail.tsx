"use client";

import { Suspense, use, useState } from "react";
import type { PublicAccount, Quota } from "@/lib/types";
import { load, send } from "../client/data";
import { formatBytes, formatCount, tint } from "../client/format";
import { useHub } from "../client/hub-context";
import { go, linkTo, quotaUrl, type Place } from "../client/place";
import { BrandMark } from "./icons";

export function Rail({ place }: { place: Place }) {
  const { accounts } = useHub();
  const browsing = !place.connect;

  return (
    <aside className="rail">
      <a className="brand" {...linkTo({})}>
        <BrandMark />
        TeraBox Hub
      </a>

      {accounts.length > 0 && (
        <>
          <Suspense fallback={<div className="capacity capacity-wait" aria-hidden="true" />}>
            <Capacity />
          </Suspense>

          <nav className="accts" aria-label="Accounts">
            <div className="acct" data-current={browsing && place.scope === "all"}>
              <a className="acct-link" {...linkTo({})} aria-current={browsing && place.scope === "all" ? "page" : undefined}>
                <span className="swatch swatch-all" aria-hidden="true">
                  {accounts.slice(0, 4).map((account) => (
                    <i key={account.id} className="tint" style={tint(account.color)} />
                  ))}
                </span>
                All accounts
              </a>
              <p className="acct-sub">{formatCount(accounts.length, "account")} shown as one drive</p>
            </div>

            {accounts.map((account) => (
              <AccountItem key={account.id} account={account} current={browsing && place.scope === account.id} />
            ))}
          </nav>
        </>
      )}

      <div className="rail-foot">
        <a className="btn btn-outline" {...linkTo({ connect: true })} aria-current={place.connect ? "page" : undefined}>
          Connect an account
        </a>
        <p>Sessions are saved only on this computer, in data/accounts.json.</p>
      </div>
    </aside>
  );
}

function AccountItem({ account, current }: { account: PublicAccount; current: boolean }) {
  const { refresh } = useHub();
  const [confirming, setConfirming] = useState(false);
  const [problem, setProblem] = useState("");

  async function remove() {
    const result = await send(`/api/accounts/${encodeURIComponent(account.id)}`, { method: "DELETE" });
    if (!result.ok) {
      setProblem(result.error);
      return;
    }
    if (current) go({});
    refresh();
  }

  return (
    <div className="acct tint" style={tint(account.color)} data-current={current}>
      <a className="acct-link" {...linkTo({ scope: account.id })} aria-current={current ? "page" : undefined}>
        <span className="swatch" aria-hidden="true" />
        <span className="acct-name">{account.label}</span>
      </a>

      {confirming ? (
        <p className="acct-sub acct-confirm">
          {problem || "Remove from this app? Files stay in TeraBox."}
          <span>
            <button type="button" className="link danger" onClick={remove}>
              Remove
            </button>
            <button type="button" className="link" onClick={() => setConfirming(false)}>
              Keep
            </button>
          </span>
        </p>
      ) : (
        <>
          <Suspense fallback={<p className="acct-sub">Reading space…</p>}>
            <AccountQuota account={account} />
          </Suspense>
          <button
            type="button"
            className="acct-remove"
            aria-label={`Remove ${account.label}`}
            title="Remove account"
            onClick={() => setConfirming(true)}
          >
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.600" strokeLinecap="round" />
            </svg>
          </button>
        </>
      )}
    </div>
  );
}

function AccountQuota({ account }: { account: PublicAccount }) {
  const { epoch } = useHub();
  const result = use(load<Quota>(quotaUrl(account.id), epoch));

  if (!result.ok) {
    return (
      <p className="acct-sub acct-problem">
        {result.expired ? "Session expired." : "Can't read this account."}{" "}
        {result.expired && (
          <a className="link" {...linkTo({ connect: true })}>
            Reconnect
          </a>
        )}
      </p>
    );
  }

  const { total, used } = result.data;
  const share = total > 0 ? Math.min(used / total, 1) : 0;
  return (
    <>
      <p className="acct-sub">
        {formatBytes(Math.max(total - used, 0))} free of {formatBytes(total)}
      </p>
      <span className="meter" aria-hidden="true">
        <span style={{ transform: `scaleX(${share})` }} />
      </span>
    </>
  );
}

/** Every account's quota laid end to end: segment width is its size, the fill is what's used. */
function Capacity() {
  const { accounts, epoch } = useHub();

  const segments: { account: PublicAccount; quota: Quota }[] = [];
  for (const account of accounts) {
    const result = use(load<Quota>(quotaUrl(account.id), epoch));
    if (result.ok && result.data.total > 0) segments.push({ account, quota: result.data });
  }

  const total = segments.reduce((sum, s) => sum + s.quota.total, 0);
  const used = segments.reduce((sum, s) => sum + s.quota.used, 0);
  const unread = accounts.length - segments.length;

  if (segments.length === 0) {
    return (
      <section className="capacity">
        <h2>Combined space</h2>
        <p className="capacity-note">No account could be read just now.</p>
      </section>
    );
  }

  return (
    <section className="capacity">
      <h2>Combined space</h2>
      <p className="capacity-figure">
        <strong>{formatBytes(Math.max(total - used, 0))}</strong> free
      </p>
      <div
        className="stack"
        role="img"
        aria-label={`${formatBytes(used)} used of ${formatBytes(total)} across ${formatCount(segments.length, "account")}`}
      >
        {segments.map(({ account, quota }) => (
          <span
            key={account.id}
            className="stack-seg tint"
            style={{ ...tint(account.color), flexGrow: quota.total }}
            title={`${account.label}: ${formatBytes(quota.used)} of ${formatBytes(quota.total)} used`}
          >
            <span style={{ transform: `scaleX(${Math.min(quota.used / quota.total, 1)})` }} />
          </span>
        ))}
      </div>
      <p className="capacity-note">
        {formatBytes(used)} used of {formatBytes(total)}
        {unread > 0 && `, not counting ${formatCount(unread, "account")} that can't be read`}
      </p>
    </section>
  );
}
