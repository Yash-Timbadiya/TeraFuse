import "@/components/iso/iso.css";
import "./manifold.css";
import { cn } from "@/lib/utils";
import { ManifoldArt } from "./art";

/**
 * Why the download is fast, as a bench: sixteen taps over one tank. Each tap is
 * a connection and pours about 1 MB/s; the tank is one 647 MB file. The clock
 * runs 12 times faster than the measured download (README, December 2026).
 */
export function ManifoldFigure({ className }: { className?: string }) {
  return (
    <div className={cn("iso", className)}>
      <ManifoldArt />
    </div>
  );
}
