"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Cookie, ShieldCheck } from "lucide-react";
import { useCookieConsent } from "@/context/CookieConsentContext";
import { GlassModal } from "@/components/ui/GlassModal";

function CookiePreferencesModalContent({
  isCookiesPage,
}: {
  isCookiesPage: boolean;
}) {
  const {
    hasAnalyticsConsent,
    acceptEssentialOnly,
    saveCustomConsent,
    closePreferences,
  } = useCookieConsent();

  const [analyticsEnabled, setAnalyticsEnabled] = useState(hasAnalyticsConsent);

  return (
    <div className="space-y-5">
      <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]">
        Escolha quais categorias de cookies e armazenamento local deseja
        permitir. Os itens essenciais mantêm sua sessão, tema e dados de estudo
        funcionando corretamente.
      </p>

      <div className="space-y-3">
        {/* Strictly Essential */}
        <div className="cs-subcard rounded-2xl p-4 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Estritamente essenciais
              </p>
              <span className="rounded-full border border-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-lime-text)]">
                Sempre ativo
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Sessão de autenticação opcional, tema escuro/claro, armazenamento
              local do seu cronograma de estudos e registro desta preferência.
            </p>
          </div>
          <span
            aria-hidden="true"
            className="mt-0.5 relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-slate-900/[0.14] bg-slate-900/[0.12] dark:border-white/[0.15] dark:bg-white/[0.16] opacity-75"
          >
            <span className="pointer-events-none inline-block h-4 w-4 rounded-full bg-[var(--text-primary)] translate-x-[22px]" />
          </span>
        </div>

        {/* Optional Analytics */}
        <div className="cs-subcard rounded-2xl p-4 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Métricas e Analytics (opcionais)
              </p>
              <span
                className={[
                  "rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors",
                  analyticsEnabled
                    ? "border-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]"
                    : "border-[#E4E6EF] bg-black/[0.03] text-[var(--text-secondary)] dark:border-white/[0.10] dark:bg-white/[0.04]",
                ].join(" ")}
              >
                {analyticsEnabled ? "Ativado" : "Desativado"}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Métricas agregadas de desempenho para melhorar o Creative Study.
              Nenhum script de telemetria é carregado sem sua autorização.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={analyticsEnabled}
            aria-label="Ativar ou desativar métricas e analytics opcionais"
            onClick={() => setAnalyticsEnabled((prev) => !prev)}
            className={[
              "mt-0.5 relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 cursor-pointer",
              analyticsEnabled
                ? "border-slate-900/[0.16] bg-slate-900/[0.16] dark:border-white/[0.22] dark:bg-white/[0.22]"
                : "border-[#E4E6EF] bg-black/[0.06] dark:border-white/[0.12] dark:bg-white/[0.06]",
            ].join(" ")}
          >
            <span
              className={[
                "pointer-events-none inline-block h-4 w-4 rounded-full transition-transform duration-200",
                analyticsEnabled
                  ? "bg-[var(--accent-lime-fill)] translate-x-[22px]"
                  : "bg-slate-500 dark:bg-zinc-400 translate-x-[3px]",
              ].join(" ")}
            />
          </button>
        </div>
      </div>

      <div
        className={[
          "flex flex-col sm:flex-row sm:items-center gap-3 pt-4 border-t border-[#E4E6EF] dark:border-white/[0.08]",
          isCookiesPage ? "sm:justify-end" : "sm:justify-between",
        ].join(" ")}
      >
        {!isCookiesPage && (
          <Link
            href="/cookies"
            onClick={closePreferences}
            className="text-xs font-display font-medium text-[var(--text-secondary)] underline underline-offset-4 hover:text-[var(--text-primary)] whitespace-nowrap"
          >
            Política de Cookies
          </Link>
        )}

        <div className="flex items-center justify-end gap-2 shrink-0 whitespace-nowrap">
          <button
            type="button"
            onClick={acceptEssentialOnly}
            className="rounded-full border border-[#E4E6EF] bg-black/[0.03] hover:bg-black/[0.06] dark:border-white/[0.12] dark:bg-white/[0.04] dark:hover:bg-white/[0.08] px-4 py-2 font-display text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap"
          >
            Apenas essenciais
          </button>
          <button
            type="button"
            onClick={() => saveCustomConsent(analyticsEnabled)}
            className="rounded-full bg-[#BEF264] hover:bg-[#D9F99D] px-4 py-2 font-display text-xs font-semibold text-[#050507] shadow-none transition-colors cursor-pointer whitespace-nowrap"
          >
            Salvar preferências
          </button>
        </div>
      </div>
    </div>
  );
}

export function CookieConsentBanner() {
  const pathname = usePathname();
  const {
    hasMadeChoice,
    isPreferencesOpen,
    acceptAll,
    acceptEssentialOnly,
    openPreferences,
    closePreferences,
  } = useCookieConsent();

  const isCookiesPage = pathname === "/cookies";
  const showBanner = !hasMadeChoice && !isPreferencesOpen;

  return (
    <>
      <AnimatePresence>
        {showBanner && (
          <motion.aside
            role="region"
            aria-label="Aviso de cookies e privacidade"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-[420px] z-[55] rounded-2xl border border-[#E4E6EF] dark:border-white/[0.10] bg-white/95 dark:bg-[#0B0D14]/95 backdrop-blur-xl p-4 shadow-xl"
          >
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]">
                <Cookie className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-1">
                <p className="font-display text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <span>Privacidade e cookies</span>
                  <ShieldCheck
                    className="h-3.5 w-3.5 text-[var(--accent-lime-text)]"
                    aria-hidden="true"
                  />
                </p>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  Usamos armazenamento essencial para sua rotina de estudos e
                  tema. Você pode aceitar tudo, manter apenas o essencial ou
                  personalizar.
                  {!isCookiesPage && (
                    <>
                      {" "}
                      <Link
                        href="/cookies"
                        className="underline underline-offset-2 text-[var(--text-primary)] hover:text-[var(--accent-lime-text)]"
                      >
                        Saiba mais
                      </Link>
                      .
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={acceptAll}
                className="flex-1 sm:flex-none rounded-full bg-[#BEF264] hover:bg-[#D9F99D] px-3.5 py-1.5 font-display text-xs font-semibold text-[#050507] shadow-none transition-colors cursor-pointer whitespace-nowrap"
              >
                Aceitar todos
              </button>
              <button
                type="button"
                onClick={acceptEssentialOnly}
                className="flex-1 sm:flex-none rounded-full border border-[#E4E6EF] bg-black/[0.03] hover:bg-black/[0.06] dark:border-white/[0.12] dark:bg-white/[0.04] dark:hover:bg-white/[0.08] px-3.5 py-1.5 font-display text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap"
              >
                Apenas essenciais
              </button>
              <button
                type="button"
                onClick={openPreferences}
                className="rounded-full px-2.5 py-1.5 font-display text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap"
              >
                Personalizar
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <GlassModal
        open={isPreferencesOpen}
        onClose={closePreferences}
        title="Preferências de cookies"
        description="Gerencie seu consentimento de privacidade no Creative Study."
        maxWidthClass="max-w-xl"
      >
        {isPreferencesOpen && (
          <CookiePreferencesModalContent isCookiesPage={isCookiesPage} />
        )}
      </GlassModal>
    </>
  );
}
