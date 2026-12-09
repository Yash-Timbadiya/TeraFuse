"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { CircleAlert, Eye, EyeOff, Link2, LoaderCircle, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import type { PublicAccount } from "@/lib/types";
import { send } from "../client/data";
import { useHub } from "../client/hub-context";
import { go } from "../client/place";
import { ConnectionIllustration } from "./illustrations";

const Key = Kbd;

const STEPS: { title: ReactNode; body: ReactNode }[] = [
  {
    title: "Sign in to TeraBox",
    body: "Use a private browser window for the account you want to add.",
  },
  {
    title: "Open the cookie list",
    body: (
      <>
        Press <Key>F12</Key> and choose <b className="font-medium text-foreground">Application → Cookies → terabox.com</b>.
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
        Double-click its <b className="font-medium text-foreground">Value</b>, then copy and paste it into the form.
      </>
    ),
  },
  {
    title: "Close the window without logging out",
    body: "Logging out ends the session and disconnects the account.",
  },
];

export function Connect() {
  const { accounts, refresh } = useHub();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [showCookie, setShowCookie] = useState(false);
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
    toast.success(`${result.data.account.label} connected`, { description: "Its files are in the list now." });
    go({ scope: result.data.account.id });
  }

  return (
    <>
      <div className="max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight">
          {first ? "Connect your first TeraBox account" : "Connect another account"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Use the session from a browser where you’re signed in to TeraBox.
        </p>
      </div>

      <div className="grid max-w-5xl items-start gap-4 @2xl/main:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="shadow-xs">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Link2 className="size-4 text-link" aria-hidden="true" />Account details</CardTitle>
            <CardDescription>
              <a href="#session-cookie-guide" className="text-link underline-offset-4 hover:underline">Find your session cookie</a>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4" onSubmit={submit}>
              <div className="grid gap-2">
                <Label htmlFor="connect-cookie">ndus cookie value</Label>
                <InputGroup>
                  <InputGroupInput
                    id="connect-cookie"
                    name="cookie"
                    type={showCookie ? "text" : "password"}
                    required
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="Paste here"
                    className="font-mono"
                    onChange={() => setProblem("")}
                    aria-describedby={problem ? "connect-problem" : undefined}
                    aria-invalid={problem ? true : undefined}
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      type="button"
                      size="icon-xs"
                      onClick={() => setShowCookie((shown) => !shown)}
                      aria-label={showCookie ? "Hide the cookie" : "Show the cookie"}
                      aria-pressed={showCookie}
                    >
                      {showCookie ? <EyeOff /> : <Eye />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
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

              <Button type="submit" disabled={busy} aria-busy={busy}>
                {busy && <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" />}
                {busy ? "Checking with TeraBox…" : "Connect account"}
              </Button>

              <div className="flex gap-2 rounded-lg border bg-muted/35 p-3 text-xs text-muted-foreground">
                <LockKeyhole className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <p>Treat the cookie like a password. TeraFuse stores it on this computer and only sends it to TeraBox.</p>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card id="session-cookie-guide" className="scroll-mt-16 gap-3 shadow-xs">
          <CardHeader>
            <CardTitle>Find your session cookie</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <ConnectionIllustration />
            <ol className="grid gap-3 border-t pt-4">
              {STEPS.map((step, index) => (
                <li key={index} className="flex gap-3">
                  <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-md border bg-muted/50 text-xs font-medium text-muted-foreground">
                    {index + 1}
                  </span>
                  <div className="grid gap-0.5">
                    <p className="text-sm font-medium">{step.title}</p>
                    <p className="text-xs leading-relaxed text-muted-foreground">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
