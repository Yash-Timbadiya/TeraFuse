"use client";

import { useState, type FormEvent } from "react";
import type { PublicAccount } from "@/lib/types";
import { send } from "../client/data";
import { useHub } from "../client/hub-context";
import { go, linkTo } from "../client/place";

export function Connect() {
  const { accounts, refresh } = useHub();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const first = accounts.length === 0;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setProblem("");
    const result = await send<{ account: PublicAccount }>("/api/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cookie: form.get("cookie"), label: form.get("label") }),
    });
    setBusy(false);
    if (!result.ok) {
      setProblem(result.error);
      return;
    }
    refresh();
    go({ scope: result.data.account.id });
  }

  return (
    <section className="connect">
      <header className="connect-head">
        <p className="trail">
          {first ? (
            "Nothing connected yet"
          ) : (
            <a className="link" {...linkTo({})}>
              Back to files
            </a>
          )}
        </p>
        <h1>{first ? "Connect your first TeraBox account" : "Connect another account"}</h1>
        <p className="lede">
          TeraBox has no sign-in for outside apps, so this one borrows the session of a browser where you are already
          logged in. You never type a password here.
        </p>
      </header>

      <div className="connect-body">
        <ol className="steps">
          <li>
            <h2>Log in inside a private window</h2>
            <p>
              Open an Incognito window, go to terabox.com and log in to the account you want to add. A private window
              keeps this session apart from your other accounts.
            </p>
          </li>
          <li>
            <h2>Open the cookie list</h2>
            <p>
              Press <kbd>F12</kbd>, choose the <b>Application</b> tab, then <b>Cookies</b> in the left column and click
              the TeraBox address under it.
            </p>
          </li>
          <li>
            <h2>
              Copy the value of <code>ndus</code>
            </h2>
            <p>
              Find the row named <code>ndus</code>, double-click its <b>Value</b> and copy it. Paste it in the form.
            </p>
          </li>
          <li>
            <h2>Close the window without logging out</h2>
            <p>Pressing Log out ends the session and disconnects the account here. Just close the window.</p>
          </li>
        </ol>

        <form className="connect-form" onSubmit={submit}>
          <label className="field">
            <span>ndus cookie value</span>
            <input
              name="cookie"
              type="password"
              required
              autoComplete="off"
              spellCheck={false}
              placeholder="Paste here"
              aria-describedby={problem ? "connect-problem" : undefined}
              aria-invalid={problem ? true : undefined}
            />
          </label>
          <label className="field">
            <span>
              Name for this account <em>optional</em>
            </span>
            <input name="label" type="text" maxLength={40} autoComplete="off" placeholder="e.g. Videos 2" />
          </label>

          {problem && (
            <p className="form-problem" id="connect-problem" role="alert">
              {problem}
            </p>
          )}

          <button className="btn" type="submit" disabled={busy}>
            {busy ? "Checking with TeraBox…" : "Connect account"}
          </button>

          <p className="form-note">
            This value opens the whole account, like a password. It is stored on this computer only and is sent to
            TeraBox and nowhere else.
          </p>
        </form>
      </div>
    </section>
  );
}
