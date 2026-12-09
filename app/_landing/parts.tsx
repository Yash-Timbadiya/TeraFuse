/*
 * Building blocks for the home page, adapted from the Launch UI template
 * (MIT, Mikolaj Dobrucki, https://github.com/launch-ui/launch-ui): sections
 * divided by hairlines, a soft glow, a framed mockup, and feature items.
 */
import Image, { type StaticImageData } from "next/image";
import { cn } from "@/lib/utils";

/** A page band: generous vertical padding and a hairline under it. */
export function Section({ className, ...props }: React.ComponentProps<"section">) {
  return <section className={cn("line-b px-4 py-12 sm:py-24 md:py-32", className)} {...props} />;
}

/** Dashed guides at the container's edges, fixed behind the page. */
export function LayoutLines() {
  return (
    <div className="pointer-events-none fixed inset-0" aria-hidden="true">
      <div className="mx-auto h-full max-w-container border-dashed line-y" />
    </div>
  );
}

/** Two soft radial lights in the action blue. Decoration only. */
export function Glow({ placement = "top", className }: { placement?: "top" | "bottom"; className?: string }) {
  return (
    <div className={cn("pointer-events-none absolute w-full", placement === "top" ? "top-0" : "bottom-0", className)} aria-hidden="true">
      <div className="absolute left-1/2 h-64 w-[60%] -translate-x-1/2 scale-[2.5] rounded-[50%] bg-radial from-glow-soft/50 from-10% to-glow-soft/0 to-60% opacity-50 sm:h-128 dark:opacity-100" />
      <div className="absolute left-1/2 h-32 w-[40%] -translate-x-1/2 scale-200 rounded-[50%] bg-radial from-glow/30 from-10% to-glow/0 to-60% opacity-50 sm:h-64 dark:opacity-100" />
    </div>
  );
}

/** A thin tinted frame around a product shot. */
export function MockupFrame({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("relative z-10 flex overflow-hidden rounded-2xl bg-border/50 p-2 dark:bg-white/[0.06]", className)} {...props} />;
}

export function Mockup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "relative z-10 flex items-start overflow-hidden rounded-xl border border-border/70 shadow-2xl dark:border-white/5 dark:border-t-white/15",
        className,
      )}
      {...props}
    />
  );
}

/** A screenshot in both themes: the light one, or the dark one when the page is dark. */
export function Shot({
  light,
  dark,
  alt,
  sizes = "(min-width: 1280px) 1240px, 100vw",
  preload = false,
  className,
}: {
  light: StaticImageData;
  dark: StaticImageData;
  alt: string;
  sizes?: string;
  preload?: boolean;
  className?: string;
}) {
  return (
    <>
      <Image src={light} alt={alt} sizes={sizes} preload={preload} className={cn("w-full dark:hidden", className)} />
      <Image src={dark} alt={alt} sizes={sizes} loading={preload ? "eager" : undefined} className={cn("hidden w-full dark:block", className)} />
    </>
  );
}

export function Item({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-4 p-4 text-foreground", className)} {...props} />;
}

export function ItemTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return <h3 className={cn("flex items-center gap-2 text-sm leading-none font-semibold tracking-tight sm:text-base", className)} {...props} />;
}

export function ItemDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p className={cn("max-w-60 text-sm text-balance text-muted-foreground", className)} {...props} />;
}
