"use client";

import * as React from "react";
import { IsoFigure } from "@/components/iso/react/draw";
import { follow, useInView, useLoop } from "@/components/iso/react/live";
import { DONE_TEXT, PLAYBACK, SECONDS, START, pausedText, piecesAt, runningText } from "./model";

/** How long the whole file stands before the tray clears, and how fast it clears. */
const FULL_FOR = 1.8;
const CLEAR = 0.14;

interface Props {
  label: string;
  width: number;
  height: number;
  /** Screen height of a whole piece. */
  full: number;
  tray: React.ReactNode;
  /** The pieces in the order they are painted, back to front, with the silhouette and the number of each. */
  pieces: React.ReactNode[];
  clips: string[];
  lanes: number[];
}

const sunk = (full: number, level: number) => `translate(0 ${Math.round((1 - level) * full * 100) / 100})`;

export function PiecesLive({ label, width, height, full, tray, pieces, clips, lanes }: Props) {
  const clipId = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  const readout = React.useRef<HTMLParagraphElement>(null);
  const pieceNodes = React.useRef<(SVGGElement | null)[]>([]);
  const state = React.useRef({
    /** Seconds into the real download. */
    clock: START,
    phase: "run" as "run" | "full" | "clear",
    timer: 0,
    /** How much of the finished file is still on the tray while it clears, 1 to 0. */
    kept: 1,
    started: false,
    /** Stopped by the pointer resting on it, or by a tap or a key. */
    held: false,
    paused: false,
    text: "",
  });
  const visible = useInView(root);

  const kick = useLoop((dt, calm) => {
    const s = state.current;
    const stopped = s.held || s.paused;
    if (!calm && !stopped) {
      /* The first time it is seen, the download starts from nothing. */
      if (!s.started) {
        s.started = true;
        s.clock = 0;
      }
      if (s.phase === "run") {
        s.clock += dt * PLAYBACK;
        if (s.clock >= SECONDS) {
          s.clock = SECONDS;
          s.phase = "full";
          s.timer = FULL_FOR;
        }
      } else if (s.phase === "full") {
        s.timer -= dt;
        if (s.timer <= 0) s.phase = "clear";
      } else {
        s.kept = follow(s.kept, 0, dt, CLEAR);
        if (s.kept === 0) {
          s.kept = 1;
          s.clock = 0;
          s.phase = "run";
        }
      }
    }

    const levels = piecesAt(s.clock);
    pieceNodes.current.forEach((node, index) => node?.setAttribute("transform", sunk(full, levels[lanes[index]] * s.kept)));

    /* A figure that stands still, by choice or for reduced motion, says where it stopped. */
    const text = s.phase !== "run" ? DONE_TEXT : stopped || calm ? pausedText(s.clock) : runningText(s.clock);
    if (text !== s.text) {
      s.text = text;
      if (readout.current) readout.current.textContent = text;
    }
    return !calm && !stopped;
  }, visible);

  const sync = () => {
    const s = state.current;
    root.current?.toggleAttribute("data-paused", s.held || s.paused);
    root.current?.setAttribute("aria-pressed", `${s.paused}`);
    kick();
  };

  const toggle = () => {
    state.current.paused = !state.current.paused;
    sync();
  };

  return (
    <>
      <div
        ref={root}
        className="iso-live pc"
        role="button"
        tabIndex={0}
        aria-pressed={false}
        aria-label="A download in sixteen pieces, one for each connection. Press to pause or resume."
        onPointerEnter={(event) => {
          if (event.pointerType !== "mouse") return;
          state.current.held = true;
          sync();
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== "mouse") return;
          state.current.held = false;
          sync();
        }}
        onPointerDown={(event) => {
          if (event.pointerType !== "mouse") toggle();
        }}
        onKeyDown={(event) => {
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          if (!event.repeat) toggle();
        }}
      >
        <IsoFigure width={width} height={height} label={label}>
          {clips.map((d, index) => (
            <clipPath key={index} id={`${clipId}-${index}`}>
              <path d={d} />
            </clipPath>
          ))}
          {tray}
          {pieces.map((piece, index) => (
            <g key={index} clipPath={`url(#${clipId}-${index})`}>
              <g
                ref={(node) => {
                  pieceNodes.current[index] = node;
                }}
                transform={sunk(full, piecesAt(START)[lanes[index]])}
              >
                {piece}
              </g>
            </g>
          ))}
        </IsoFigure>
      </div>
      <p ref={readout} className="iso-readout" aria-hidden="true">
        {runningText(START)}
      </p>
    </>
  );
}
