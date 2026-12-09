import { Line, Solid } from "@/components/iso/react/draw";
import { PIECE_ART, TRAY_ART } from "./geometry";
import { PiecesLive } from "./live";
import { FULL, HEIGHT, RISE, WIDTH } from "./view";

/*
 * The static art, built on the server and handed to the live component as
 * element props. Every root carries a key: on a large page React streams some
 * of these as lazy chunks, and a keyless one logs a warning when it lands.
 */

const TRAY = (
  <g key="tray">
    <path className="iso-halo" d={TRAY_ART.halo} />
    {TRAY_ART.feet.map((paths, index) => (
      <Solid key={index} paths={paths} tone="lo" />
    ))}
    <Solid paths={TRAY_ART.slab} tone="mid" />
    <Line d={TRAY_ART.groove} tone="faint" />
    <Line d={TRAY_ART.slots} tone="lo" />
  </g>
);

const PIECES = PIECE_ART.map((piece) => <Solid key={`piece-${piece.lane}`} paths={piece.body} tone="hi" crease="lo" lit className="pc-piece" />);

const LABEL =
  "A tray of sixteen blocks in four rows of four. Each block is one piece of a 647 megabyte file, carried by its own connection. They rise at uneven rates and together make the whole file in 71 seconds.";

export function PiecesArt() {
  return (
    <PiecesLive
      label={LABEL}
      width={WIDTH}
      height={HEIGHT}
      full={FULL * RISE}
      tray={TRAY}
      pieces={PIECES}
      clips={PIECE_ART.map((piece) => piece.clip)}
      lanes={PIECE_ART.map((piece) => piece.lane)}
    />
  );
}
