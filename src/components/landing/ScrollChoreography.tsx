"use client";

import React, { useRef } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";

/**
 * Fixed 2px neon-lime reading progress bar pinned to the top viewport edge.
 * Strictly GPU-composited via scaleX.
 */
export function GlobalScrollProgress() {
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 inset-x-0 z-30 h-[2px] pointer-events-none bg-transparent"
    >
      <motion.div
        style={{
          scaleX: prefersReducedMotion ? scrollYProgress : smoothProgress,
        }}
        className="h-full w-full origin-left bg-[var(--accent-lime-fill)] will-change-transform"
      />
    </div>
  );
}

/**
 * Editorial section heading and subtitle reveal with a wide 100% sharp reading
 * plateau ([0.12, 0.86]) and zero blur, gently receding as the section leaves
 * the viewport. Target ref is always attached to a `relative` wrapper.
 */
export function ScrollHeadingReveal({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 94%", "end 10%"],
  });

  const opacity = useTransform(
    scrollYProgress,
    [0, 0.12, 0.86, 1],
    [0.25, 1, 1, 0.45]
  );
  const y = useTransform(
    scrollYProgress,
    [0, 0.12, 0.86, 1],
    [22, 0, 0, -14]
  );
  const scale = useTransform(
    scrollYProgress,
    [0, 0.12, 0.86, 1],
    [0.98, 1, 1, 0.99]
  );

  return (
    <div ref={ref} className={`relative ${className}`}>
      {prefersReducedMotion ? (
        children
      ) : (
        <motion.div
          style={{ opacity, y, scale, transformOrigin: "left center" }}
          className="will-change-transform"
        >
          {children}
        </motion.div>
      )}
    </div>
  );
}

/**
 * Interactive stage wrapper (e.g. Live Simulator): scales smoothly from
 * 0.96 to 1 and sharpens opacity 0.4 to 1 on arrival, then locks at rock-solid
 * scale 1 / opacity 1 (zero blur) across the entire interaction plateau.
 */
export function ScrollStageReveal({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 95%", "end 12%"],
  });

  const scale = useTransform(
    scrollYProgress,
    [0, 0.16, 0.9, 1],
    [0.96, 1, 1, 0.985]
  );
  const opacity = useTransform(
    scrollYProgress,
    [0, 0.16, 0.9, 1],
    [0.4, 1, 1, 0.8]
  );

  return (
    <div ref={ref} className={`relative ${className}`}>
      {prefersReducedMotion ? (
        children
      ) : (
        <motion.div
          style={{ scale, opacity, transformOrigin: "top center" }}
          className="will-change-transform"
        >
          {children}
        </motion.div>
      )}
    </div>
  );
}

/**
 * Staggered card entrance and subtle exit (70ms per-index stagger, GPU-only
 * opacity + y + scale, zero blur) for Bento Grid cards, mobile chapters, and callouts.
 */
export function ScrollCardReveal({
  children,
  index = 0,
  className = "",
}: {
  children: React.ReactNode;
  index?: number;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0.2, y: 20, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: false, amount: 0.16 }}
      transition={{
        duration: 0.38,
        delay: Math.min(index, 5) * 0.07,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
