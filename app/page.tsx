import type { Metadata } from "next";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { ArrowRight, Braces, Cable, ChartPie, CircleAlert, FolderInput, FolderTree, Lock, Pencil, RotateCcw, Search, ServerOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import downloadsDark from "@/public/screenshots/downloads-dark.png";
import downloadsLight from "@/public/screenshots/downloads-light.png";
import folderActionsDark from "@/public/screenshots/folder-actions-dark.png";
import folderActions from "@/public/screenshots/folder-actions.png";
import overviewDark from "@/public/screenshots/overview-dark.png";
import overviewLight from "@/public/screenshots/overview-light.png";
import { CopyCommand } from "./_landing/copy-command";
import { DownloadLanes } from "./_landing/download-lanes";
import { Logo } from "./ui/logo";
import { GitHubMark } from "./ui/github-mark";
import { ThemeToggle } from "./ui/theme-toggle";

export const metadata: Metadata = {
  title: "TeraFuse: every TeraBox account in one drive, with fast downloads",
  description:
    "A self-hosted dashboard that shows several TeraBox accounts as one drive and downloads big files over many connections at once.",
};

const REPO = "https://github.com/Yash-Timbadiya/TeraFuse";

/** A screenshot in both themes: the light one, or the dark one when the page is dark. */
function Shot({ light, dark, alt, className }: { light: StaticImageData; dark: StaticImageData; alt: string; className?: string }) {
  const frame = "w-full rounded-xl outline -outline-offset-1 outline-black/10 dark:outline-white/10";
  return (
    <div className={className}>
      <Image src={light} alt={alt} sizes="(min-width: 1280px) 1100px, 100vw" className={`${frame} dark:hidden`} />
      <Image src={dark} alt={alt} sizes="(min-width: 1280px) 1100px, 100vw" className={`${frame} hidden dark:block`} />
    </div>
  );
}

function Fact({ icon: Icon, title, children }: { icon: typeof Search; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div>
        <dt className="font-semibold">{title}</dt>
        <dd className="mt-1 text-muted-foreground">{children}</dd>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <TooltipProvider delayDuration={400}>
      <div className="min-h-dvh bg-background">
        <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur-md">
          <nav className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-5 sm:px-8" aria-label="Main">
            <Link href="/" className="flex items-center gap-2.5 rounded-md">
              <Logo className="h-6 w-auto text-brand" />
              <span className="text-lg font-bold tracking-tight">TeraFuse</span>
            </Link>
            <div className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
              <a href="#one-drive" className="hover:text-foreground">
                One drive
              </a>
              <a href="#downloads" className="hover:text-foreground">
                Downloads
              </a>
              <a href="#setup" className="hover:text-foreground">
                Setup
              </a>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Button asChild variant="ghost" size="icon" className="hidden sm:inline-flex">
                <a href={REPO} target="_blank" rel="noreferrer" aria-label="TeraFuse on GitHub">
                  <GitHubMark className="size-5" />
                </a>
              </Button>
              <ThemeToggle variant="ghost" />
              <Button asChild>
                <Link href="/dashboard">
                  Open dashboard
                  <ArrowRight />
                </Link>
              </Button>
            </div>
          </nav>
        </header>

        <main>
          {/* First view: the download, split over sixteen connections, working. */}
          <section className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-5 pt-12 pb-16 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:pt-20 lg:pb-24">
            <div className="lg:col-span-5">
              <h1 className="text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl lg:text-[3.5rem]">
                Big files out of TeraBox, sixteen connections at a time.
              </h1>
              <p className="mt-5 max-w-xl text-lg text-pretty text-muted-foreground">
                TeraFuse shows all your TeraBox accounts as one drive and downloads each file in parallel parts, the way TeraBox&apos;s
                phone app does. It runs on your own computer.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link href="/dashboard">
                    Open dashboard
                    <ArrowRight />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <a href={REPO} target="_blank" rel="noreferrer">
                    <GitHubMark />
                    View on GitHub
                  </a>
                </Button>
              </div>
              <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
                <Lock className="size-4 shrink-0" aria-hidden="true" />
                Free and open source. Your sessions stay on this computer and go only to TeraBox.
              </p>
            </div>
            <div className="lg:col-span-7">
              <DownloadLanes />
            </div>
          </section>

          <section id="one-drive" className="scroll-mt-20 border-y bg-canvas">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
              <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
                <div className="lg:col-span-4">
                  <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">Many free accounts, read as one drive.</h2>
                  <p className="mt-4 text-lg text-pretty text-muted-foreground">
                    Stop logging in and out to find which account holds a file, or which one still has room.
                  </p>
                  <dl className="mt-8 grid gap-6">
                    <Fact icon={FolderTree} title="Folders merge by path">
                      A Movies folder in three accounts is one Movies folder here, with a dot for each account it lives in.
                    </Fact>
                    <Fact icon={Search} title="One search for every account">
                      Find a file by name across all of them at once, then jump to the folder it is in.
                    </Fact>
                    <Fact icon={ChartPie} title="Free space, added up">
                      See the combined free space and which account is fullest before you upload more.
                    </Fact>
                  </dl>
                </div>
                <Shot
                  light={overviewLight}
                  dark={overviewDark}
                  alt="The TeraFuse dashboard: four accounts shown as one drive, with free space, space per account and the file list."
                  className="lg:col-span-8"
                />
              </div>
            </div>
          </section>

          <section id="downloads" className="scroll-mt-20">
            <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
              <div className="max-w-3xl">
                <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">Why the download is fast.</h2>
                <p className="mt-4 text-lg text-pretty text-muted-foreground">
                  TeraBox sets a file&apos;s speed limit by the app that asks for it. A browser gets about 30 KB/s on a free account.
                  The phone app gets about 1 MB/s for each connection. TeraFuse asks the way the phone app does, then opens many
                  connections across TeraBox&apos;s file servers.
                </p>
              </div>
              <div className="mt-12 grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
                <Shot
                  light={downloadsLight}
                  dark={downloadsDark}
                  alt="The Downloads page: live speed graph, connection settings, and the download list."
                  className="lg:col-span-8"
                />
                <dl className="grid gap-6 lg:col-span-4">
                  <Fact icon={Cable} title="As many connections as your line">
                    Each connection carries about 1 MB/s, so 16 fills a 10 MB/s line. On that line, 32 or 64 were no faster.
                  </Fact>
                  <Fact icon={RotateCcw} title="Pause, resume, carry on">
                    A paused or interrupted download keeps what it has. Downloads keep going with the page closed, as long as TeraFuse runs.
                  </Fact>
                  <Fact icon={FolderInput} title="Whole folders">
                    Download a folder and its subfolders come along, in the same shape on your disk.
                  </Fact>
                </dl>
              </div>
              <p className="mt-8 text-sm text-muted-foreground">
                Figures measured in December 2026 on two free accounts. TeraBox can change its limits without notice.
              </p>
            </div>
          </section>

          <section className="border-t bg-canvas">
            <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-5 py-20 sm:px-8 lg:grid-cols-12 lg:py-28">
              <div className="lg:col-span-5">
                <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">Tidy up without opening TeraBox.</h2>
                <p className="mt-4 text-lg text-pretty text-muted-foreground">
                  Every row has the same menu, so the drive can be sorted out from one list.
                </p>
                <ul className="mt-8 grid gap-3 text-base">
                  {[
                    { icon: Pencil, text: "Rename files and folders" },
                    { icon: FolderInput, text: "Move or copy them to another folder" },
                    { icon: Trash2, text: "Delete to the account's recycle bin" },
                    { icon: Braces, text: "Export a folder tree, with sizes, as JSON" },
                  ].map(({ icon: Icon, text }) => (
                    <li key={text} className="flex items-center gap-3">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border bg-background">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      {text}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="lg:col-span-7">
                <Shot
                  light={folderActions}
                  dark={folderActionsDark}
                  alt="A folder in TeraFuse with a row's menu open: download, copy path, rename, move, copy and delete."
                />
              </div>
            </div>
          </section>

          <section id="setup" className="dark scroll-mt-16 border-y bg-card text-foreground">
            <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-5 py-20 sm:px-8 lg:grid-cols-12 lg:py-28">
              <div className="lg:col-span-5">
                <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">Running in a minute.</h2>
                <p className="mt-4 text-lg text-pretty text-muted-foreground">
                  You need Node.js and pnpm. Then clone it, install, and start it. The dashboard opens at{" "}
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.9em] text-foreground">127.0.0.1:3000/dashboard</code>.
                </p>
                <p className="mt-4 text-muted-foreground">
                  To add an account you paste its <code className="font-mono text-foreground">ndus</code> cookie from a browser where you are logged in.
                  The dashboard shows how, step by step.
                </p>
              </div>
              <ol className="grid min-w-0 grid-cols-1 content-start gap-5 lg:col-span-7">
                {[
                  { step: "Get the code", command: "git clone https://github.com/Yash-Timbadiya/TeraFuse.git && cd TeraFuse" },
                  { step: "Install", command: "pnpm install" },
                  { step: "Start it", command: "pnpm dev" },
                ].map(({ step, command }, index) => (
                  <li key={step} className="grid min-w-0 grid-cols-1 gap-2">
                    <span className="text-sm font-medium text-muted-foreground">
                      {index + 1}. {step}
                    </span>
                    <CopyCommand command={command} />
                  </li>
                ))}
              </ol>
            </div>
          </section>

          <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">Stays on your computer.</h2>
                <p className="mt-4 text-lg text-pretty text-muted-foreground">
                  There is no TeraFuse server and no sign-up. It is a program you run, talking to TeraBox for you.
                </p>
              </div>
              <dl className="grid gap-6 sm:grid-cols-2 lg:col-span-7">
                <Fact icon={Lock} title="Sessions stay in one file">
                  Account cookies are kept in data/accounts.json on this machine and sent only to TeraBox.
                </Fact>
                <Fact icon={ServerOff} title="Answers this computer only">
                  The app&apos;s API refuses requests that do not come from localhost. Do not put it on the internet.
                </Fact>
                <Fact icon={CircleAlert} title="Not affiliated with TeraBox">
                  It uses TeraBox&apos;s unofficial web API, which can change or break without warning.
                </Fact>
                <Fact icon={Braces} title="MIT licensed">
                  Read every line on GitHub, change it, and run your own copy.
                </Fact>
              </dl>
            </div>
          </section>

          <section className="border-t bg-canvas">
            <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-5 py-16 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-3xl font-bold tracking-tight">Open your drive.</h2>
                <p className="mt-2 text-muted-foreground">Already running? Your accounts are one click away.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link href="/dashboard">
                    Open dashboard
                    <ArrowRight />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <a href="#setup">How to install</a>
                </Button>
              </div>
            </div>
          </section>
        </main>

        <footer className="border-t">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-8 text-sm text-muted-foreground sm:px-8">
            <span className="flex items-center gap-2 text-foreground">
              <Logo className="h-4 w-auto text-brand" />
              <span className="font-semibold">TeraFuse</span>
            </span>
            <span>MIT licence</span>
            <a href={REPO} target="_blank" rel="noreferrer" className="hover:text-foreground">
              GitHub
            </a>
            <span className="basis-full sm:ml-auto sm:basis-auto">Not affiliated with or endorsed by TeraBox.</span>
          </div>
        </footer>
      </div>
    </TooltipProvider>
  );
}
