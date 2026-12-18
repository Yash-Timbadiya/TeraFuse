import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { LEGAL_UPDATED } from "./site";

const day = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" });

/** The title block of a legal page, with the day it last changed. */
export function LegalHeader({ title, lead }: { title: string; lead: string }) {
  return (
    <header className="mb-10 flex flex-col gap-4 sm:mb-14">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-link">TeraFuse</Link>
        <ChevronRight className="size-3.5" />
        <span aria-current="page">{title}</span>
      </nav>
      <p className="order-last text-sm font-medium text-muted-foreground">
        Last updated <time dateTime={LEGAL_UPDATED}>{day.format(new Date(LEGAL_UPDATED))}</time>
      </p>
      <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl sm:leading-tight">{title}</h1>
      <p className="text-base font-medium text-pretty text-muted-foreground sm:text-lg">{lead}</p>
    </header>
  );
}

/** One section of a legal page: a heading and its paragraphs or list. */
export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10 flex flex-col gap-3 leading-relaxed text-pretty text-foreground/80 [&_a]:text-link [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:decoration-2 [&_code]:break-all [&_code]:rounded-sm [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-sm [&_code]:text-foreground [&_li]:pl-1 [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-5">
      <h2 className="text-xl font-semibold tracking-tight text-foreground">{title}</h2>
      {children}
    </section>
  );
}
