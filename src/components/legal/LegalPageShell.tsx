"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Moon, Sun } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { useCookieConsent } from "@/context/CookieConsentContext";
import {
  LEGAL_APP_NAME,
  LEGAL_CONTACT_EMAIL,
  LEGAL_LAST_UPDATED,
} from "@/config/legal";
import { BrandLogo } from "@/components/ui/BrandLogo";

interface LegalPageShellProps {
  activePath: "/privacidade" | "/termos" | "/cookies";
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

const LEGAL_NAV = [
  { href: "/privacidade", label: "Privacidade" },
  { href: "/termos", label: "Termos de Uso" },
  { href: "/cookies", label: "Cookies" },
] as const;

export function LegalPageShell({
  activePath,
  eyebrow,
  title,
  subtitle,
  children,
}: LegalPageShellProps) {
  const { toggleTheme } = useTheme();
  const { openPreferences } = useCookieConsent();

  return (
    <div className="relative min-h-dvh flex flex-col bg-transparent text-[var(--text-primary)] overflow-x-clip">
      {/* Floating frosted top navbar */}
      <header className="sticky top-3 z-30 mx-auto w-full max-w-4xl px-4 sm:px-6 pt-3">
        <div
          className="glass-surface flex h-[54px] items-center justify-between gap-2 rounded-full pl-4 pr-2.5 sm:pl-5 sm:pr-2.5"
          style={{ boxShadow: "var(--shadow-nav)" }}
        >
          <Link
            href="/"
            aria-label="Voltar para o Creative Study"
            className="shrink-0 rounded-full transition-opacity hover:opacity-85"
          >
            <BrandLogo />
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Alternar tema claro e escuro"
              className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-[#E4E6EF] bg-black/[0.03] text-[var(--text-secondary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.08] cursor-pointer"
            >
              <Sun className="hidden h-4 w-4 dark:block" aria-hidden="true" />
              <Moon className="block h-4 w-4 dark:hidden" aria-hidden="true" />
            </button>

            <Link
              href="/"
              className="inline-flex h-8 sm:h-9 items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-black/[0.03] px-3.5 font-display text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-black/[0.06] dark:border-white/[0.12] dark:bg-white/[0.05] dark:hover:bg-white/[0.09]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Voltar</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-12">
        {/* Obsidian Dark / Light Mode Frosted Glass Card */}
        <div className="glass-surface rounded-3xl p-6 sm:p-10">
          <div className="border-b border-[#E4E6EF] pb-6 dark:border-white/[0.08]">
            <p className="font-display text-xs font-semibold tracking-[0.1em] text-[var(--accent-lime-text)]">
              {eyebrow}
            </p>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-[-0.03em] leading-[1.1] text-[var(--text-primary)]">
              {title}
            </h1>
            <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[var(--text-secondary)]">
              {subtitle}
            </p>
            <p className="mt-4 text-xs text-[var(--text-muted)]">
              Última atualização: {LEGAL_LAST_UPDATED}
            </p>
          </div>

          {/* Pill cross-navigation between the 3 legal pages */}
          <nav
            aria-label="Documentos legais"
            className="mt-6 flex flex-wrap items-center gap-2"
          >
            {LEGAL_NAV.map((item) => {
              const isActive = item.href === activePath;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={[
                    "rounded-full border px-3.5 py-1.5 font-display text-xs font-semibold transition-colors",
                    isActive
                      ? "border-slate-900/[0.14] bg-slate-900/[0.08] text-slate-950 dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white"
                      : "border-[#E4E6EF] bg-black/[0.02] text-[var(--text-secondary)] hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:border-white/[0.08] dark:bg-white/[0.03] dark:hover:bg-white/[0.07]",
                  ].join(" ")}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <article className="mt-8 space-y-8 text-sm sm:text-[15px] leading-relaxed text-[var(--text-secondary)]">
            {children}
          </article>
        </div>
      </main>

      {/* Footer with bottom clearance for floating cookie banner */}
      <footer className="relative z-10 border-t border-[#E4E6EF] dark:border-white/[0.08] pt-8 pb-28">
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 flex flex-col gap-3 text-xs text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 font-display font-medium text-[var(--text-secondary)]">
              {LEGAL_NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="hover:text-[var(--text-primary)] transition-colors"
                >
                  {item.label}
                </Link>
              ))}
              <button
                type="button"
                onClick={openPreferences}
                className="hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                Preferências de cookies
              </button>
            </div>

            <Link
              href="/"
              className="font-display font-semibold text-[var(--accent-lime-text)] hover:opacity-85"
            >
              Ir para o aplicativo
            </Link>
          </div>

          <p>
            {LEGAL_APP_NAME} · 100% gratuito · Contato e Privacidade:{" "}
            <a
              href={`mailto:${LEGAL_CONTACT_EMAIL}`}
              className="underline underline-offset-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {LEGAL_CONTACT_EMAIL}
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
