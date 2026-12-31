"use client";

import React from "react";

export interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ compact = false, className = "" }: BrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="26"
          height="26"
          rx="8"
          className="fill-[#0B0D14] stroke-black/15 dark:fill-[#111420] dark:stroke-white/14"
          strokeWidth="1.2"
        />
        <path
          d="M7.5 18.2C7.5 14.5 10.2 12 14 12C17.8 12 20.5 14.5 20.5 18.2"
          stroke="#F4F4F5"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M14 12V19.2"
          stroke="#F4F4F5"
          strokeOpacity="0.45"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="14" cy="8.4" r="2.2" fill="#B8FF00" />
      </svg>

      {!compact && (
        <span className="font-display text-[15px] font-bold tracking-tight text-[var(--text-primary)] leading-none">
          Creative{" "}
          <span className="text-[var(--accent-lime-text)]">Study</span>
        </span>
      )}
    </span>
  );
}
