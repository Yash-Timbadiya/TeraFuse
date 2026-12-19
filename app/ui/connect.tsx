"use client";

import { useEffect, useEffectEvent, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, CircleAlert, CircleCheck, Eye, EyeOff, Gauge, KeyRound, LoaderCircle, LockKeyhole, Mail, QrCode, RotateCw } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Connected, PublicAccount, QrStart, QrStep } from "@/lib/types";
import { send } from "../client/data";
import { useHub } from "../client/hub-context";
import { go, hrefFor } from "../client/place";
import { DrivePaths } from "./drive-paths";
import { ConnectionIllustration } from "./illustrations";

const Key = Kbd;
const JSON_POST = { method: "POST", headers: { "Content-Type": "application/json" } } as const;

type Step = { title: ReactNode; body: ReactNode };

const QR_STEPS: Step[] = [
  { title: "Open the TeraBox app on your phone", body: "Signed in to the account you want to add." },
  { title: "Scan this code with the app", body: "Use the scanner inside the TeraBox app." },
  { title: "Approve the sign-in on your phone", body: "The account appears here a moment later." },
];

const COOKIE_STEPS: Step[] = [
  { title: "Sign in to TeraBox", body: "Use a private browser window for the account you want to add." },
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
        Double-click its <b className="font-medium text-foreground">Value</b>, then copy and paste it into the form. An export from a cookie
        extension works too.
      </>
    ),
  },
  { title: "Close the window without logging out", body: "Logging out ends the session and disconnects the account." },
];

