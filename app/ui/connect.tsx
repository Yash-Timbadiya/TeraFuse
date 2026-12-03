"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, CircleAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PublicAccount } from "@/lib/types";
import { send } from "../client/data";
import { useHub } from "../client/hub-context";
import { go, linkTo } from "../client/place";
import { Topbar } from "./topbar";

function Key({ children }: { children: ReactNode }) {
  return <kbd className="rounded-md border bg-muted px-1.5 py-0.5 font-sans text-[0.8em] font-medium text-foreground">{children}</kbd>;
}

const STEPS: { title: ReactNode; body: ReactNode }[] = [
  {
    title: "Log in inside a private window",
    body: "Open an Incognito window, go to terabox.com and log in to the account you want to add. A private window keeps this session apart from your other accounts.",
  },
  {
    title: "Open the cookie list",
    body: (
      <>
        Press <Key>F12</Key>, choose the <b className="font-medium text-foreground">Application</b> tab, then{" "}
        <b className="font-medium text-foreground">Cookies</b> in the left column and click the TeraBox address under it.
      </>
    ),
  },
  {
    title: (
      <>
        Copy the value of <Key>ndus</Key>
      </>
    ),
    body: (
      <>
        Find the row named <Key>ndus</Key>, double-click its <b className="font-medium text-foreground">Value</b> and copy it.
        Paste it in the form.
      </>
    ),
  },
  {
    title: "Close the window without logging out",
    body: "Pressing Log out ends the session and disconnects the account here. Just close the window.",
  },
];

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
    <>
      <Topbar connectAction={false}>
        {!first && (
          <Button asChild variant="ghost" size="sm">
            <a {...linkTo({})}>
              <ArrowLeft />
              Back to files
            </a>
          </Button>
        )}
      </Topbar>

      <div className="mt-2 mb-6 max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight">
          {first ? "Connect your first TeraBox account" : "Connect another account"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          TeraBox has no sign-in for outside apps, so this one borrows the session of a browser where you are already logged
          in. You never type a password here.
        </p>
      </div>

      <div className="grid max-w-6xl items-start gap-4 @3xl/main:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>How to get the cookie</CardTitle>
            <CardDescription>Four steps, about a minute.</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="grid gap-5">
              {STEPS.map((step, index) => (
                <li key={index} className="flex gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold tabular-nums">
                    {index + 1}
                  </span>
                  <div className="grid gap-1 pt-0.5">
                    <h2 className="text-sm font-semibold">{step.title}</h2>
                    <p className="text-sm text-muted-foreground">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Account details</CardTitle>
            <CardDescription>The cookie opens the whole account, like a password.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4" onSubmit={submit}>
              <div className="grid gap-2">
                <Label htmlFor="connect-cookie">ndus cookie value</Label>
                <Input
                  id="connect-cookie"
                  name="cookie"
                  type="password"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Paste here"
                  aria-describedby={problem ? "connect-problem" : undefined}
                  aria-invalid={problem ? true : undefined}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="connect-label">
                  Name for this account <span className="font-normal text-muted-foreground">optional</span>
                </Label>
                <Input id="connect-label" name="label" type="text" maxLength={40} autoComplete="off" placeholder="e.g. Videos 2" />
              </div>

              {problem && (
                <Alert variant="destructive" id="connect-problem">
                  <CircleAlert />
                  <AlertDescription>{problem}</AlertDescription>
                </Alert>
              )}

              <Button type="submit" disabled={busy}>
                {busy ? "Checking with TeraBox…" : "Connect account"}
              </Button>

              <p className="text-xs text-muted-foreground">
                It is stored on this computer only and is sent to TeraBox and nowhere else.
              </p>
            </form>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
