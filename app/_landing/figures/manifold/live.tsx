"use client";

import * as React from "react";
import type { Flat } from "@/components/iso/iso-kit";
import { IsoFigure } from "@/components/iso/react/draw";
import { follow, useInView, useLoop } from "@/components/iso/react/live";
import { FILE_MB, PLAYBACK, REST_LEVEL, TAPS, connectionsOf, doneText, fillingText, shareOf, speedOf, spokenOf, tourAt } from "./model";

/** Seconds the count of open taps takes to close most of the gap to where the reader put it. */
const GLIDE = 0.2;
/** How long a full tank stands before it empties, and how fast it does. */
const FULL_FOR = 1.1;
const DRAIN = 0.16;
/** The tour starts this long after the figure is first seen, and this long after the last touch. */
const TOUR_FIRST = 1.2;
const TOUR_BACK = 3.6;

interface Streams {
  /** Nozzle tips and the points on the tank floor under them, on screen. */
  tops: Flat[];
  floors: Flat[];
  /** Where the middle of the header sits on screen, and the screen width of one tap's pitch. */
  origin: number;
  pitch: number;
  /** Screen height of a full tank of liquid. */
  full: number;
}

interface Props {
  label: string;
  width: number;
  height: number;
  base: React.ReactNode;
  backPost: React.ReactNode;
  tankBack: React.ReactNode;
  liquid: React.ReactNode;
  clip: string;
  tankFront: React.ReactNode;
  frontPost: React.ReactNode;
  nozzles: React.ReactNode;
  header: React.ReactNode;
  taps: React.ReactNode[];
  streams: Streams;
}

const tenth = (value: number) => Math.round(value * 10) / 10;
const sunk = (streams: Streams, level: number) => `translate(0 ${Math.round((1 - level) * streams.full * 100) / 100})`;
const streamAt = (streams: Streams, index: number, level: number) =>
  `M${tenth(streams.tops[index][0])} ${tenth(streams.tops[index][1])}L${tenth(streams.floors[index][0])} ${tenth(streams.floors[index][1] - level * streams.full)}`;

