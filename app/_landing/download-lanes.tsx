"use client";

import { useEffect, useRef, useState } from "react";
import { CircleCheck, Film, Pause, Play, RotateCcw } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import { formatBytes, formatDuration, formatSpeed } from "../client/format";

const SIZE = 647 * 1024 ** 2;
const SECONDS = 71;
const PLAYBACK = 5;
const LANES = 16;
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

  return (
    <figure
      ref={figure}
      className="relative rounded-2xl border bg-card p-5 shadow-md sm:p-7"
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
        <Button type="button" variant="outline" size="sm" onClick={togglePlayback} className="max-sm:ml-13">
          {done ? <RotateCcw /> : playing ? <Pause /> : <Play />}
          {done ? "Replay demo" : playing ? "Pause demo" : "Play demo"}
        </Button>
      </div>

      <div className="mt-5 flex items-baseline justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          {done && <CircleCheck className="size-4 text-success motion-safe:animate-appear" />}
          {done ? "Download complete" : "File progress"}
        </span>
        <span className="text-2xl font-semibold tracking-tight tabular-nums">{Math.floor(t / SECONDS * 100)}%</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className="h-full origin-left rounded-full bg-success" style={{ transform: `scaleX(${t / SECONDS})` }} />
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
        The author&apos;s test on a 10 MB/s line, replayed five times faster. Before TeraFuse, the same file crawled at 55 KB/s
        for over three hours.
      </figcaption>
    </figure>
  );
}
