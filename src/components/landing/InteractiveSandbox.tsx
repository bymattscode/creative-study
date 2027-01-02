"use client";

import React, {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  Check,
  Maximize2,
  Minimize2,
  RotateCcw,
} from "lucide-react";
import { StudyProvider, useStudy } from "@/context/StudyContext";
import { acquireBodyScrollLock } from "@/lib/body-scroll-lock";
import { TopNav } from "@/components/layout/TopNav";
import { MobileDock } from "@/components/layout/MobileDock";
import { SettingsModal } from "@/components/settings/SettingsModal";
import { QuickTutorialModal } from "@/components/settings/QuickTutorialModal";
import { OverviewModule } from "@/components/modules/OverviewModule";
import { ScheduleModule } from "@/components/modules/ScheduleModule";
import { SubjectsModule } from "@/components/modules/SubjectsModule";
import { StudioModule } from "@/components/modules/StudioModule";
import { PerformanceModule } from "@/components/modules/PerformanceModule";
import type { ModuleId } from "@/lib/storage";

const emptySubscribe = () => () => {};

function renderSandboxModule(moduleId: ModuleId) {
  switch (moduleId) {
    case "overview":
      return <OverviewModule />;
    case "schedule":
      return <ScheduleModule />;
    case "subjects":
      return <SubjectsModule />;
    case "studio":
      return <StudioModule />;
    case "performance":
      return <PerformanceModule />;
  }
}

export interface InteractiveSandboxProps {
  onOpenAuth?: (mode: "login" | "signup") => void;
}

function SandboxWorkspace({ onOpenAuth }: InteractiveSandboxProps) {
  const { activeModule, isSettingsOpen, isTutorialOpen, resetSandbox } =
    useStudy();
  const prefersReducedMotion = useReducedMotion();

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [justReset, setJustReset] = useState(false);
  const resetTimerRef = useRef<number | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;

    const releaseScroll = acquireBodyScrollLock();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSettingsOpen && !isTutorialOpen) {
        setIsFullscreen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      releaseScroll();
    };
  }, [isFullscreen, isSettingsOpen, isTutorialOpen]);

  useEffect(() => {
    if (viewportRef.current) {
      viewportRef.current.scrollTo({
        top: 0,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    }
  }, [activeModule, prefersReducedMotion]);

  const handleReset = () => {
    resetSandbox();
    setJustReset(true);
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      setJustReset(false);
    }, 2200);
  };

  const handleRequestAuth = (mode: "login" | "signup") => {
    setIsFullscreen(false);
    onOpenAuth?.(mode);
  };

  const sandboxFrame = (
    <div
      className={[
        "glass-surface flex flex-col overflow-hidden border border-[#E4E6EF] dark:border-white/[0.10]",
        isFullscreen
          ? "study-atmosphere h-full w-full rounded-none sm:rounded-3xl"
          : "w-full rounded-3xl",
      ].join(" ")}
    >
      {/* Slim frosted chrome bar */}
      <div className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-[#E4E6EF] bg-[var(--surface-glass-strong)] px-3.5 py-2.5 dark:border-white/[0.08] sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--accent-purple-border)] bg-[var(--accent-purple-soft)] px-2.5 py-1 text-xs font-display font-semibold text-[var(--accent-purple-text)]">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[var(--accent-lime-fill)]"
              aria-hidden="true"
            />
            <span>Simulador interativo</span>
          </span>
          <span className="hidden truncate text-xs text-[var(--text-secondary)] md:inline">
            Teste os 5 módulos em tempo real sem criar conta
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-black/[0.025] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-black/[0.06] dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.08] cursor-pointer"
          >
            {justReset ? (
              <>
                <Check
                  className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <span>Demo restaurada</span>
              </>
            ) : (
              <>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Resetar demo</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((prev) => !prev)}
            aria-label={
              isFullscreen ? "Fechar tela cheia" : "Abrir simulador em tela cheia"
            }
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-black/[0.025] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-black/[0.06] dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.08] cursor-pointer"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Fechar tela cheia</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Tela cheia</span>
              </>
            )}
          </button>

          {onOpenAuth && (
            <button
              type="button"
              onClick={() => handleRequestAuth("signup")}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] hover:bg-slate-900/[0.13] dark:border-white/[0.15] dark:bg-white/[0.12] dark:hover:bg-white/[0.18] active:scale-[0.98] px-3.5 text-xs font-display font-semibold text-slate-950 dark:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Criar conta grátis</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Anchored atmospheric backdrop + scrollable interactive workspace viewport */}
      <div
        className={[
          "relative overflow-hidden",
          isFullscreen
            ? "study-atmosphere min-h-0 flex-1"
            : "bg-[var(--bg-canvas)]/82 h-[640px] sm:h-[720px]",
        ].join(" ")}
      >
        {/* Subtle fluted vertical beams and deep purple ambience matching the main app */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
        >
          <div className="atmospheric-beams absolute inset-0 opacity-90" />
          <div
            className="absolute -top-24 left-1/4 h-72 w-96 rounded-full blur-3xl opacity-25 dark:opacity-35"
            style={{
              background:
                "radial-gradient(circle, rgba(124,58,237,0.45) 0%, rgba(76,29,149,0.18) 55%, transparent 75%)",
            }}
          />
          <div
            className="absolute -bottom-24 right-1/4 h-72 w-96 rounded-full blur-3xl opacity-20 dark:opacity-30"
            style={{
              background:
                "radial-gradient(circle, rgba(91,33,182,0.4) 0%, rgba(46,16,101,0.15) 55%, transparent 75%)",
            }}
          />
        </div>

        <div
          ref={viewportRef}
          className="relative z-10 h-full overflow-y-auto overscroll-contain"
        >
          <div className="pt-3">
            <TopNav onRequestAuth={onOpenAuth ? handleRequestAuth : undefined} />
          </div>

          <div className="mx-auto w-full max-w-6xl px-3.5 pb-12 pt-6 sm:px-6 lg:pb-10">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeModule}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.01 }
                    : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
                }
              >
                {renderSandboxModule(activeModule)}
              </motion.div>
            </AnimatePresence>
          </div>

          <MobileDock />
        </div>
      </div>

      <SettingsModal />
      <QuickTutorialModal />
    </div>
  );

  if (isFullscreen && isClient) {
    return (
      <>
        <div
          aria-hidden="true"
          className="h-[640px] w-full rounded-3xl border border-dashed border-[#E4E6EF] dark:border-white/[0.10] sm:h-[720px]"
        />
        {createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Simulador interativo em tela cheia"
            className="fixed inset-0 z-[45] flex items-center justify-center bg-slate-950/55 p-0 backdrop-blur-md dark:bg-[#05050B]/75 sm:p-4"
          >
            {sandboxFrame}
          </div>,
          document.body
        )}
      </>
    );
  }

  return sandboxFrame;
}

export function InteractiveSandbox({ onOpenAuth }: InteractiveSandboxProps) {
  return (
    <StudyProvider isSandbox>
      <SandboxWorkspace onOpenAuth={onOpenAuth} />
    </StudyProvider>
  );
}
