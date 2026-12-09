"use client";

import { useEffect, useRef, useState } from "react";
import { CircleCheck, Film } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatBytes, formatDuration, formatSpeed } from "../client/format";

const SIZE = 647 * 1024 ** 2;
const SECONDS = 71;
const PLAYBACK = 5;
const LANES = 16;
const HOLD_MS = 1800;
/** Where the run stands before the clock starts: on the server, at first paint, and for reduced motion. */
const START = SECONDS * 0.55;

/**
 * How far each connection runs ahead of or behind the average, as two waves.
 * Each column sums to zero, so the parts add up to the measured total at every
 * moment, and the waves are small enough that no part ever goes backwards.
 */
const LEAD = [0.1, -0.08, 0.04, -0.11, 0.07, -0.03, 0.12, -0.06, -0.09, 0.05, -0.02, 0.11, -0.1, 0.03, 0.08, -0.11];
const SWAY = [-0.04, 0.05, 0.06, -0.03, -0.05, 0.04, -0.02, 0.06, 0.03, -0.06, 0.05, -0.04, 0.02, -0.05, -0.03, 0.01];

/** Progress of each part at `t` seconds into the real download. */
function lanesAt(t: number): number[] {
  const u = Math.min(t / SECONDS, 1);
  return LEAD.map((lead, i) => Math.min(1, Math.max(0, u + lead * Math.sin(Math.PI * u) + SWAY[i] * Math.sin(2 * Math.PI * u))));
}

/**
 * Replays the author's measured download (README: a 647 MB file at about
 * 9 MB/s over 16 connections, in 71 seconds) five times faster. The parts run
 * at uneven rates, as real connections do, but together they carry exactly the
 * measured average. Only the clock is sped up, and the card says so.
 */
export function DownloadLanes() {
  const [t, setT] = useState(START);
  const figure = useRef<HTMLElement>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let last = 0;
    let elapsed = START; // Carry on from what the first paint showed, never snap back.
    let held = 0;
    function tick(now: number) {
      const step = last ? now - last : 0;
      last = now;
      if (elapsed >= SECONDS) {
        held += step;
        if (held > HOLD_MS) {
          held = 0;
          elapsed = 0;
        }
      } else {
        elapsed = Math.min(SECONDS, elapsed + (step / 1000) * PLAYBACK);
      }
      setT(elapsed);
      frame = requestAnimationFrame(tick);
    }
    // Runs only while the card is on screen.
    const watch = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry?.isIntersecting) {
        last = 0;
        frame = requestAnimationFrame(tick);
      }
    });
    if (figure.current) watch.observe(figure.current);
    return () => {
      watch.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  const lanes = lanesAt(t);
  const done = t >= SECONDS;
  const received = Math.min(t / SECONDS, 1) * SIZE;
  const speed = SIZE / SECONDS;
  const left = done ? 0 : (SIZE - received) / speed;

  return (
    <figure
      ref={figure}
      className="relative rounded-xl border bg-card p-5 shadow-xs sm:p-6"
      aria-label="A download split over 16 connections, replayed five times faster"
    >
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground" data-kind="video">
          <Film className="size-5 text-(--k)" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-3.25rem)]">
          <p className="truncate font-semibold">showreel-2026-master.mkv</p>
          <p className="text-sm text-muted-foreground tabular-nums">
            {formatBytes(SIZE)} · {LANES} connections
          </p>
        </div>
        <Badge variant="outline" className="shrink-0 gap-1 text-muted-foreground max-sm:ml-13">
          {done && <CircleCheck className="size-3 text-success" aria-hidden="true" />}
          {done ? `Demo · done in ${SECONDS} s` : `Demo, ${PLAYBACK}× speed`}
        </Badge>
      </div>

      <ol className="mt-5 grid grid-cols-2 gap-x-5 gap-y-2.5" aria-hidden="true">
        {lanes.map((lane, index) => (
          <li key={index} className="flex items-center gap-2.5">
            <span className="w-5 shrink-0 text-right text-[11px] text-muted-foreground tabular-nums">{index + 1}</span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
              {/* Revealed with a clip, not scaled, so the stripes keep their angle and spacing as the part fills. */}
              <span
                className={`block h-full rounded-full bg-success ${lane < 1 ? "hatch" : ""}`}
                style={{ clipPath: `inset(0 ${((1 - lane) * 100).toFixed(2)}% 0 0 round 9999px)` }}
              />
            </span>
          </li>
        ))}
      </ol>

      <dl className="mt-6 grid grid-cols-3 gap-3 border-t pt-4">
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Speed</dt>
          <dd className="truncate text-xl font-semibold tracking-tight tabular-nums">{done ? "Finished" : formatSpeed(speed)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Received</dt>
          <dd className="truncate text-xl font-semibold tracking-tight tabular-nums">{formatBytes(received)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Time left</dt>
          <dd className="truncate text-xl font-semibold tracking-tight tabular-nums">{done ? "0 s" : formatDuration(left)}</dd>
        </div>
      </dl>
      <figcaption className="mt-3 text-xs text-muted-foreground">
        The author&apos;s test on a 10 MB/s line, replayed five times faster. Before TeraFuse, the same file crawled at 55 KB/s
        for over three hours.
      </figcaption>
    </figure>
  );
}
