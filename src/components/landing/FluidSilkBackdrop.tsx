import React from "react";

export interface FluidSilkBackdropProps {
  className?: string;
}

export function FluidSilkBackdrop({ className = "" }: FluidSilkBackdropProps) {
  return (
    <div
      aria-hidden="true"
      className={[
        "pointer-events-none absolute inset-0 -z-10 overflow-hidden select-none",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Primary deep purple silk wave */}
      <div className="cs-silk-layer-a absolute -top-24 -left-16 h-[480px] w-[720px] sm:h-[540px] sm:w-[920px] opacity-65 dark:opacity-55">
        <svg
          viewBox="0 0 920 540"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full blur-3xl"
        >
          <defs>
            <linearGradient
              id="cs-silk-grad-a"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#6D28D9" stopOpacity="0.22" />
              <stop offset="52%" stopColor="#4C1D95" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#334155" stopOpacity="0.06" />
            </linearGradient>
          </defs>
          <path
            d="M42 290C156 138 352 68 552 128C716 177 826 276 892 384C754 454 558 494 374 446C212 404 94 366 42 290Z"
            fill="url(#cs-silk-grad-a)"
          />
        </svg>
      </div>

      {/* Secondary cool slate and muted violet ribbon */}
      <div className="cs-silk-layer-b absolute -right-24 top-12 h-[440px] w-[680px] sm:h-[520px] sm:w-[860px] opacity-55 dark:opacity-45">
        <svg
          viewBox="0 0 860 520"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full blur-3xl"
        >
          <defs>
            <linearGradient
              id="cs-silk-grad-b"
              x1="100%"
              y1="0%"
              x2="0%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#475569" stopOpacity="0.20" />
              <stop offset="55%" stopColor="#5B21B6" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#1E293B" stopOpacity="0.05" />
            </linearGradient>
          </defs>
          <path
            d="M820 144C690 76 508 92 346 184C198 268 106 336 44 434C194 466 414 454 584 374C712 314 788 236 820 144Z"
            fill="url(#cs-silk-grad-b)"
          />
        </svg>
      </div>

      {/* Subtle top-to-bottom fade into page canvas */}
      <div
        className="absolute inset-x-0 bottom-0 h-32"
        style={{
          background:
            "linear-gradient(to bottom, transparent 0%, var(--bg-canvas) 100%)",
        }}
      />
    </div>
  );
}