export function ManifoldLive({ label, width, height, base, backPost, tankBack, liquid, clip, tankFront, frontPost, nozzles, header, taps, streams }: Props) {
  const clipId = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  const readout = React.useRef<HTMLParagraphElement>(null);
  const liquidNode = React.useRef<SVGGElement>(null);
  const flowNode = React.useRef<SVGPathElement>(null);
  const streamGroup = React.useRef<SVGGElement>(null);
  const streamNodes = React.useRef<(SVGPathElement | null)[]>([]);
  const tapNodes = React.useRef<(SVGGElement | null)[]>([]);
  const state = React.useRef({
    /** Where the count of open taps is, and where it is going. */
    at: TAPS,
    goal: TAPS,
    level: REST_LEVEL,
    phase: "fill" as "fill" | "full" | "drain",
    timer: 0,
    open: TAPS,
    hovering: false,
    wait: TOUR_FIRST,
    clock: 0,
    text: "",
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
    s.at = follow(s.at, s.goal, dt, GLIDE, calm);
    const connections = connectionsOf(s.at);

    /* The file: it fills at the model's speed, stands full for a moment with the taps shut, then empties for the next one. */
    if (!calm) {
      if (s.phase === "fill") {
        s.level += (speedOf(connections) / FILE_MB) * dt * PLAYBACK;
        if (s.level >= 1) {
          s.level = 1;
          s.phase = "full";
          s.timer = FULL_FOR;
        }
      } else if (s.phase === "full") {
        s.timer -= dt;
        if (s.timer <= 0) s.phase = "drain";
      } else {
        s.level = follow(s.level, 0, dt, DRAIN);
        if (s.level < 0.004) {
          s.level = 0;
          s.phase = "fill";
        }
      }
    }
    const flowing = s.phase === "fill";
    const open = flowing ? connections : 0;

    liquidNode.current?.setAttribute("transform", sunk(streams, s.level));
    let flow = "";
    for (let index = 0; index < open; index++) {
      const d = streamAt(streams, index, s.level);
      streamNodes.current[index]?.setAttribute("d", d);
      flow += d;
    }
    flowNode.current?.setAttribute("d", flow);
    if (open !== s.open) {
      s.open = open;
      streamNodes.current.forEach((node, index) => node?.toggleAttribute("data-on", index < open));
      tapNodes.current.forEach((node, index) => node?.toggleAttribute("data-on", index < open));
    }
    streamGroup.current?.style.setProperty("--rate", shareOf(connections).toFixed(2));

    const text = flowing && !calm ? fillingText(connections, s.level) : doneText(connections);
    if (text !== s.text) {
      s.text = text;
      if (readout.current) readout.current.textContent = text;
    }
    return !calm || s.at !== s.goal;
  }, visible);

  /** The reader's choice: this many connections. */
  const choose = (connections: number) => {
    const s = state.current;
    s.goal = Math.min(TAPS, Math.max(1, Math.round(connections)));
    s.wait = TOUR_BACK;
    s.clock = 0;
    root.current?.setAttribute("aria-valuenow", `${s.goal}`);
    root.current?.setAttribute("aria-valuetext", spokenOf(s.goal));
    kick();
  };

  /** The tap under the pointer is the last one open. */
  const fromPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.querySelector("svg")?.getBoundingClientRect();
    if (!box?.width) return;
    const x = ((event.clientX - box.left) / box.width) * width;
    choose((x - streams.origin) / streams.pitch + (TAPS + 1) / 2);
  };

  return (
    <>
      <div
        ref={root}
        className="iso-live mf"
        role="slider"
        tabIndex={0}
        aria-label="Connections. Arrow keys open or shut a tap."
        aria-valuemin={1}
        aria-valuemax={TAPS}
        aria-valuenow={TAPS}
        aria-valuetext={spokenOf(TAPS)}
        onPointerMove={(event) => {
          if (event.pointerType !== "mouse") return;
          state.current.hovering = true;
          fromPointer(event);
        }}
        onPointerDown={fromPointer}
        onPointerLeave={() => {
          state.current.hovering = false;
          state.current.wait = TOUR_BACK;
          kick();
        }}
        onKeyDown={(event) => {
          const by = event.shiftKey ? 4 : 1;
          let next: number | null = null;
          if (event.key === "ArrowRight" || event.key === "ArrowUp") next = state.current.goal + by;
          else if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = state.current.goal - by;
          else if (event.key === "Home") next = 1;
          else if (event.key === "End") next = TAPS;
          if (next === null) return;
          event.preventDefault();
          choose(next);
        }}
      >
        <IsoFigure width={width} height={height} label={label}>
          <clipPath id={clipId}>
            <path d={clip} />
          </clipPath>
          {base}
          {backPost}
          {tankBack}
          <g clipPath={`url(#${clipId})`}>
            <g ref={liquidNode} transform={sunk(streams, REST_LEVEL)}>
              {liquid}
            </g>
          </g>
          <g ref={streamGroup} className="mf-streams" style={{ "--rate": shareOf(TAPS).toFixed(2) } as React.CSSProperties}>
            {streams.tops.map((_, index) => (
              <path
                key={index}
                ref={(node) => {
                  streamNodes.current[index] = node;
                }}
                className="iso-line mf-stream"
                data-on=""
                d={streamAt(streams, index, REST_LEVEL)}
              />
            ))}
            <path ref={flowNode} className="iso-line mf-flow" data-flow="" d={streams.tops.map((_, index) => streamAt(streams, index, REST_LEVEL)).join("")} />
          </g>
          {tankFront}
          {frontPost}
          {nozzles}
          {header}
          {taps.map((tap, index) => (
            <g
              key={index}
              ref={(node) => {
                tapNodes.current[index] = node;
              }}
              className="mf-tap"
              data-on=""
            >
              {tap}
            </g>
          ))}
        </IsoFigure>
      </div>
      <p ref={readout} className="iso-readout" aria-hidden="true">
        {doneText(TAPS)}
      </p>
    </>
  );
}
