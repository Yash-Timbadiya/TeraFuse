import "@/components/iso/iso.css";
import "./pieces.css";
import { cn } from "@/lib/utils";
import { PiecesArt } from "./art";

/**
 * How one file is fetched: sixteen pieces, one for each connection, rising in
 * a tray until they make the whole file. It replays the measured download
 * (README, December 2026: 647 MB in 71 s) six times faster.
 */
export function PiecesFigure({ className }: { className?: string }) {
  return (
    <div className={cn("iso", className)}>
      <PiecesArt />
    </div>
  );
}
