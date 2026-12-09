"use client";

import { useEffect, useRef } from "react";
import { animate, motion, MotionConfig, useInView, useReducedMotion, type Variants } from "motion/react";

import { cn } from "@/lib/utils";

/** The page's `--ease-out`, for Motion. */
export const EASE_OUT = [0.23, 1, 0.32, 1] as const;
/** For things that move while they stay on screen. */
export const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const;

/** With reduced motion, Motion keeps fades and drops movement for everything inside. */
export function MotionRoot({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

const group: Variants = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.07 } },
};
const item: Variants = {
  hidden: { opacity: 0, y: 14 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE_OUT } },
};

const TAGS = { div: motion.div, ul: motion.ul, ol: motion.ol, li: motion.li, dl: motion.dl, article: motion.article };
type Tag = keyof typeof TAGS;

/**
 * Plays once when it scrolls into view. On its own it rises and fades in; with
 * `group` it only sets the clock, and each `RevealItem` inside arrives in turn.
 */
export function Reveal({
  as = "div",
  group: isGroup = false,
  className,
  children,
}: {
  as?: Tag;
  group?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const Component = TAGS[as] as typeof motion.div;
  return (
    <Component
      className={className}
      variants={isGroup ? group : item}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, margin: "0px 0px -80px 0px" }}
    >
      {children}
    </Component>
  );
}

export function RevealItem({ as = "div", className, children }: { as?: Tag; className?: string; children: React.ReactNode }) {
  const Component = TAGS[as] as typeof motion.div;
  return (
    <Component className={className} variants={item}>
      {children}
    </Component>
  );
}

/** A figure that counts up from zero the first time it is seen. It keeps its final width, so what follows never shifts. */
export function CountUp({ value, decimals = 0, className }: { value: number; decimals?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -60px 0px" });
  const reduce = useReducedMotion();
  const final = value.toFixed(decimals);

  useEffect(() => {
    const node = ref.current;
    if (!inView || reduce || !node) return;
    const controls = animate(0, value, {
      duration: 1.4,
      ease: EASE_OUT,
      onUpdate: (latest) => {
        node.textContent = latest.toFixed(decimals);
      },
    });
    return () => controls.stop();
  }, [inView, reduce, value, decimals]);

  return (
    <span className={cn("inline-grid", className)}>
      {/* The final figure, unseen, holds the width. */}
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">
        {final}
      </span>
      <span ref={ref} className="col-start-1 row-start-1">
        {final}
      </span>
    </span>
  );
}
