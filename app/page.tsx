import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowRight,
  Braces,
  CircleCheck,
  FolderInput,
  FolderTree,
  Gauge,
  Keyboard,
  Lock,
  Pencil,
  RotateCcw,
  Search,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import overviewDark from "@/public/screenshots/overview-dark.png";
import overviewLight from "@/public/screenshots/overview-light.png";
import { CopyCommand } from "./_landing/copy-command";
import { DownloadLanes } from "./_landing/download-lanes";
import NextJs from "./_landing/logos/nextjs";
import ReactLogo from "./_landing/logos/react";
import ShadcnUi from "./_landing/logos/shadcn-ui";
import Tailwind from "./_landing/logos/tailwind";
import TypeScript from "./_landing/logos/typescript";
import { Navbar } from "./_landing/navbar";
import { REPO } from "./_landing/site";
import { Glow, Item, ItemDescription, ItemTitle, LayoutLines, Mockup, MockupFrame, Section, Shot } from "./_landing/parts";
import { GitHubMark } from "./ui/github-mark";
import { Logo } from "./ui/logo";
import { ThemeToggle } from "./ui/theme-toggle";

export const metadata: Metadata = {
  title: "TeraFuse: every TeraBox account in one drive, with fast downloads",
  description:
    "A self-hosted dashboard that shows several TeraBox accounts as one drive and downloads big files over many connections at once.",
};

const FEATURES = [
  { icon: FolderTree, title: "One drive", text: "Every account in one list. Folders with the same path merge into one row." },
  { icon: Search, title: "Search them all", text: "Find a file by name in one account or in every account at once." },
  { icon: Gauge, title: "Space at a glance", text: "Free space per account and added up, and what the open folder holds." },
  { icon: ArrowDownToLine, title: "Parallel downloads", text: "Each file over 1 to 100 connections, spread across TeraBox's servers." },
  { icon: RotateCcw, title: "Pause and resume", text: "Downloads keep what they have, and carry on after a restart." },
  { icon: Pencil, title: "Tidy up", text: "New folder, rename, move, copy and delete, from the row you are on." },
  { icon: Braces, title: "Export as JSON", text: "Any folder tree with sizes, from the page or a local endpoint." },
  { icon: Keyboard, title: "Keyboard first", text: "Ctrl K searches files and jumps to any account or page." },
];

/** Every figure here is from the README's measured test, December 2026, on two free accounts. */
const STATS = [
  { label: "in a browser", value: "30", suffix: "KB/s", text: "the limit TeraBox sets for a free account" },
  { label: "per connection", value: "1", suffix: "MB/s", text: "about what the phone app's links allow" },
  { label: "measured", value: "9", suffix: "MB/s", text: "a 647 MB file over 16 connections" },
  { label: "done in", value: "71", suffix: "s", text: "the same file took over three hours before" },
];

const STEPS = [
  {
    step: "Get the code",
    text: "You need Node.js 20.9 or newer and pnpm.",
    command: "git clone https://github.com/Yash-Timbadiya/TeraFuse.git",
    notes: ["MIT licensed", "Read every line before you run it"],
  },
  {
    step: "Install",
    text: "Fetches Next.js, React and the interface parts.",
    command: "cd TeraFuse && pnpm install",
    notes: ["No database to set up", "No account with anyone but TeraBox"],
  },
  {
    step: "Start it",
    text: "The dashboard opens at 127.0.0.1:3000/dashboard.",
    command: "pnpm dev",
    notes: ["Listens on this computer only", "Then paste an account's ndus cookie"],
  },
];

const QUESTIONS = [
  {
    q: "Is TeraFuse made by TeraBox?",
    a: "No. It is an independent, open source project, not made, endorsed or supported by TeraBox. It calls the same private endpoints as terabox.com and its apps, which TeraBox can change or block at any time.",
  },
  {
    q: "Why is the download so much faster?",
    a: "TeraBox sets a link's speed limit by the app that asks for it. A browser gets about 30 KB/s on a free account; the phone app gets about 1 MB/s for each connection. TeraFuse asks the way the phone app does, then spreads many connections over every file server that holds the file.",
  },
  {
    q: "How does it sign in to my accounts?",
    a: "You paste the ndus session cookie from a browser where you are logged in, so you never type a password into TeraFuse. Log in from an Incognito window, copy the cookie, and close the window without logging out. The dashboard walks you through it.",
  },
  {
    q: "Where are my sessions kept?",
    a: "In one file on your disk, data/accounts.json, which git ignores. The cookies are sent only to TeraBox. Treat that file like a password: do not share, sync or commit it.",
  },
  {
    q: "Can I run it on a server?",
    a: "Please do not. There is no login screen, and the API refuses requests that do not come from its own page on localhost. Run it on the computer you use.",
  },
  {
    q: "Can it upload files?",
    a: "No. TeraFuse is for seeing, organising and downloading what is already in your accounts.",
  },
];