export function Connect() {
  const { accounts, refresh, config } = useHub();
  const [done, setDone] = useState<Connected | null>(null);
  // A phone cannot scan its own screen, so on a touch device the form comes first.
  const [method, setMethod] = useState(() => (config.passwordLogin && window.matchMedia("(pointer: coarse)").matches ? "password" : "qr"));
  const first = accounts.length === 0;
  const full = config.accountLimit > 0 && accounts.length >= config.accountLimit;

  function connected(result: Connected) {
    // With its first account the hub would move on to the files. This page stays, so a second account can follow.
    window.history.replaceState(null, "", hrefFor({ connect: true }));
    refresh();
    toast.success(result.updated ? `${result.account.label} is signed in again` : `${result.account.label} connected`, {
      description: "Its files are in the list now.",
    });
    setDone(result);
  }

  return (
    <div className="mx-auto w-full max-w-4xl @3xl/main:pt-10">
      <div className="relative isolate mb-7 text-center">
        <h1 className="mx-auto max-w-[20ch] text-3xl leading-tight font-bold tracking-tight text-balance @3xl/main:text-4xl">
          {done ? "Account connected" : full ? "Account limit reached" : first ? "Connect your first TeraBox account" : "Connect another account"}
        </h1>
        {!done && !full && (
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-balance text-muted-foreground">
            {first ? "Choose a sign-in method to see your files here. You can add more accounts at any time." : "Files from this account will appear alongside your other files."}
          </p>
        )}
      </div>

      <div className="relative isolate">
        {!done && !full && (
          <div className="hidden @3xl/main:block [--path-offset:40px]">
            <DrivePaths />
          </div>
        )}
        <Card className="relative gap-0 shadow-none @2xl/main:py-8">
          <CardContent className="px-3 @lg/main:px-6 @2xl/main:px-8">
            {done ? (
              <Done result={done} another={() => setDone(null)} full={full} />
            ) : full ? (
              <Alert>
                <CircleAlert />
                <AlertDescription>
                  This browser already has {config.accountLimit} accounts connected, which is the most this site allows. Disconnect one from the
                  sidebar to add another.
                </AlertDescription>
              </Alert>
            ) : (
              <Tabs value={method} onValueChange={setMethod} className="gap-7">
                <TabsList aria-label="Sign-in method" className="mx-auto w-full @lg/main:w-fit [&_button]:px-2 [&_button]:text-xs @lg/main:[&_button]:px-4 @lg/main:[&_button]:text-sm @max-sm/main:[&_svg]:hidden">
                  <TabsTrigger value="qr">
                    <QrCode />
                    QR code
                  </TabsTrigger>
                  {config.passwordLogin && (
                    <TabsTrigger value="password">
                      <Mail />
                      <span className="@2xl/main:hidden">Password</span>
                      <span className="hidden @2xl/main:inline">Email and password</span>
                    </TabsTrigger>
                  )}
                  <TabsTrigger value="cookie">
                    <KeyRound />
                    <span className="@2xl/main:hidden">Cookie</span>
                    <span className="hidden @2xl/main:inline">Session cookie</span>
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="qr">
                  <QrSignIn onConnected={connected} others={config.passwordLogin ? "your email and password, or a session cookie" : "a session cookie"} />
                </TabsContent>
                {config.passwordLogin && (
                  <TabsContent value="password">
                    <PasswordSignIn onConnected={connected} hosted={config.hosted} />
                  </TabsContent>
                )}
                <TabsContent value="cookie">
                  <CookieSignIn onConnected={connected} />
                </TabsContent>
              </Tabs>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mx-auto mt-5 max-w-2xl text-center text-xs leading-relaxed text-muted-foreground">
        <p className="text-balance">
          <LockKeyhole className="mr-2 inline-block size-3.5 align-text-bottom" aria-hidden="true" />
          {config.hosted
            ? "Signing in gives this browser a TeraBox session. It is kept encrypted in a cookie in this browser, passes through this site’s server on its way to TeraBox, and is not stored on the server. Disconnecting an account removes it."
            : "Signing in gives TeraFuse a TeraBox session. It is stored on this computer and only sent to TeraBox."}
        </p>
      </div>
      {(!config.hosted || config.downloadHosts?.length) ? (
        <aside className="mt-8 flex flex-col items-center gap-4 rounded-xl border border-link/25 bg-link/5 p-5 text-center sm:flex-row sm:text-left">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-link/10 text-link"><Gauge className="size-5" aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold">Download from a slow CDN</h2>
            <p className="mt-1 text-sm text-muted-foreground">Paste a direct file link to download in parallel when the server supports byte ranges. No TeraBox account needed.</p>
          </div>
          <Button asChild><Link href="/downloads">Open Downloads <ArrowRight aria-hidden="true" /></Link></Button>
        </aside>
      ) : null}
    </div>
  );
}

function Steps({ steps }: { steps: Step[] }) {
  return (
    <ol className="grid content-start gap-3">
      {steps.map((step, index) => (
        <li key={index} className="flex gap-3">
          <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-link/10 text-xs font-semibold text-link tabular-nums">
            {index + 1}
          </span>
          <div className="grid gap-0.5">
            <p className="text-sm font-medium">{step.title}</p>
            <p className="text-xs leading-relaxed text-muted-foreground">{step.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Problem({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <Alert variant="destructive" id={id}>
      <CircleAlert />
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}

/** Resolves after `ms`, or at once when the signal is aborted. */
function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

type QrView =
  | { step: "loading" }
  | { step: "code"; image: string; scanned: boolean; name?: string }
  | { step: "expired" }
  | { step: "failed"; error: string };

/**
 * Shows TeraBox's sign-in code and waits for the phone. Each wait is one
 * request that the server holds open for up to half a minute; the next one
 * starts when it answers. The code is not renewed by itself: an open tab left
 * alone stops asking once its code runs out.
 */
function QrSignIn({ onConnected, others }: { onConnected: (result: Connected) => void; others: string }) {
  const [round, setRound] = useState(0);
  const [view, setView] = useState<QrView>({ step: "loading" });
  const connected = useEffectEvent(onConnected);

  useEffect(() => {
    const abort = new AbortController();
    const { signal } = abort;

    async function run() {
      const start = await send<QrStart>("/api/connect/qr", { method: "POST", signal });
      if (signal.aborted) return;
      if (!start.ok) return setView({ step: "failed", error: start.error });
      setView({ step: "code", image: start.data.image, scanned: false });

      let ticket = start.data.ticket;
      let dropped = 0;
      while (!signal.aborted) {
        const step = await send<QrStep>("/api/connect/qr/poll", { ...JSON_POST, body: JSON.stringify({ ticket }), signal });
        if (signal.aborted) return;
        if (!step.ok) {
          // A dropped connection is worth another try; an answer that says no is not.
          if (step.status === 0 && ++dropped <= 3) {
            await pause(2000, signal);
            continue;
          }
          return setView({ step: "failed", error: step.error });
        }
        dropped = 0;
        const answer = step.data;
        if (answer.status === "expired") return setView({ step: "expired" });
        if (answer.status === "done") return connected(answer);
        ticket = answer.ticket;
        const { status, name } = answer;
        setView((shown) => (shown.step === "code" ? { ...shown, scanned: status === "scanned", name } : shown));
      }
    }

    void run();
    return () => abort.abort();
  }, [round]);

  function renew() {
    setView({ step: "loading" });
    setRound((value) => value + 1);
  }

  return (
    <div className="mx-auto grid max-w-2xl items-start gap-6 @2xl/main:grid-cols-[auto_minmax(0,1fr)] @2xl/main:gap-10">
      <div className="grid justify-items-center gap-3">
        <div className="grid size-52 place-items-center ring-4 ring-link/5 overflow-hidden rounded-xl border bg-white p-2">
          {view.step === "code" ? (
            // A data URL made by the server from TeraBox's code: nothing for next/image to optimise.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={view.image} alt="QR code that signs this app in to TeraBox" className={`size-full ${view.scanned ? "opacity-25" : ""}`} />
          ) : view.step === "loading" ? (
            <Skeleton className="size-full rounded-lg" />
          ) : (
            <div className="grid justify-items-center gap-3 px-3 text-center">
              <p className="text-sm text-neutral-600">{view.step === "expired" ? "This code has run out." : "The code could not be shown."}</p>
              <Button size="sm" onClick={renew}>
                <RotateCw />
                New code
              </Button>
            </div>
          )}
        </div>
        <p className="flex min-h-5 items-center justify-center gap-2 text-center text-sm text-muted-foreground" role="status" aria-live="polite">
          {view.step === "loading" ? (
            "Getting a code from TeraBox…"
          ) : view.step === "code" ? (
            <>
              <LoaderCircle className="size-3.5 motion-safe:animate-spin" aria-hidden="true" />
              {view.scanned ? `Scanned${view.name ? ` by ${view.name}` : ""}. Approve it on your phone.` : "Waiting for your phone…"}
            </>
          ) : null}
        </p>
      </div>

      <div className="grid gap-4">
        <Steps steps={QR_STEPS} />
        {view.step === "failed" && <Problem>{view.error}</Problem>}
        <p className="border-t pt-4 text-xs leading-relaxed text-muted-foreground">
          The code works for five minutes. To add a different account, switch to it in the TeraBox app first, then scan a new code. A
          phone cannot scan its own screen: if the app is on this device, or there is no phone at hand, use {others}.
        </p>
      </div>
    </div>
  );
}

function PasswordSignIn({ onConnected, hosted }: { onConnected: (result: Connected) => void; hosted: boolean }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [shown, setShown] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setProblem("");
    const result = await send<Connected>("/api/connect/password", {
      ...JSON_POST,
      body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
    });
    setBusy(false);
    if (!result.ok) return setProblem(result.error);
    onConnected(result.data);
  }

  return (
    <div className="grid items-start gap-6 @2xl/main:grid-cols-2 @2xl/main:gap-10">
      <form className="grid gap-4" onSubmit={submit}>
        <div className="grid gap-2">
          <Label htmlFor="connect-email">TeraBox email</Label>
          <Input
            id="connect-email"
            name="email"
            type="email"
            required
            autoComplete="off"
            spellCheck={false}
            placeholder="you@example.com"
            onChange={() => setProblem("")}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="connect-password">TeraBox password</Label>
          <InputGroup>
            <InputGroupInput
              id="connect-password"
              name="password"
              type={shown ? "text" : "password"}
              required
              maxLength={200}
              autoComplete="off"
              onChange={() => setProblem("")}
              aria-describedby={problem ? "connect-password-problem" : undefined}
              aria-invalid={problem ? true : undefined}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                type="button"
                size="icon-xs"
                onClick={() => setShown((value) => !value)}
                aria-label={shown ? "Hide the password" : "Show the password"}
                aria-pressed={shown}
              >
                {shown ? <EyeOff /> : <Eye />}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </div>
        {problem && <Problem id="connect-password-problem">{problem}</Problem>}
        <Button type="submit" disabled={busy} aria-busy={busy}>
          {busy && <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" />}
          {busy ? "Signing in to TeraBox…" : "Sign in and connect"}
        </Button>
      </form>

      <ul className="grid content-start gap-3 text-xs leading-relaxed text-muted-foreground">
        <li>
          <b className="block text-sm font-medium text-foreground">Where the password goes</b>
          {hosted
            ? "It passes through this site’s server once, on its way to TeraBox, and is not stored or logged. If you would rather not type it here, use the QR code."
            : "TeraFuse sends it to TeraBox once to sign in, and does not store it."}
        </li>
        <li>
          <b className="block text-sm font-medium text-foreground">Signed up with Google, Facebook or Apple?</b>
          Those accounts sign in without a TeraBox password. Use the QR code for them.
        </li>
        <li>
          <b className="block text-sm font-medium text-foreground">If TeraBox asks for more</b>
          Sometimes TeraBox wants a puzzle solved or a code from an email. This form cannot answer those; the QR code can.
        </li>
      </ul>
    </div>
  );
}

function CookieSignIn({ onConnected }: { onConnected: (result: Connected) => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [shown, setShown] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setProblem("");
    const result = await send<Connected>("/api/accounts", { ...JSON_POST, body: JSON.stringify({ cookie: form.get("cookie") }) });
    setBusy(false);
    if (!result.ok) return setProblem(result.error);
    onConnected(result.data);
  }

  return (
    <div className="grid items-start gap-6 @2xl/main:grid-cols-2 @2xl/main:gap-10">
      <form className="grid gap-4" onSubmit={submit}>
        <div className="grid gap-2">
          <Label htmlFor="connect-cookie">ndus cookie value</Label>
          <InputGroup>
            <InputGroupInput
              id="connect-cookie"
              name="cookie"
              type={shown ? "text" : "password"}
              required
              autoComplete="off"
              spellCheck={false}
              placeholder="Paste here"
              className="font-mono"
              onChange={() => setProblem("")}
              aria-describedby={problem ? "connect-cookie-problem" : undefined}
              aria-invalid={problem ? true : undefined}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                type="button"
                size="icon-xs"
                onClick={() => setShown((value) => !value)}
                aria-label={shown ? "Hide the cookie" : "Show the cookie"}
                aria-pressed={shown}
              >
                {shown ? <EyeOff /> : <Eye />}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
          <p className="text-xs text-muted-foreground">Treat it like a password: whoever has it can open the account.</p>
        </div>
        {problem && <Problem id="connect-cookie-problem">{problem}</Problem>}
        <Button type="submit" disabled={busy} aria-busy={busy}>
          {busy && <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" />}
          {busy ? "Checking with TeraBox…" : "Connect account"}
        </Button>
        <ConnectionIllustration />
      </form>
      <Steps steps={COOKIE_STEPS} />
    </div>
  );
}

/** After an account is connected: name it, open it, or add the next one. */
function Done({ result, another, full }: { result: Connected; another: () => void; full: boolean }) {
  const { accounts, refresh } = useHub();
  const account = accounts.find((candidate) => candidate.id === result.account.id) ?? result.account;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function rename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const label = String(new FormData(event.currentTarget).get("label") ?? "").trim();
    if (!label || label === account.label) return;
    setBusy(true);
    setProblem("");
    const renamed = await send<PublicAccount>(`/api/accounts/${encodeURIComponent(account.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label }),
    });
    setBusy(false);
    if (!renamed.ok) return setProblem(renamed.error);
    toast.success(`Account renamed to “${label}”.`);
    refresh();
  }

  return (
    <div className="grid max-w-xl gap-5">
      <div className="flex items-start gap-3">
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
        <div className="grid gap-0.5">
          <h2 className="text-base font-semibold break-words">
            {account.label} {result.updated ? "is signed in again" : "is connected"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {accounts.length > 1 ? `Its files are in the list with your other ${accounts.length === 2 ? "account" : "accounts"}.` : "Its files are in the list."}
          </p>
        </div>
      </div>

      <form className="grid gap-2" onSubmit={rename}>
        <Label htmlFor="connected-label">
          Name for this account <span className="font-normal text-muted-foreground">optional</span>
        </Label>
        <div className="flex gap-2">
          <Input
            key={account.label}
            id="connected-label"
            name="label"
            type="text"
            maxLength={40}
            autoComplete="off"
            defaultValue={account.label}
            onChange={() => setProblem("")}
            aria-describedby={problem ? "connected-label-problem" : undefined}
            aria-invalid={problem ? true : undefined}
          />
          <Button type="submit" variant="outline" disabled={busy}>
            {busy ? "Saving…" : "Save name"}
          </Button>
        </div>
        {problem && <Problem id="connected-label-problem">{problem}</Problem>}
      </form>

      <div className="flex flex-wrap gap-2 border-t pt-5">
        <Button onClick={() => go({ scope: account.id })}>Open its files</Button>
        {!full && (
          <Button variant="outline" onClick={another}>
            Connect another account
          </Button>
        )}
      </div>
    </div>
  );
}
