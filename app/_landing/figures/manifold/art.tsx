import { Dots, Line, Solid } from "@/components/iso/react/draw";
import { BASE_ART, HEADER_ART, POSTS, STREAMS, TANK_ART } from "./geometry";
import { ManifoldLive } from "./live";
import { EX, FULL, HEIGHT, PITCH, RISE, WIDTH } from "./view";

/*
 * The static art, built on the server and handed to the live component as
 * element props. Every root carries a key: on a large page React streams some
 * of these as lazy chunks, and a keyless one logs a warning when it lands.
 */

const BASE = (
  <g key="base">
    <path className="iso-halo" d={BASE_ART.halo} />
    {BASE_ART.feet.map((parts, index) => (
      <g key={index}>
        {parts.map((paths, part) => (
          <Solid key={part} paths={paths} tone={part ? "mid" : "lo"} />
        ))}
      </g>
    ))}
    <Solid paths={BASE_ART.slab} tone="mid" />
    <Line d={BASE_ART.groove} tone="lo" />
    <Line d={BASE_ART.screwRings} tone="lo" />
    <Dots points={BASE_ART.screws} size={0.5} tone="mid" />
  </g>
);

function Post({ post }: { post: (typeof POSTS)["back"] }) {
  return (
    <>
      <Solid paths={post.foot} tone="lo" />
      <Dots points={post.footScrews} size={0.45} tone="mid" />
      <Solid paths={post.post} tone="mid" crease="none" inner={<Line d={post.seams} tone="faint" />} />
    </>
  );
}

const BACK_POST = (
  <g key="back-post">
    <Post post={POSTS.back} />
  </g>
);

/* What is behind the liquid: the plinth, the tank's floor and both rims. */
const TANK_BACK = (
  <g key="tank-back">
    <Solid paths={TANK_ART.plinth} tone="mid" />
    <Line d={TANK_ART.floor} tone="faint" />
    <Line d={TANK_ART.rims} tone="lo" />
  </g>
);

const LIQUID = <Solid key="liquid" paths={TANK_ART.liquid} tone="hi" crease="lo" lit className="mf-liquid" />;

/* What is in front of it: the glass's near faces and its scale. */
const TANK_FRONT = (
  <g key="tank-front">
    <g className="mf-glass">
      {TANK_ART.glass.shades.map((d, shade) => (d ? <path key={shade} className="iso-shade" data-shade={shade} d={d} /> : null))}
      <Line d={TANK_ART.waterline} tone="lo" />
      <Line d={TANK_ART.spine} tone="faint" />
      <Line d={TANK_ART.marks} tone="lo" />
      <Line d={TANK_ART.marksMajor} tone="mid" />
      <Line d={TANK_ART.rimFront} tone="lo" />
      <Line d={TANK_ART.glass.crease} tone="mid" />
      <Line d={TANK_ART.glass.outline} tone="hi" />
    </g>
  </g>
);

const FRONT_POST = (
  <g key="front-post">
    <Post post={POSTS.front} />
  </g>
);

const NOZZLES = (
  <g key="nozzles">
    {HEADER_ART.nozzles.map((paths, index) => (
      <Solid key={index} paths={paths} tone="mid" crease="none" />
    ))}
  </g>
);

const HEADER = (
  <g key="header">
    <Solid paths={HEADER_ART.body} tone="mid" inner={<Line d={HEADER_ART.seam} tone="faint" />} />
    <Line d={HEADER_ART.plug} tone="lo" />
    {[POSTS.back, POSTS.front].map((post, index) => (
      <g key={index}>
        <Solid paths={post.cap} tone="lo" crease="none" />
        <Dots points={post.capScrews} size={0.5} tone="mid" />
      </g>
    ))}
  </g>
);

const TAPS = HEADER_ART.taps.map((tap, index) => (
  <g key={`tap-${index}`}>
    <Solid paths={tap.body} tone="mid" />
    <Line d={tap.shut} tone="lo" className="mf-shut" />
    <Line d={tap.open} tone="lit" className="mf-open" />
  </g>
));

const LABEL =
  "A filling bench. A header on two posts carries sixteen taps, one for each connection, over a glass tank that stands for one 647 megabyte file. Each open tap pours about one megabyte a second, and together they fill the tank until the line that feeds them is the limit.";

export function ManifoldArt() {
  return (
    <ManifoldLive
      label={LABEL}
      width={WIDTH}
      height={HEIGHT}
      base={BASE}
      backPost={BACK_POST}
      tankBack={TANK_BACK}
      liquid={LIQUID}
      clip={TANK_ART.clip}
      tankFront={TANK_FRONT}
      frontPost={FRONT_POST}
      nozzles={NOZZLES}
      header={HEADER}
      taps={TAPS}
      streams={{ tops: STREAMS.tops, floors: STREAMS.floors, origin: STREAMS.origin, pitch: EX[0] * PITCH, full: FULL * RISE }}
    />
  );
}