export default function Home() {
  return (
    <TooltipProvider delayDuration={400}>
      <div className="min-h-dvh w-full bg-background text-foreground">
        <LayoutLines />
        <Navbar />

        <main>
          {/* Hero: the claim, two ways in, and the real dashboard under a soft light. */}
          <Section className="overflow-hidden pt-10 pb-0 fade-bottom sm:pt-16 sm:pb-0 md:pt-20 md:pb-0">
            <div className="mx-auto flex max-w-container flex-col gap-12 sm:gap-24">
              <div className="flex flex-col items-center gap-6 text-center sm:gap-10">
                <Badge variant="outline" className="animate-appear gap-2 rounded-full px-3 py-1 text-xs font-medium opacity-0">
                  <span className="text-muted-foreground">Free, open source, runs on your computer</span>
                  <a href={REPO} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-foreground">
                    Read the code
                    <ArrowRight className="size-3" />
                  </a>
                </Badge>
                <h1 className="relative z-10 inline-block max-w-5xl animate-appear bg-linear-to-r from-foreground to-foreground bg-clip-text text-4xl leading-tight font-semibold tracking-tight text-balance text-transparent opacity-0 sm:text-6xl sm:leading-tight md:text-7xl md:leading-[1.1] dark:to-muted-foreground">
                  Every TeraBox account, one fast drive
                </h1>
                <p className="relative z-10 max-w-185 animate-appear text-base font-medium text-balance text-muted-foreground opacity-0 delay-100 sm:text-xl">
                  TeraFuse merges the files of several TeraBox accounts into one list and downloads big files over many
                  connections at once, at the full speed of your line.
                </p>
                <div className="relative z-10 flex animate-appear flex-wrap justify-center gap-4 opacity-0 delay-200">
                  <Button asChild size="lg">
                    <Link href="/dashboard">
                      Open dashboard
                      <ArrowRight />
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="glow">
                    <a href={REPO} target="_blank" rel="noreferrer">
                      <GitHubMark />
                      GitHub
                    </a>
                  </Button>
                </div>
                <div className="relative w-full pt-12">
                  {/* Above the frame, so it never covers the screenshot's own controls. */}
                  <Badge variant="outline" className="absolute top-3 right-2 z-20 animate-appear rounded-full text-muted-foreground opacity-0 delay-300">
                    Demo data
                  </Badge>
                  <MockupFrame className="animate-appear opacity-0 delay-300">
                    <Mockup className="max-h-[720px] w-full bg-background/90">
                      <Shot
                        light={overviewLight}
                        dark={overviewDark}
                        alt="The TeraFuse dashboard with demo data: four accounts shown as one drive, with free space, space per account and the file list."
                        preload
                        className="h-auto"
                      />
                    </Mockup>
                  </MockupFrame>
                  <Glow className="animate-appear-zoom opacity-0 delay-500" />
                </div>
              </div>
            </div>
          </Section>

          {/* What it is built on. */}
          <Section>
            <div className="mx-auto flex max-w-container flex-col items-center gap-8 text-center">
              <h2 className="text-base font-semibold sm:text-2xl">Built with the tools you already know</h2>
              <ul className="flex flex-wrap items-center justify-center gap-8">
                {[
                  { image: NextJs, name: "Next.js", version: "16.4" },
                  { image: ReactLogo, name: "React", version: "19.3" },
                  { image: TypeScript, name: "TypeScript", version: "5" },
                  { image: Tailwind, name: "Tailwind CSS", version: "4.3" },
                  { image: ShadcnUi, name: "shadcn/ui" },
                ].map(({ image: Mark, name, version }) => (
                  <li key={name} className="flex items-center gap-2 text-sm font-medium">
                    <Mark width={24} height={24} aria-hidden="true" className="opacity-70" />
                    <span>{name}</span>
                    {version && <span className="text-muted-foreground tabular-nums">{version}</span>}
                  </li>
                ))}
              </ul>
            </div>
          </Section>

          {/* Everything it does, at a glance. */}
          <Section id="features" className="scroll-mt-16">
            <div className="mx-auto flex max-w-container flex-col items-center gap-6 sm:gap-20">
              <h2 className="max-w-xl text-center text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl sm:leading-tight">
                Stop logging in and out to find a file
              </h2>
              <div className="grid auto-rows-fr grid-cols-1 gap-0 min-[400px]:grid-cols-2 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                {FEATURES.map(({ icon: Icon, title, text }) => (
                  <Item key={title}>
                    <ItemTitle>
                      <Icon className="size-5 shrink-0 stroke-[1.5] text-muted-foreground" aria-hidden="true" />
                      {title}
                    </ItemTitle>
                    <ItemDescription>{text}</ItemDescription>
                  </Item>
                ))}
              </div>
            </div>
          </Section>

          {/* The measured numbers. */}
          <Section>
            <div className="mx-auto max-w-240">
              <dl className="grid grid-cols-2 gap-12 sm:grid-cols-4">
                {STATS.map((stat) => (
                  <div key={stat.label} className="flex flex-col items-start gap-3 text-left">
                    <dt className="text-sm font-semibold text-muted-foreground">{stat.label}</dt>
                    <dd className="flex items-baseline gap-2">
                      <span className="bg-linear-to-r from-foreground to-foreground bg-clip-text text-4xl font-medium text-transparent tabular-nums sm:text-5xl md:text-6xl dark:to-primary">
                        {stat.value}
                      </span>
                      <span className="text-xl font-semibold text-primary sm:text-2xl">{stat.suffix}</span>
                    </dd>
                    <dd className="text-sm font-semibold text-pretty text-muted-foreground">{stat.text}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-12 text-sm text-muted-foreground">
                Measured in December 2026 on two free accounts and a line that carries about 10 MB/s. TeraBox can change its
                limits without notice.
              </p>
            </div>
          </Section>

          {/* How the speed is made, acted out. */}
          <Section id="downloads" className="relative scroll-mt-16 overflow-hidden">
            <div className="relative z-10 mx-auto grid max-w-container grid-cols-1 items-center gap-12 lg:grid-cols-12">
              <div className="flex flex-col gap-6 lg:col-span-5">
                <h2 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl sm:leading-tight">
                  Sixteen connections at a time
                </h2>
                <p className="text-base font-medium text-pretty text-muted-foreground sm:text-lg">
                  TeraBox sets a file&apos;s speed limit by the app that asks for it. TeraFuse asks the way the phone app does, then
                  spreads the file over many connections across TeraBox&apos;s file servers.
                </p>
                <ul className="grid gap-3 text-sm">
                  {[
                    { icon: Gauge, text: "Use about as many connections as your line has MB/s" },
                    { icon: RotateCcw, text: "Pause, resume, and carry on after a restart" },
                    { icon: FolderInput, text: "Whole folders keep their shape on your disk" },
                  ].map(({ icon: Icon, text }) => (
                    <li key={text} className="flex items-center gap-3">
                      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      {text}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="lg:col-span-7">
                <DownloadLanes />
              </div>
            </div>
            <Glow placement="bottom" className="opacity-60" />
          </Section>

          {/* Setup, in the shape of pricing columns. */}
          <Section id="setup" className="scroll-mt-16">
            <div className="mx-auto flex max-w-6xl flex-col items-center gap-12">
              <div className="flex flex-col items-center gap-4 px-4 text-center sm:gap-8">
                <h2 className="text-3xl leading-tight font-semibold tracking-tight sm:text-5xl sm:leading-tight">Running in a minute</h2>
                <p className="max-w-150 text-base font-medium text-muted-foreground sm:text-xl">
                  Three commands, then paste a cookie. No sign-up, no server, nothing to pay.
                </p>
              </div>
              <ol className="grid w-full grid-cols-1 gap-8 lg:grid-cols-3">
                {STEPS.map(({ step, text, command, notes }, index) => (
                  <li
                    key={step}
                    className="relative flex min-w-0 flex-col gap-6 overflow-hidden rounded-2xl p-6 glass-2 sm:p-8 dark:shadow-xl"
                  >
                    <span
                      className="absolute top-0 left-[10%] h-px w-[80%] bg-linear-to-r from-transparent via-foreground/40 to-transparent"
                      aria-hidden="true"
                    />
                    <header className="flex flex-col gap-2">
                      <h3 className="flex items-center gap-2 font-bold">
                        <span className="flex size-6 items-center justify-center rounded-full border text-xs tabular-nums">{index + 1}</span>
                        {step}
                      </h3>
                      <p className="text-sm text-muted-foreground">{text}</p>
                    </header>
                    <CopyCommand command={command} />
                    <hr className="border-input" />
                    <ul className="flex flex-col gap-2">
                      {notes.map((note) => (
                        <li key={note} className="flex items-center gap-2 text-sm">
                          <CircleCheck className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                          {note}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            </div>
          </Section>

          {/* Questions a careful self-hoster asks first. */}
          <Section id="faq" className="scroll-mt-16">
            <div className="mx-auto flex max-w-container flex-col items-center gap-8">
              <h2 className="text-center text-3xl font-semibold tracking-tight sm:text-5xl">Questions and answers</h2>
              <Accordion type="single" collapsible className="w-full max-w-200">
                {QUESTIONS.map(({ q, a }) => (
                  <AccordionItem key={q} value={q}>
                    <AccordionTrigger className="text-base">{q}</AccordionTrigger>
                    <AccordionContent>
                      <p className="max-w-160 text-pretty text-muted-foreground">{a}</p>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </Section>

          {/* Closing call, with the light rising on hover. */}
          <Section className="group relative overflow-hidden">
            <div className="relative z-10 mx-auto flex max-w-container flex-col items-center gap-6 text-center sm:gap-8">
              <h2 className="max-w-160 text-3xl leading-tight font-semibold tracking-tight sm:text-5xl sm:leading-tight">Open your drive</h2>
              <p className="text-muted-foreground">Already running? Your accounts are one click away.</p>
              <div className="flex flex-wrap justify-center gap-4">
                <Button asChild size="lg">
                  <Link href="/dashboard">
                    Open dashboard
                    <ArrowRight />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="glow">
                  <a href="#setup">How to install</a>
                </Button>
              </div>
            </div>
            <div className="absolute inset-0 translate-y-4 opacity-80 transition-[translate,opacity] duration-500 ease-(--ease-out) group-hover:-translate-y-8 group-hover:opacity-100">
              <Glow placement="bottom" />
            </div>
          </Section>
        </main>

        <footer className="w-full bg-background px-4">
          <div className="mx-auto max-w-container pt-12 pb-4">
            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:grid-cols-4">
              <div className="col-span-2 flex flex-col gap-3 sm:col-span-3 md:col-span-1">
                <div className="flex items-center gap-2">
                  <Logo className="h-5 w-auto text-brand" />
                  <span className="text-xl font-bold">TeraFuse</span>
                </div>
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Lock className="size-3.5 shrink-0" aria-hidden="true" />
                  Your sessions stay on this computer and go only to TeraBox.
                </p>
              </div>
              {[
                {
                  title: "Product",
                  links: [
                    { text: "Dashboard", href: "/dashboard" },
                    { text: "Downloads", href: "/dashboard?downloads=1" },
                    { text: "Setup", href: "#setup" },
                  ],
                },
                {
                  title: "Project",
                  links: [
                    { text: "GitHub", href: REPO },
                    { text: "MIT licence", href: `${REPO}/blob/main/LICENSE` },
                    { text: "Report a problem", href: `${REPO}/issues` },
                  ],
                },
                {
                  title: "Help",
                  links: [
                    { text: "Questions", href: "#faq" },
                    { text: "Connect an account", href: "/dashboard?connect=1" },
                    { text: "Security and limits", href: `${REPO}#security-and-limits` },
                  ],
                },
              ].map((column) => (
                <div key={column.title} className="flex flex-col gap-4">
                  <h3 className="pt-1 font-semibold">{column.title}</h3>
                  {column.links.map((link) =>
                    link.href.startsWith("http") ? (
                      <a key={link.text} href={link.href} target="_blank" rel="noreferrer" className="text-sm text-muted-foreground hover:text-foreground">
                        {link.text}
                      </a>
                    ) : (
                      <Link key={link.text} href={link.href} className="text-sm text-muted-foreground hover:text-foreground">
                        {link.text}
                      </Link>
                    ),
                  )}
                </div>
              ))}
            </div>
            <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t pt-4 text-xs text-muted-foreground sm:flex-row">
              <p>© 2026 TeraFuse contributors. Not affiliated with or endorsed by TeraBox.</p>
              <div className="flex items-center gap-2">
                <span>Theme</span>
                <ThemeToggle variant="ghost" size="icon-sm" />
              </div>
            </div>
          </div>
        </footer>
      </div>
    </TooltipProvider>
  );
}
