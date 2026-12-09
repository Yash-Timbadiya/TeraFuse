"use client";

import * as React from "react";
import { IsoFigure } from "@/components/iso/react/draw";
import { follow, useInView, useLoop } from "@/components/iso/react/live";
import { LIFT, SEATED, UNITS, allAt, readoutOf, tourAt } from "./model";

/** Seconds a unit takes to close most of the gap to where it is going. It eases in and never overshoots into its neighbour. */
const GLIDE = 0.18;
/** The tour starts this long after the figure is first seen, and this long after the last touch. */
const TOUR_FIRST = 1.2;
const TOUR_BACK = 3.6;

interface Props {
  label: string;
  width: number;
  height: number;
  /** Screen height of one world unit of lift. */
  rise: number;
  base: React.ReactNode;
  units: React.ReactNode[];
  gauge: React.ReactNode;
  /** The four parts of the gauge ring, as paths. */
  parts: string[];
}

const lifted = (rise: number, by: number) => `translate(0 ${Math.round(-by * rise * 100) / 100})`;

export function TowerLive({ label, width, height, rise, base, units, gauge, parts }: Props) {
  const root = React.useRef<HTMLDivElement>(null);
  const readout = React.useRef<HTMLParagraphElement>(null);
  const unitNodes = React.useRef<(SVGGElement | null)[]>([]);
  const partNodes = React.useRef<(SVGPathElement | null)[]>([]);
  const state = React.useRef({
    /** How far each unit is lifted, in world units, and whether it should be (1) or not (0). */
    at: allAt(0),
    goal: allAt(0),
    seated: UNITS,
    hovering: false,
    apart: false,
    wait: TOUR_FIRST,
    clock: 0,
  });
  const visible = useInView(root);

  const kick = useLoop((dt, calm) => {
    const s = state.current;
    if (!calm && !s.hovering) {
      if (s.wait > 0) s.wait -= dt;
      else {
        s.clock += dt;
        s.goal = tourAt(s.clock);
      }
    }

    let moving = false;
    let seated = 0;
    for (let index = 0; index < UNITS; index++) {
      /* A unit never sinks below the one under it. */
      const next = Math.max(follow(s.at[index], s.goal[index] * LIFT[index], dt, GLIDE, calm), index ? s.at[index - 1] : 0);
      if (next !== s.at[index]) {
        s.at[index] = next;
        unitNodes.current[index]?.setAttribute("transform", lifted(rise, next));
      }
      if (next !== s.goal[index] * LIFT[index]) moving = true;
      const home = next <= SEATED;
      if (home) seated++;
      const node = unitNodes.current[index];
      if (node && node.hasAttribute("data-on") !== home) node.toggleAttribute("data-on", home);
    }

    if (seated !== s.seated) {
      s.seated = seated;
      partNodes.current.forEach((node, index) => node?.toggleAttribute("data-on", index < seated));
      if (readout.current) readout.current.textContent = readoutOf(seated);
    }
    return moving || (!calm && !s.hovering);
  }, visible);

  /** The reader's choice: take the tower apart, or put it back. */
  const set = (apart: boolean) => {
    const s = state.current;
    s.apart = apart;
    s.goal = allAt(apart ? 1 : 0);
    s.wait = TOUR_BACK;
    s.clock = 0;
    root.current?.setAttribute("aria-pressed", `${apart}`);
    kick();
  };

  return (
    <>
      <div
        ref={root}
        className="iso-live tower"
        role="button"
        tabIndex={0}
        aria-pressed={false}
        aria-label="Drive tower of four accounts. Press to take it apart or put it back together."
        onPointerEnter={(event) => {
          if (event.pointerType !== "mouse") return;
          state.current.hovering = true;
          set(true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== "mouse") return;
          state.current.hovering = false;
          set(false);
        }}
        onPointerDown={(event) => {
          if (event.pointerType !== "mouse") set(!state.current.apart);
        }}
        onKeyDown={(event) => {
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          if (!event.repeat) set(!state.current.apart);
        }}
      >
        <IsoFigure width={width} height={height} label={label}>
          {base}
          {units.map((unit, index) => (
            <g
              key={index}
              ref={(node) => {
                unitNodes.current[index] = node;
              }}
              className="tower-unit"
              data-on=""
              transform={lifted(rise, 0)}
            >
              {unit}
              {index === units.length - 1 ? (
                <>
                  {gauge}
                  {parts.map((d, part) => (
                    <path
                      key={part}
                      ref={(node) => {
                        partNodes.current[part] = node;
                      }}
                      className="iso-line tower-part"
                      data-on=""
                      d={d}
                    />
                  ))}
                </>
              ) : null}
            </g>
          ))}
        </IsoFigure>
      </div>
      <p ref={readout} className="iso-readout" aria-hidden="true">
        {readoutOf(UNITS)}
      </p>
    </>
  );
}
