import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FolderArchive, FolderInput, Gauge, MonitorPlay, RotateCcw } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DIRECT_LINKS, HOSTED } from "@/lib/config";
import { DashboardPreview } from "./_landing/dashboard-preview";
import { CopyCommand } from "./_landing/copy-command";
import { FeatureBento } from "./_landing/feature-bento";
import { CountUp, MotionRoot, Reveal, RevealItem } from "./_landing/motion";
import { Footer } from "./_landing/footer";
import { Navbar } from "./_landing/navbar";
import { REPO, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./_landing/site";
import { Glow, Section } from "./_landing/parts";
import { GitHubMark } from "./ui/github-mark";
import { ManifoldFigure } from "./_landing/figures/manifold/figure";
import { PiecesFigure } from "./_landing/figures/pieces/figure";
import { TowerFigure } from "./_landing/figures/tower/figure";

export const metadata: Metadata = {
  title: { absolute: "TeraFuse: every TeraBox account in one drive, with fast downloads" },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
};

/** Every figure here is from the README's measured test, December 2026, on two free accounts. */
const STATS = [
  { label: "in a browser", value: 30, suffix: "KB/s", text: "the limit TeraBox sets for a free account" },
  { label: "per connection", value: 1, suffix: "MB/s", text: "about what the phone app's links allow" },
  { label: "measured", value: 9, suffix: "MB/s", text: "a 647 MB file over 16 connections" },
  { label: "done in", value: 71, suffix: "s", text: "the same file took over three hours before" },
];

/**
 * This page is built once, so what it says about the mode is decided when the
 * site is built: a hosted TeraFuse needs TERAFUSE_MODE set for the build too.
 */
const STEPS: { step: string; text: string; command?: string }[] = HOSTED
  ? [
      { step: "Open the dashboard", text: "There is no sign-up. Your accounts are kept in your own browser, encrypted." },
      { step: "Connect an account", text: "Scan a QR code with the TeraBox app, or use one of the other ways the page offers." },
      { step: "Add the others", text: "Every account you connect joins the same list of files." },
    ]
  : [
  {
    step: "Get the code",
    text: "You need Node.js 20.9 or newer and pnpm.",
    command: "git clone https://github.com/Yash-Timbadiya/TeraFuse.git",
  },
  {
    step: "Install",
    text: "Install dependencies from the project folder.",
    command: "cd TeraFuse && pnpm install",
  },
  {
    step: "Start it",
    text: "The dashboard opens at 127.0.0.1:3000/dashboard.",
    command: "pnpm dev",
  },
];

const DOWNLOAD_POINTS = HOSTED
  ? [
      { icon: Gauge, text: "Downloads go to your browser's own download list" },
      { icon: MonitorPlay, text: "Watch a video before you download it" },
      { icon: FolderArchive, text: "A whole folder comes down as one .zip" },
    ]
  : [
      { icon: Gauge, text: "Use about as many connections as your line has MB/s" },
      { icon: RotateCcw, text: "Pause, resume, and carry on after a restart" },
      { icon: FolderInput, text: "Whole folders keep their shape on your disk" },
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
    a: "The dashboard offers up to three ways: scan a QR code with the TeraBox app on your phone, sign in with the account's email and password, or paste the ndus session cookie from a browser where you are logged in. Each one gives TeraFuse a session for that account, the same thing TeraBox's own site keeps in your browser.",
  },
  {
    q: "Where are my sessions kept?",
    a: HOSTED
      ? "In your own browser, in a cookie encrypted with a key that only this site's server has. The server keeps no copy: it reads the cookie with each request, talks to TeraBox for you, and stores nothing. Disconnecting an account, or clearing this site's cookies, removes it."
      : "In one file on your disk, data/accounts.json, which git ignores. The sessions are sent only to TeraBox. Treat that file like a password: do not share, sync or commit it.",
  },
  HOSTED
    ? {
        q: "Can whoever runs this site see my files?",
        a: "Everything you do here passes through this site's server on its way to and from TeraBox, including the files you upload and download. TeraFuse stores none of it, but you are trusting the people who run this site, as with any web app that signs in for you. If you would rather not, TeraFuse is open source: run your own copy.",
      }
    : {
        q: "Can I run it on a server?",
        a: "Yes, in hosted mode. Each visitor's accounts then stay in their own browser, encrypted, and nothing is stored on the server. In the default mode there is no login screen, so it only answers on localhost. The README has both setups.",
      },
  {
    q: "Can it upload files?",
    a: "Yes. Choose files or a whole folder, or drop them on the page. They go into the folder you have open, in the account you pick.",
  },
  {
    q: "Can I share a file with someone?",
    a: DIRECT_LINKS
      ? "Yes, two ways. A TeraBox link opens on TeraBox's site, with an optional password and an end date, and can be cancelled. A direct link opens on this site and downloads without a TeraBox account; it works until its time is up."
      : "Yes. TeraFuse makes a TeraBox share link, with an optional password and an end date, and lists your links so you can cancel one.",
  },
];

