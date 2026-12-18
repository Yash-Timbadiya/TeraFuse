import { TooltipProvider } from "@/components/ui/tooltip";
import { Footer } from "../_landing/footer";
import { Navbar } from "../_landing/navbar";

/** The frame for the policy pages: the site's navbar and footer around one readable column. */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider delayDuration={400}>
      <div id="top" className="min-h-dvh w-full bg-background text-foreground">
        <Navbar />
        <main className="landing-gutter pt-10 pb-16 sm:pt-16 sm:pb-24">
          <article className="mx-auto max-w-2xl">{children}</article>
        </main>
        <Footer />
      </div>
    </TooltipProvider>
  );
}
