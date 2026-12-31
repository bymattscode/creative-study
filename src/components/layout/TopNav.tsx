"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  Cloud,
  Flame,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Moon,
  Settings,
  Sun,
  Timer,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useStudy } from "@/context/StudyContext";
import { useTheme } from "@/context/ThemeContext";
import {
  MODULE_METADATA,
  MODULE_ORDER,
  STUDENT_TYPE_LABELS,
  type ModuleId,
} from "@/lib/storage";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { UserAvatar } from "@/components/ui/UserAvatar";

export const MODULE_ICONS: Record<ModuleId, LucideIcon> = {
  overview: LayoutDashboard,
  schedule: CalendarDays,
  subjects: BookOpen,
  studio: Timer,
  performance: BarChart3,
};

export interface TopNavProps {
  className?: string;
  onExitToLanding?: () => void;
}

export function TopNav({ className = "", onExitToLanding }: TopNavProps) {
  const {
    state,
    isSandbox,
    activeModule,
    setActiveModule,
    openSettings,
    setIsTutorialOpen,
    streakStats,
    syncStatus,
  } = useStudy();
  const {
    user,
    isSupabaseEnabled,
    authDisplayName,
    authEmail,
    authAvatarUrl,
    setIsAuthModalOpen,
    signOut,
  } = useAuth();
  const { toggleTheme } = useTheme();

  const [menuOpen, setMenuOpen] = useState(false);
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    if (isSandbox) return;

    const handleScroll = () => {
      const currentY = window.scrollY;
      const delta = currentY - lastScrollYRef.current;

      if (currentY < 56) {
        setHiddenOnScroll(false);
      } else if (delta > 8 && currentY > 88 && !menuOpen) {
        setHiddenOnScroll(true);
      } else if (delta < -6) {
        setHiddenOnScroll(false);
      }

      lastScrollYRef.current = currentY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [isSandbox, menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const displayName = (!isSandbox && authDisplayName) || state.profile.name;
  const avatarUrl = (!isSandbox && authAvatarUrl) || state.profile.avatarUrl;
  const streakLabel =
    streakStats.currentStreak === 1
      ? "1 dia"
      : `${streakStats.currentStreak} dias`;

  const navPillLayoutId = isSandbox
    ? "sandbox-top-nav-active-pill"
    : "app-top-nav-active-pill";

  const isHidden = !isSandbox && hiddenOnScroll;

  return (
    <header
      className={[
        isSandbox ? "sticky top-3 z-30" : "sticky top-3 z-40",
        "mx-auto w-full max-w-6xl px-3 sm:px-4",
        "transition-transform duration-200 ease-out",
        isHidden ? "-translate-y-24 pointer-events-none" : "translate-y-0",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div
        className="glass-surface flex h-[54px] items-center justify-between gap-2 rounded-full border border-[#E4E6EF] px-2.5 sm:px-3.5 dark:border-white/[0.10]"
        style={{ boxShadow: "var(--shadow-nav)" }}
      >
        <button
          type="button"
          onClick={() => setActiveModule("overview")}
          aria-label="Ir para o painel inicial do Creative Study"
          className="inline-flex shrink-0 items-center rounded-full px-1.5 py-1 transition-opacity hover:opacity-85"
        >
          <BrandLogo className="hidden sm:inline-flex" />
          <BrandLogo compact className="inline-flex sm:hidden" />
        </button>

        <nav
          aria-label="Navegação principal"
          className="hidden items-center gap-0.5 lg:flex"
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
                aria-current={isActive ? "page" : undefined}
                className={[
                  "relative isolate inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] transition-colors",
                  isActive
                    ? "font-semibold text-[#050507]"
                    : "font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                ].join(" ")}
              >
                {isActive && (
                  <motion.span
                    layoutId={navPillLayoutId}
                    transition={{ type: "spring", stiffness: 460, damping: 36 }}
                    className="absolute inset-0 -z-10 rounded-full bg-[#BEF264] shadow-none"
                    aria-hidden="true"
                  />
                )}
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{meta.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveModule("performance")}
            aria-label={`Ver consistência e desempenho (${streakLabel})`}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-black/[0.03] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-black/[0.06] dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
          >
            <Flame
              className="h-3.5 w-3.5 shrink-0 text-[var(--accent-lime-text)]"
              aria-hidden="true"
            />
            <span className="tabular-nums whitespace-nowrap">{streakLabel}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Alternar tema claro e escuro"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E6EF] bg-black/[0.03] text-[var(--text-secondary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
          >
            <Sun className="hidden h-4 w-4 dark:block" aria-hidden="true" />
            <Moon className="block h-4 w-4 dark:hidden" aria-hidden="true" />
          </button>

          <div ref={menuContainerRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="Abrir menu do perfil"
              className="inline-flex items-center rounded-full transition-transform active:scale-95"
            >
              <UserAvatar name={displayName} avatarUrl={avatarUrl} size="nav" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label="Opções da conta"
                className="absolute right-0 mt-2.5 w-64 origin-top-right rounded-2xl border border-[#E4E6EF] bg-white/95 p-1.5 shadow-xl backdrop-blur-xl z-50 dark:border-white/[0.10] dark:bg-[#0B0D14]/95"
              >
                <div className="flex items-center gap-2.5 border-b border-[#E4E6EF] px-3 py-2.5 dark:border-white/[0.08]">
                  <UserAvatar
                    name={displayName}
                    avatarUrl={avatarUrl}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                      {displayName}
                    </p>
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      {!isSandbox && authEmail
                        ? authEmail
                        : STUDENT_TYPE_LABELS[state.profile.studentType]}
                    </p>
                  </div>
                </div>

                <div className="mt-1 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      openSettings("rotina");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07]"
                  >
                    <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Configurações</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setIsTutorialOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07]"
                  >
                    <HelpCircle
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Tutorial rápido</span>
                  </button>

                  {isSupabaseEnabled && !isSandbox && !user && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        setIsAuthModalOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07]"
                    >
                      <Cloud className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Sincronizar na nuvem</span>
                    </button>
                  )}

                  {isSupabaseEnabled && !isSandbox && user && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        void signOut();
                      }}
                      className="flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-400"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <LogOut
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Sair da conta</span>
                      </span>
                      {syncStatus === "synced" && (
                        <span className="text-[11px] text-[var(--text-muted)]">
                          Nuvem
                        </span>
                      )}
                    </button>
                  )}

                  {!isSandbox && onExitToLanding && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onExitToLanding();
                      }}
                      className="flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07] cursor-pointer"
                    >
                      <span>Voltar à landing</span>
                      <ArrowUpRight
                        className="h-3.5 w-3.5 shrink-0 opacity-70"
                        aria-hidden="true"
                      />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