/**
 * Structured data for search engines: what the software is, and the questions
 * with their answers. Everything in it is also visible on the page.
 */
const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      inLanguage: "en",
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#software`,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      url: SITE_URL,
      applicationCategory: "UtilitiesApplication",
      ...(HOSTED ? { operatingSystem: "Any, in a web browser" } : { operatingSystem: "Windows, macOS, Linux", softwareRequirements: "Node.js 20.9 or newer" }),
      license: `${REPO}/blob/main/LICENSE`,
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faq`,
      mainEntity: QUESTIONS.map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
  ],
};

export default function Home() {
  return (
    <TooltipProvider delayDuration={400}>
      <MotionRoot>
      <div className="min-h-dvh w-full bg-background text-foreground">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c") }} />
        <Navbar />

        <main>
          <Section className="overflow-hidden pt-10 pb-12 sm:pt-14 sm:pb-16 lg:pt-18 lg:pb-20">
            <div className="mx-auto flex max-w-container flex-col gap-8 lg:gap-12">
              <div className="grid items-center gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-12">
                <div className="flex flex-col items-start gap-5">
                  <h1 className="max-w-xl text-[clamp(2.55rem,5.4vw,4.7rem)] leading-[1.04] font-semibold tracking-[-0.06em] text-balance">
                    One drive for all your TeraBox accounts.
                  </h1>
                  <p className="max-w-md text-base text-pretty text-muted-foreground sm:text-lg">
                    {HOSTED
                      ? "Browse every account together, and upload, share and download from one place. Free, open source, and nothing to install."
                      : "Browse every account together and download large files over parallel connections. Free, open source, and runs on your computer."}
                  </p>
                  <div className="flex flex-wrap gap-3">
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
                </div>
                <TowerFigure className="relative z-10 mx-auto w-full max-w-md lg:max-w-xl" />
              </div>
              <DashboardPreview />
            </div>
          </Section>

          {/* Everything it does, at a glance. */}
          <Section id="features" className="scroll-mt-16">
            <div className="mx-auto max-w-6xl">
              <Reveal>
                <h2 className="mb-8 max-w-2xl text-3xl leading-tight font-semibold tracking-tight text-balance sm:mb-12 sm:text-5xl">
                  Stop logging in and out to find a file
                </h2>
              </Reveal>
              <FeatureBento hosted={HOSTED} />
            </div>
          </Section>

          {/* The measured numbers. */}
          <Section>
            <div className="mx-auto grid max-w-container grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-8">
              <Reveal className="lg:col-span-7">
                <ManifoldFigure className="mx-auto w-full max-w-xl lg:max-w-none" />
              </Reveal>
              <div className="lg:col-span-5">
                <Reveal as="dl" group className="grid grid-cols-2 gap-x-8 gap-y-10">
                  {STATS.map((stat) => (
                    <RevealItem key={stat.label} className="flex flex-col items-start gap-2 text-left">
                      <dt className="text-sm font-semibold text-muted-foreground">{stat.label}</dt>
                      <dd className="flex items-baseline gap-2">
                        <CountUp
                          value={stat.value}
                          className="bg-linear-to-r from-foreground to-foreground bg-clip-text text-4xl font-medium text-transparent tabular-nums sm:text-5xl dark:to-primary"
                        />
                        <span className="text-xl font-semibold text-primary">{stat.suffix}</span>
                      </dd>
                      <dd className="text-sm font-semibold text-pretty text-muted-foreground">{stat.text}</dd>
                    </RevealItem>
                  ))}
                </Reveal>
                <p className="mt-10 text-sm text-pretty text-muted-foreground">
                  Measured in December 2026 on two free accounts and a line that carries about 10 MB/s, with TeraFuse running on the
                  computer that downloaded. TeraBox can change its limits without notice.
                  {HOSTED && " On this site a download also passes through the site's server, so its line counts too."}
                </p>
              </div>
            </div>
          </Section>

          {/* How the speed is made, acted out. */}
          <Section id="downloads" className="relative scroll-mt-16 overflow-hidden">
            <div className="relative z-10 mx-auto grid max-w-container grid-cols-1 items-center gap-12 lg:grid-cols-12">
              <Reveal className="flex flex-col gap-6 lg:col-span-5">
                <h2 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl sm:leading-tight">
                  {HOSTED ? "Many connections at a time" : "Sixteen connections at a time"}
                </h2>
                <p className="text-base font-medium text-pretty text-muted-foreground sm:text-lg">
                  TeraBox sets a file&apos;s speed limit by the app that asks for it. TeraFuse asks the way the phone app does, then
                  spreads the file over many connections across TeraBox&apos;s file servers.
                </p>
                <ul className="grid gap-3 text-sm">
                  {DOWNLOAD_POINTS.map(({ icon: Icon, text }) => (
                    <li key={text} className="flex items-center gap-3">
                      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      {text}
                    </li>
                  ))}
                </ul>
              </Reveal>
              <Reveal className="lg:col-span-7">
                <PiecesFigure className="mx-auto w-full max-w-md lg:max-w-lg" />
              </Reveal>
            </div>
            <Glow placement="bottom" className="opacity-60" />
          </Section>

          {/* Setup, in the shape of pricing columns. */}
          <Section id="setup" className="scroll-mt-16">
            <div className="mx-auto flex max-w-6xl flex-col items-center gap-12">
              <Reveal className="flex flex-col items-center gap-4 px-4 text-center sm:gap-8">
                <h2 className="text-3xl leading-tight font-semibold tracking-tight sm:text-5xl sm:leading-tight">
                  {HOSTED ? "Connected in a minute" : "Running in a minute"}
                </h2>
                <p className="max-w-150 text-base font-medium text-muted-foreground sm:text-xl">
                  {HOSTED
                    ? "No sign-up, nothing to install, nothing to pay."
                    : "Three commands, then connect an account. No sign-up, no server, nothing to pay."}
                </p>
              </Reveal>
              <Reveal as="ol" group className="grid w-full grid-cols-1 gap-8 lg:grid-cols-3">
                {STEPS.map(({ step, text, command }, index) => (
                  <RevealItem
                    as="li"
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
                    {command && <CopyCommand command={command} />}
                  </RevealItem>
                ))}
              </Reveal>
            </div>
          </Section>

          {/* Questions a careful self-hoster asks first. */}
          <Section id="faq" className="scroll-mt-16">
            <div className="mx-auto flex max-w-container flex-col items-center gap-8">
              <Reveal>
                <h2 className="text-center text-3xl font-semibold tracking-tight sm:text-5xl">Questions and answers</h2>
              </Reveal>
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
            <Reveal group className="relative z-10 mx-auto flex max-w-container flex-col items-center gap-6 text-center sm:gap-8">
              <RevealItem>
                <h2 className="max-w-160 text-3xl leading-tight font-semibold tracking-tight sm:text-5xl sm:leading-tight">Open your drive</h2>
              </RevealItem>
              <RevealItem>
                <p className="text-muted-foreground">{HOSTED ? "Your accounts are one click away." : "Already running? Your accounts are one click away."}</p>
              </RevealItem>
              <RevealItem className="flex flex-wrap justify-center gap-4">
                <Button asChild size="lg">
                  <Link href="/dashboard">
                    Open dashboard
                    <ArrowRight />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="glow">
                  <a href="#setup">{HOSTED ? "How to connect" : "How to install"}</a>
                </Button>
              </RevealItem>
            </Reveal>
            <div className="absolute inset-0 translate-y-4 opacity-80 transition-[translate,opacity] duration-500 ease-(--ease-out) group-hover:-translate-y-8 group-hover:opacity-100">
              <Glow placement="bottom" />
            </div>
          </Section>
        </main>

        <Footer />
      </div>
      </MotionRoot>
    </TooltipProvider>
  );
}
