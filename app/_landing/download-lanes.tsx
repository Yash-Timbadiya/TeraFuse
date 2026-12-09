"use client";

import { useEffect, useRef, useState } from "react";
import { CircleCheck, Film, Pause, Play, RotateCcw } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatBytes, formatDuration, formatSpeed } from "../client/format";

const SIZE = 647 * 1024 ** 2;
const SECONDS = 71;
const PLAYBACK = 5;
const LANES = 16;
/** What the same file got in a browser tab before (README): 55 KB/s. */
const BROWSER = 55 * 1024;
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

  const [playing, setPlaying] = useState(false);
  const done = t >= SECONDS;

  /*
   * Starts on its own the first time the card is seen: the run is put back to
   * the beginning as the card's first edge comes on screen, and the clock starts
   * once half of it shows. After that only the button starts or stops it.
   */
  const reduce = useReducedMotion();
  const auto = useRef(true);
  useEffect(() => {
    const node = figure.current;
    if (!node || reduce) return;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!auto.current) return watch.disconnect();
        if (entry.intersectionRatio >= 0.5) {
          auto.current = false;
          setPlaying(true);
          watch.disconnect();
        } else if (entry.isIntersecting) {
          setT(0);
        }
      },
      { threshold: [0, 0.5] },
    );
    watch.observe(node);
    return () => watch.disconnect();
  }, [reduce]);

  useEffect(() => {
    if (!playing || done) return;
    let frame = 0;
    let last = 0;
    let inView = false;
    function tick(now: number) {
      const step = now - last;
      if (step >= 40) {
        last = now;
        setT((elapsed) => Math.min(SECONDS, elapsed + (step / 1000) * PLAYBACK));
      }
      frame = requestAnimationFrame(tick);
    }
    function updateClock() {
      cancelAnimationFrame(frame);
      if (inView && !document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    const watch = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      updateClock();
    });
    if (figure.current) watch.observe(figure.current);
    document.addEventListener("visibilitychange", updateClock);
    return () => {
      document.removeEventListener("visibilitychange", updateClock);
      watch.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [playing, done]);

  function togglePlayback() {
    auto.current = false;
    if (done) setT(0);
    setPlaying(done || !playing);
  }

  const lanes = lanesAt(t);
  const received = Math.min(t / SECONDS, 1) * SIZE;
  const speed = SIZE / SECONDS;
  const left = done ? 0 : (SIZE - received) / speed;
  const browser = Math.min(t, SECONDS) * BROWSER;

  return (
    <figure
      ref={figure}
      className="relative rounded-2xl border bg-card p-5 shadow-md sm:p-7"
      aria-label="A 647 MB download split into 16 pieces, one connection each, replayed five times faster"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted" data-kind="video">
          <Film className="size-5 text-(--k)" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">showreel-2026-master.mkv</p>
          <p className="text-sm text-muted-foreground tabular-nums">
            {formatBytes(SIZE)} · {LANES} connections
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={togglePlayback}
          aria-label={done ? "Replay the demo" : playing ? "Pause the demo" : "Play the demo"}
          className="shrink-0"
        >
          {done ? <RotateCcw /> : playing ? <Pause /> : <Play />}
          {done ? "Replay" : playing ? "Pause" : "Play"}
        </Button>
      </div>

      <div className="mt-6 flex items-end justify-between gap-3">
        <span className="flex items-center gap-2 pb-1 text-sm font-medium">
          {done && <CircleCheck className="size-4 text-success motion-safe:animate-appear" aria-hidden="true" />}
          {done ? `Done in ${SECONDS} s` : "One piece per connection"}
        </span>
        <span className="text-4xl leading-none font-semibold tracking-tight tabular-nums sm:text-5xl">
          {Math.floor((t / SECONDS) * 100)}
          <span className="ml-0.5 text-xl text-muted-foreground sm:text-2xl">%</span>
        </span>
      </div>

      {/* The file itself, cut into its sixteen pieces. Each fills from its own start, at its own pace. */}
      <ol className="mt-3 grid grid-cols-8 gap-1 sm:grid-cols-16" aria-hidden="true">
        {lanes.map((lane, index) => (
          <li key={index} className="h-9 overflow-hidden rounded-sm bg-muted sm:h-12">
            {/* Revealed with a clip, not scaled, so the stripes keep their angle and spacing as the piece fills. */}
            <span
              className={cn("block h-full bg-success transition-opacity duration-300", lane < 1 ? "hatch" : "opacity-85")}
              style={{ clipPath: `inset(0 ${((1 - lane) * 100).toFixed(2)}% 0 0)` }}
            />
          </li>
        ))}
      </ol>

      {/* The same moment in a browser tab, at the 55 KB/s measured before. */}
      <div className="mt-4 flex items-center gap-3 text-xs text-muted-foreground" aria-hidden="true">
        <span className="shrink-0">In a browser, by now</span>
        <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
          <span className="block h-full min-w-0.5 rounded-full bg-muted-foreground" style={{ width: `${(browser / SIZE) * 100}%` }} />
        </span>
        <span className="w-14 shrink-0 text-right font-medium text-foreground tabular-nums">{formatBytes(browser)}</span>
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-3 border-t pt-4">
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Speed</dt>
          <dd className="truncate text-base font-semibold tracking-tight tabular-nums sm:text-xl">{done ? "Finished" : formatSpeed(speed)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Received</dt>
          <dd className="truncate text-base font-semibold tracking-tight tabular-nums sm:text-xl">{formatBytes(received)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Time left</dt>
          <dd className="truncate text-base font-semibold tracking-tight tabular-nums sm:text-xl">{done ? "0 s" : formatDuration(left)}</dd>
        </div>
      </dl>
      <figcaption className="mt-3 text-xs text-muted-foreground">
        The author&apos;s test on a 10 MB/s line, replayed five times faster. A browser tab got 55 KB/s on the same file.
      </figcaption>
    </figure>
  );
}
