import { Dots, Line, Solid } from "@/components/iso/react/draw";
import { tint } from "../../../client/format";
import { BASE_ART, GAUGE_ART, UNIT_ART } from "./geometry";
import { TowerLive } from "./live";
import { HEIGHT, RISE, WIDTH } from "./view";

/*
 * The static art, built on the server and handed to the live component as
 * element props. Every root carries a key: on a large page React streams some
 * of these as lazy chunks, and a keyless one logs a warning when it lands.
 */

const BASE = (
  <g key="base">
    <path className="iso-halo" d={BASE_ART.halo} />
    {BASE_ART.feet.map((paths, index) => (
      <Solid key={index} paths={paths} tone="lo" />
    ))}
    <Solid paths={BASE_ART.slab} tone="mid" />
    <Line d={BASE_ART.groove} tone="lo" />
    <Line d={BASE_ART.portRim} tone="mid" />
    <Dots points={BASE_ART.port} size={0.9} tone="hi" />
  </g>
);

const UNITS = UNIT_ART.map((unit, index) => (
  <g key={`unit-${index}`} style={tint(index)}>
    <Solid paths={unit.neck} tone="lo" crease="none" />
    <Solid paths={unit.body} tone="hi" crease="lo" inner={<Line d={unit.seam} tone="faint" />} />
    <Line d={unit.lid} tone="faint" />
    <Line d={unit.seat} tone="lo" />
    <Dots points={unit.pins} size={0.6} tone="mid" />
    <Line d={unit.vents} tone="lo" />
    <Dots points={unit.pips} size={0.6} tone="hi" />
    <Line d={unit.lampSeat} tone="lo" />
    <circle className="tower-lamp" cx={unit.lamp[0].toFixed(1)} cy={unit.lamp[1].toFixed(1)} r={1.7} />
    <Line d={unit.holder} tone="lo" />
    <Line d={unit.rules} tone="lo" free />
    <Line d={unit.pull} tone="lo" />
  </g>
));

const GAUGE = (
  <g key="gauge">
    <Line d={GAUGE_ART.track} tone="lo" />
    <Line d={GAUGE_ART.hub} tone="lo" />
    <Dots points={GAUGE_ART.dot} size={0.7} tone="mid" />
  </g>
);

const LABEL =
  "A small drive tower on a base. Four drive units, one for each TeraBox account, lift apart and stack back into a single tower. A lamp on each unit lights when it is seated, and a ring on top fills one part for each, until the four are one drive.";

export function TowerArt() {
  return <TowerLive label={LABEL} width={WIDTH} height={HEIGHT} rise={RISE} base={BASE} units={UNITS} gauge={GAUGE} parts={GAUGE_ART.parts} />;
}
