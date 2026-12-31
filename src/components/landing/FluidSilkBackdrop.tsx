"use client";

import React from "react";
import { useTheme } from "@/context/ThemeContext";

export interface FluidSilkBackdropProps {
  variant?: "hero" | "card" | "cta";
  className?: string;
}

export function FluidSilkBackdrop({
  variant = "hero",
  className = "",
}: FluidSilkBackdropProps) {
  const { theme } = useTheme();
  const isLight = theme === "light";

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${className}`}
    >
      {/* Primary flowing deep-purple silk ribbon */}
      <div
        className="cl-silk-layer-a absolute -inset-[22%] rounded-[44%]"
        style={{
          background: isLight
            ? variant === "card"
              ? "radial-gradient(62% 54% at 28% 30%, rgba(124, 58, 237, 0.22) 0%, rgba(167, 139, 250, 0.12) 44%, transparent 72%), radial-gradient(50% 48% at 78% 72%, rgba(109, 40, 217, 0.16) 0%, transparent 70%)"
              : "radial-gradient(58% 52% at 24% 34%, rgba(124, 58, 237, 0.16) 0%, rgba(167, 139, 250, 0.08) 46%, transparent 74%), radial-gradient(48% 44% at 80% 62%, rgba(109, 40, 217, 0.12) 0%, transparent 72%)"
            : variant === "card"
              ? "radial-gradient(64% 56% at 24% 26%, rgba(124, 58, 237, 0.44) 0%, rgba(76, 29, 149, 0.28) 42%, transparent 74%), radial-gradient(52% 48% at 82% 76%, rgba(46, 16, 101, 0.56) 0%, rgba(76, 29, 149, 0.2) 48%, transparent 76%)"
              : "radial-gradient(60% 52% at 22% 32%, rgba(76, 29, 149, 0.36) 0%, rgba(46, 16, 101, 0.2) 46%, transparent 74%), radial-gradient(50% 46% at 78% 66%, rgba(124, 58, 237, 0.22) 0%, transparent 72%)",
          filter: "blur(42px)",
        }}
      />

      {/* Counter-drifting silk reflection in deep purple and neutral slate */}
      <div
        className="cl-silk-layer-b absolute -inset-[18%] rounded-[48%]"
        style={{
          background: isLight
            ? "radial-gradient(44% 38% at 76% 24%, rgba(124, 58, 237, 0.14) 0%, rgba(148, 163, 184, 0.1) 46%, transparent 72%), radial-gradient(48% 42% at 32% 78%, rgba(148, 163, 184, 0.16) 0%, transparent 70%)"
            : "radial-gradient(44% 38% at 76% 22%, rgba(124, 58, 237, 0.2) 0%, rgba(76, 29, 149, 0.14) 46%, transparent 72%), radial-gradient(50% 44% at 30% 80%, rgba(76, 29, 149, 0.3) 0%, transparent 72%)",
          filter: "blur(46px)",
        }}
      />

      {/* Crisp geometric silk contour ribbons */}
      <svg
        viewBox="0 0 800 500"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full opacity-60 dark:opacity-55"
      >
        <path
          d="M-40 360 C 160 210, 340 430, 560 250 C 670 160, 750 180, 840 120"
          stroke={
            isLight
              ? "rgba(109, 40, 217, 0.14)"
              : "rgba(167, 139, 250, 0.16)"
          }
          strokeWidth="1.25"
        />
        <path
          d="M-60 410 C 180 260, 370 460, 600 280 C 700 200, 770 220, 850 170"
          stroke={
            isLight
              ? "rgba(100, 116, 139, 0.12)"
              : "rgba(124, 58, 237, 0.14)"
          }
          strokeWidth="1"
        />
        <path
          d="M-20 130 C 190 220, 410 40, 630 160 C 720 210, 780 180, 840 140"
          stroke={
            isLight
              ? "rgba(15, 23, 42, 0.07)"
              : "rgba(255, 255, 255, 0.07)"
          }
          strokeWidth="1"
        />
      </svg>
    </div>
  );
}
