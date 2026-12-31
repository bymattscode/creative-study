"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Flame,
  Moon,
  Play,
  Sun,
} from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { GlassCard } from "@/components/ui/GlassCard";
import { FluidSilkBackdrop } from "@/components/landing/FluidSilkBackdrop";
import { InteractiveSandbox } from "@/components/landing/InteractiveSandbox";
import { LandingBentoGrid } from "@/components/landing/LandingBentoGrid";

const HERO_BLOCKS = [
  {
    subject: "Cálculo II",
    tag: "Teoria",
    duration: "50 min",
    color: "#8B5CF6",
    done: true,
  },
  {
    subject: "Direito Constitucional",
    tag: "Revisão",
    duration: "30 min",
    color: "#38BDF8",
    done: true,
  },
  {
    subject: "Física Moderna",
    tag: "Questões",
    duration: "45 min",
    color: "#A3E635",
    done: false,
  },
];

export function LandingPage() {
  const { toggleTheme } = useTheme();

  const scrollToSimulator = () => {
    const el = document.getElementById("simulador");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="relative min-h-dvh flex flex-col">
      {/* Floating frosted navbar */}
      <header className="sticky top-3 z-40 mx-auto w-full max-w-6xl px-3 sm:px-4">
        <div
          className="glass-surface flex h-[54px] items-center justify-between gap-2 rounded-full border border-black/[0.08] px-3 sm:px-4 dark:border-white/[0.08]"
          style={{ boxShadow: "var(--shadow-nav)" }}
        >
          <Link
            href="/"
            aria-label="Creative Study"
            className="inline-flex shrink-0 items-center rounded-full px-1 py-1 transition-opacity hover:opacity-85"
          >
            <BrandLogo className="hidden sm:inline-flex" />
            <BrandLogo compact className="inline-flex sm:hidden" />
          </Link>

          <nav
            aria-label="Navegação da página"
            className="hidden items-center gap-1 md:flex"
          >
            <a
              href="#simulador"
              className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.06]"
            >
              Simulador
            </a>
            <a
              href="#recursos"
              className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.06]"
            >
              Recursos
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Alternar tema claro e escuro"
              title="Alternar tema"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/[0.08] bg-black/[0.03] text-[var(--text-secondary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--text-primary)] dark:border-white/[0.09] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
            >
              <Sun className="hidden h-4 w-4 dark:block" aria-hidden="true" />
              <Moon className="block h-4 w-4 dark:hidden" aria-hidden="true" />
            </button>

            <Link
              href="/app"
              className="hidden rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.06] sm:inline-flex"
            >
              Entrar
            </Link>

            <Link
              href="/app"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#BEF264] px-4 text-[13px] font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a]"
            >
              <span>Começar grátis</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Editorial Hero */}
        <section className="relative overflow-hidden">
          <FluidSilkBackdrop />

          <div className="mx-auto w-full max-w-6xl px-4 pb-14 pt-12 sm:px-6 sm:pb-20 sm:pt-20">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-10">
              {/* Left editorial column */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-6 lg:col-span-7"
              >
                <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-[var(--surface-glass)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] backdrop-blur-xl dark:border-white/[0.09]">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[var(--accent-lime-fill)]"
                    aria-hidden="true"
                  />
                  <span>Creative Study · 100% gratuito</span>
                </div>

                <h1 className="font-display text-4xl font-semibold leading-[1.06] tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-[54px]">
                  Organize seus estudos com clareza.
                </h1>

                <p className="max-w-xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
                  Painel diário, cronograma semanal, matérias por tópico,
                  revisões espaçadas, flashcards, estúdio Pomodoro e mapa anual
                  de consistência. Tudo integrado em uma interface limpa, sem
                  limites e 100% gratuita.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href="/app"
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-[#BEF264] px-6 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a]"
                  >
                    <span>Começar grátis</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>

                  <button
                    type="button"
                    onClick={scrollToSimulator}
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface-glass)] px-5 text-sm font-medium text-[var(--text-primary)] backdrop-blur-xl transition-colors hover:bg-[var(--surface-hover)]"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Testar simulador</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Check
                      className="h-3.5 w-3.5 text-[var(--accent-lime-text)]"
                      aria-hidden="true"
                    />
                    <span>Sem cadastro obrigatório</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check
                      className="h-3.5 w-3.5 text-[var(--accent-lime-text)]"
                      aria-hidden="true"
                    />
                    <span>6 módulos liberados</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check
                      className="h-3.5 w-3.5 text-[var(--accent-lime-text)]"
                      aria-hidden="true"
                    />
                    <span>Backup JSON local</span>
                  </span>
                </div>
              </motion.div>

              {/* Right floating study summary preview */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.42,
                  delay: 0.08,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="lg:col-span-5"
              >
                <GlassCard padding="md" className="space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-[var(--text-muted)]">
                        Resumo de hoje
                      </p>
                      <p className="mt-0.5 font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                        Ritmo da semana
                      </p>
                    </div>

                    <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-black/[0.03] px-3 py-1 text-xs font-medium text-[var(--text-primary)] dark:border-white/[0.09] dark:bg-white/[0.04]">
                      <Flame
                        className="h-3.5 w-3.5 text-[var(--accent-lime-text)]"
                        aria-hidden="true"
                      />
                      <span className="tabular-nums">12 dias</span>
                    </span>
                  </div>

                  {/* Weekly net hours progress */}
                  <div className="space-y-2 rounded-2xl border border-black/[0.07] bg-black/[0.02] p-3.5 dark:border-white/[0.07] dark:bg-white/[0.025]">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Horas líquidas na semana</span>
                      </span>
                      <span className="tabular-nums text-xs font-semibold text-[var(--text-primary)]">
                        14h 20m / 18h
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/[0.07]">
                      <div
                        className="h-full rounded-full bg-[var(--accent-lime-fill)]"
                        style={{ width: "79%" }}
                      />
                    </div>
                  </div>

                  {/* Today's focus blocks */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>Blocos planejados</span>
                      <span className="tabular-nums">2 de 3 concluídos</span>
                    </div>

                    <div className="space-y-2">
                      {HERO_BLOCKS.map((block) => (
                        <div
                          key={block.subject}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-black/[0.07] bg-black/[0.02] px-3.5 py-2.5 dark:border-white/[0.07] dark:bg-white/[0.025]"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: block.color }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <p
                                className={[
                                  "truncate text-xs font-medium",
                                  block.done
                                    ? "line-through text-[var(--text-muted)]"
                                    : "text-[var(--text-primary)]",
                                ].join(" ")}
                              >
                                {block.subject}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)]">
                                {block.tag} · {block.duration}
                              </p>
                            </div>
                          </div>

                          <span
                            className={[
                              "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                              block.done
                                ? "border-transparent bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]"
                                : "border-black/[0.12] dark:border-white/[0.14]",
                            ].join(" ")}
                            aria-hidden="true"
                          >
                            {block.done && <Check className="h-3 w-3" />}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </GlassCard>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Interactive Simulator Section */}
        <section
          id="simulador"
          className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16"
        >
          <div className="mb-7 max-w-2xl space-y-2 sm:mb-9">
            <p className="text-xs font-medium text-[var(--accent-lime-text)]">
              Teste ao vivo
            </p>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Experimente o espaço real antes de começar.
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              Navegue pelos 6 módulos, marque blocos concluídos, pratique
              flashcards e rode o Pomodoro diretamente aqui. Tudo roda em
              memória sem alterar seus dados pessoais.
            </p>
          </div>

          <InteractiveSandbox />
        </section>

        {/* Features Bento Grid */}
        <LandingBentoGrid />

        {/* Closing Editorial CTA */}
        <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <GlassCard padding="lg" className="relative overflow-hidden">
            <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div className="max-w-xl space-y-2">
                <h2 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                  Comece agora, sem cadastro obrigatório e 100% gratuito.
                </h2>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                  Abra seu painel em segundos. Seu progresso fica salvo no
                  navegador com exportação e importação em JSON a qualquer hora.
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <Link
                  href="/app"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-[#BEF264] px-6 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a]"
                >
                  <span>Abrir app grátis</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </GlassCard>
        </section>
      </main>

      {/* Minimal Editorial Footer */}
      <footer className="mx-auto w-full max-w-6xl border-t border-black/[0.08] px-4 py-8 dark:border-white/[0.08] sm:px-6">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
            <BrandLogo />
            <span className="text-xs text-[var(--text-muted)]">
              Organização de estudos clara e 100% gratuita.
            </span>
          </div>

          <nav
            aria-label="Links do rodapé"
            className="flex flex-wrap items-center gap-4 text-xs font-medium text-[var(--text-secondary)]"
          >
            <a
              href="#simulador"
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              Simulador
            </a>
            <a
              href="#recursos"
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              Recursos
            </a>
            <Link
              href="/app"
              className="inline-flex items-center gap-1 text-[var(--text-primary)] transition-opacity hover:opacity-80"
            >
              <span>Abrir aplicativo</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
