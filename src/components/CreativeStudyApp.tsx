"use client";

import React, { useCallback, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/context/AuthContext";
import { StudyProvider, useStudy } from "@/context/StudyContext";
import { LandingPage } from "@/components/landing/LandingPage";
import { TopNav } from "@/components/layout/TopNav";
import { MobileDock } from "@/components/layout/MobileDock";
import { SettingsModal } from "@/components/settings/SettingsModal";
import { QuickTutorialModal } from "@/components/settings/QuickTutorialModal";
import { AuthModal } from "@/components/auth/AuthModal";
import { OverviewModule } from "@/components/modules/OverviewModule";
import { ScheduleModule } from "@/components/modules/ScheduleModule";
import { SubjectsModule } from "@/components/modules/SubjectsModule";
import { StudioModule } from "@/components/modules/StudioModule";
import { PerformanceModule } from "@/components/modules/PerformanceModule";
import type { ModuleId } from "@/lib/storage";

const ENTRY_STORAGE_KEY = "creative-study:in-app";
const ENTRY_EVENT = "creative-study:entry-change";

function readEntrySnapshot(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(ENTRY_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function readServerEntrySnapshot(): boolean {
  return false;
}

function subscribeEntry(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === ENTRY_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener(ENTRY_EVENT, callback);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(ENTRY_EVENT, callback);
    window.removeEventListener("storage", handleStorage);
  };
}

function setEntryFlag(inApp: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (inApp) {
      window.localStorage.setItem(ENTRY_STORAGE_KEY, "1");
    } else {
      window.localStorage.removeItem(ENTRY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
  window.dispatchEvent(new Event(ENTRY_EVENT));
}

function renderModule(moduleId: ModuleId) {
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

function WorkspaceSkeleton() {
  return (
    <div
      className="space-y-6 animate-pulse"
      aria-label="Carregando espaço de estudos"
      role="status"
    >
      <div className="space-y-2.5">
        <div className="h-7 w-56 rounded-xl bg-black/[0.06] dark:bg-white/[0.07]" />
        <div className="h-4 w-80 max-w-full rounded-lg bg-black/[0.04] dark:bg-white/[0.05]" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="glass-surface h-28 rounded-3xl border border-[#E4E6EF] dark:border-white/[0.08]"
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="glass-surface h-72 rounded-3xl border border-[#E4E6EF] dark:border-white/[0.08] lg:col-span-7" />
        <div className="glass-surface h-72 rounded-3xl border border-[#E4E6EF] dark:border-white/[0.08] lg:col-span-5" />
      </div>
    </div>
  );
}

function CreativeStudyShell({
  onExitToLanding,
}: {
  onExitToLanding: () => void;
}) {
  const { activeModule, isHydrated } = useStudy();

  return (
    <div className="min-h-dvh flex flex-col pt-3">
      <TopNav onExitToLanding={onExitToLanding} />

      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6 pt-6 pb-28 lg:pb-12">
        {!isHydrated ? (
          <WorkspaceSkeleton />
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeModule}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              {renderModule(activeModule)}
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      <MobileDock />
      <SettingsModal />
      <QuickTutorialModal />
      <AuthModal />
    </div>
  );
}

export function CreativeStudyApp() {
  const { user } = useAuth();
  const hasEnteredApp = useSyncExternalStore(
    subscribeEntry,
    readEntrySnapshot,
    readServerEntrySnapshot
  );

  const isInApp = Boolean(user) || hasEnteredApp;

  const handleEnterApp = useCallback(() => {
    setEntryFlag(true);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, []);

  const handleExitToLanding = useCallback(() => {
    setEntryFlag(false);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, []);

  if (!isInApp) {
    return (
      <>
        <LandingPage onEnterApp={handleEnterApp} />
        <AuthModal />
      </>
    );
  }

  return (
    <StudyProvider>
      <CreativeStudyShell onExitToLanding={handleExitToLanding} />
    </StudyProvider>
  );
}
