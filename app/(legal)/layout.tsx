import { TooltipProvider } from "@/components/ui/tooltip";
import { Footer } from "../_landing/footer";
import { Navbar } from "../_landing/navbar";

/** The frame for the terms and the privacy note: the site's navbar and footer around one readable column. */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider delayDuration={400}>
      <div className="min-h-dvh w-full bg-background text-foreground">
        <Navbar />
        <main className="line-b landing-gutter py-14 sm:py-20">
          <article className="mx-auto max-w-2xl">{children}</article>
        </main>
        <Footer />
      </div>
    </TooltipProvider>
  );
}
