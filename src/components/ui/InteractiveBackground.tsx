"use client";

import React, { useEffect, useRef } from "react";
import { useTheme } from "@/context/ThemeContext";

export interface InteractiveBackgroundProps {
  className?: string;
}

interface DotPoint {
  ox: number;
  oy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const SPACING = 30;
const INTERACTION_RADIUS = 128;
const PUSH_STRENGTH = 14;
const SPRING_K = 0.085;
const DAMPING = 0.8;

export function InteractiveBackground({
  className = "",
}: InteractiveBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { theme } = useTheme();
  const themeRef = useRef(theme);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let width = 0;
    let height = 0;
    let dots: DotPoint[] = [];
    let rafId: number | null = null;
    let idleTimeout: number | null = null;
    let pointer = { x: -9999, y: -9999, active: false };

    const buildGrid = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cols = Math.ceil(width / SPACING) + 1;
      const rows = Math.ceil(height / SPACING) + 1;
      const offsetX = (width - (cols - 1) * SPACING) / 2;
      const offsetY = (height - (rows - 1) * SPACING) / 2;

      dots = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const ox = offsetX + c * SPACING;
          const oy = offsetY + r * SPACING;
          dots.push({ ox, oy, x: ox, y: oy, vx: 0, vy: 0 });
        }
      }
    };

    const drawFrame = (): boolean => {
      ctx.clearRect(0, 0, width, height);
      const isDark = themeRef.current === "dark";
      const baseColor = isDark
        ? "rgba(167, 139, 250, 0.14)"
        : "rgba(100, 116, 139, 0.18)";
      const activeColor = isDark
        ? "rgba(196, 181, 253, 0.34)"
        : "rgba(109, 40, 217, 0.32)";

      let stillMoving = false;
      const radiusSq = INTERACTION_RADIUS * INTERACTION_RADIUS;

      for (let i = 0; i < dots.length; i++) {
        const dot = dots[i];
        let targetX = dot.ox;
        let targetY = dot.oy;
        let influence = 0;

        if (pointer.active && !prefersReducedMotion) {
          const dx = dot.ox - pointer.x;
          const dy = dot.oy - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < radiusSq && distSq > 0.001) {
            const dist = Math.sqrt(distSq);
            influence = 1 - dist / INTERACTION_RADIUS;
            const eased = influence * influence;
            targetX = dot.ox + (dx / dist) * eased * PUSH_STRENGTH;
            targetY = dot.oy + (dy / dist) * eased * PUSH_STRENGTH;
          }
        }

        if (!prefersReducedMotion) {
          dot.vx = (dot.vx + (targetX - dot.x) * SPRING_K) * DAMPING;
          dot.vy = (dot.vy + (targetY - dot.y) * SPRING_K) * DAMPING;
          dot.x += dot.vx;
          dot.y += dot.vy;

          if (
            Math.abs(dot.x - targetX) > 0.04 ||
            Math.abs(dot.y - targetY) > 0.04 ||
            Math.abs(dot.vx) > 0.02 ||
            Math.abs(dot.vy) > 0.02
          ) {
            stillMoving = true;
          }
        } else {
          dot.x = dot.ox;
          dot.y = dot.oy;
        }

        const radius = influence > 0.15 ? 1.35 : 1.05;
        ctx.fillStyle = influence > 0.15 ? activeColor : baseColor;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      return stillMoving;
    };

    const tick = () => {
      const moving = drawFrame();
      if (moving || pointer.active) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const wake = () => {
      if (prefersReducedMotion) {
        drawFrame();
        return;
      }
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (prefersReducedMotion) return;
      pointer = { x: event.clientX, y: event.clientY, active: true };
      if (idleTimeout !== null) {
        window.clearTimeout(idleTimeout);
      }
      idleTimeout = window.setTimeout(() => {
        pointer.active = false;
      }, 900);
      wake();
    };

    const handlePointerLeave = () => {
      pointer.active = false;
      wake();
    };

    const handleResize = () => {
      buildGrid();
      drawFrame();
    };

    buildGrid();
    drawFrame();

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerleave", handlePointerLeave);
    window.addEventListener("resize", handleResize);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (idleTimeout !== null) window.clearTimeout(idleTimeout);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("resize", handleResize);
    };
  }, [theme]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 -z-10 overflow-hidden ${className}`}
    >
      <div className="study-atmosphere absolute inset-0" />
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
