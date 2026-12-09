import "@/components/iso/iso.css";
import "./tower.css";
import { cn } from "@/lib/utils";
import { TowerArt } from "./art";

/**
 * The hero's figure: several accounts as one drive. Each unit of the tower is
 * an account; it lifts apart and stacks back, and the ring on top fills as
 * they seat. It stands straight on the page, with one line of text under it.
 */
export function TowerFigure({ className }: { className?: string }) {
  return (
    <div className={cn("iso", className)}>
      <TowerArt />
    </div>
  );
}
