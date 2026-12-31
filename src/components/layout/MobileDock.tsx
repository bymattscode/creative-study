"use client";

import React from "react";
import { motion } from "framer-motion";
import { useStudy } from "@/context/StudyContext";
import { MODULE_METADATA, MODULE_ORDER } from "@/lib/storage";
import { MODULE_ICONS } from "./TopNav";

export interface MobileDockProps {
  className?: string;
}

export function MobileDock({ className = "" }: MobileDockProps) {
  const { isSandbox, activeModule, setActiveModule } = useStudy();

  const dockPillLayoutId = isSandbox
    ? "sandbox-mobile-dock-active-pill"
    : "app-mobile-dock-active-pill";

  return (
    <nav
      aria-label="Navegação inferior"
      className={[
        "lg:hidden",
        isSandbox
          ? "sticky bottom-3 z-30 mx-auto mt-4 w-full max-w-md px-2"
          : "fixed inset-x-2 bottom-3 z-40 mx-auto max-w-md pb-[env(safe-area-inset-bottom)]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div
        className="glass-surface grid grid-cols-5 items-center gap-0.5 rounded-full border border-[#E4E6EF] p-1.5 dark:border-white/[0.10]"
        style={{ boxShadow: "var(--shadow-nav)" }}
      >
        {MODULE_ORDER.map((moduleId) => {
          const meta = MODULE_METADATA[moduleId];
          const Icon = MODULE_ICONS[moduleId];
          const isActive = activeModule === moduleId;

          return (
            <button
              key={moduleId}
              type="button"
              onClick={() => setActiveModule(moduleId)}
              aria-label={meta.label}
              aria-current={isActive ? "page" : undefined}
              className={[
                "relative isolate flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-full px-1 py-1.5 transition-colors",
                isActive
                  ? "text-[#050507]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
              ].join(" ")}
            >
              {isActive && (
                <motion.span
                  layoutId={dockPillLayoutId}
                  transition={{ type: "spring", stiffness: 460, damping: 36 }}
                  className="absolute inset-0 -z-10 rounded-full bg-[#BEF264] shadow-none"
                  aria-hidden="true"
                />
              )}
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span
                className={[
                  "max-w-full truncate text-[10px] leading-none",
                  isActive ? "font-semibold" : "font-medium",
                ].join(" ")}
              >
                {meta.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
