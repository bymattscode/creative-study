"use client";

import React, { useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  ArrowDownRight,
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  Moon,
  RotateCw,
  SlidersHorizontal,
  Sun,
  Timer,
  Volume2,
} from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { useCookieConsent } from "@/context/CookieConsentContext";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { GlassCard } from "@/components/ui/GlassCard";
import { FluidSilkBackdrop } from "@/components/landing/FluidSilkBackdrop";
import { HeroSpotlightCard } from "@/components/landing/HeroSpotlightCard";
import { InteractiveSandbox } from "@/components/landing/InteractiveSandbox";
import {
  GlobalScrollProgress,
  ScrollCardReveal,
  ScrollHeadingReveal,
  ScrollStageReveal,
} from "@/components/landing/ScrollChoreography";

export interface LandingPageProps {
  onOpenAuth: (mode: "login" | "signup") => void;
}

const NAV_LINKS = [
  { href: "#simulador", label: "Simulador" },
  { href: "#modulos", label: "Módulos" },
  { href: "#recursos", label: "Recursos" },
] as const;

const MARQUEE_WORDS = [
  "Cronograma",
  "Matérias",
  "Revisão 1/7/30d",
  "Provas & Metas",
  "Estúdio",
  "Constância",
  "100% Gratuito",
] as const;

const HOW_IT_WORKS_STEPS = [
  {
    number: "01",
    title: "Cadastre matérias e dificuldade",
    description:
      "Defina o nível de dificuldade de cada disciplina (de Muito Fácil a Muito Difícil) e registre datas de provas ou trabalhos.",
    icon: BookOpen,
    preview: [
      { label: "Cálculo II", meta: "Muito Difícil · Peso 5", color: "#8B5CF6" },
      { label: "Estruturas de Dados", meta: "Difícil · Peso 4", color: "#38BDF8" },
      { label: "Direito Const.", meta: "+2 Prova em 5d", color: "var(--accent-lime-fill)" },
    ],
  },
  {
    number: "02",
    title: "Defina suas horas livres",
    description:
      "Escolha os dias da semana em que estuda e ajuste sua disponibilidade real em intervalos de 30 minutos.",
    icon: SlidersHorizontal,
    preview: [
      { label: "Seg a Sex", meta: "3h 00m por dia", color: "var(--accent-lime-fill)" },
      { label: "Sábado", meta: "3h 30m de revisão", color: "#38BDF8" },
      { label: "Domingo", meta: "Descanso programado", color: "#8B5CF6" },
    ],
  },
  {
    number: "03",
    title: "Gere o cronograma automático",
    description:
      "Com 1 clique o motor intercala teoria, questões e revisões espaçadas 1/7/30 dias respeitando cada peso e preservando blocos concluídos.",
    icon: CalendarDays,
    preview: [
      { label: "Teoria + Questões", meta: "Intercalados por peso", color: "var(--accent-lime-fill)" },
      { label: "Revisões 1/7/30d", meta: "Inseridas no dia certo", color: "#38BDF8" },
      { label: "Provas em 7 dias", meta: "Prioridade +2 automática", color: "#FB7185" },
    ],
  },
] as const;

const MINI_HEATMAP_LEVELS = [
  2, 1, 3, 2, 0, 2, 3, 3, 1, 2, 3, 2, 1, 3, 1, 3, 2, 2, 3, 1, 2, 0, 2, 3, 2, 3,
  3, 2,
] as const;

function subscribeDesktopMedia(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia("(min-width: 1024px)");
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getDesktopSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(min-width: 1024px)").matches;
}

export function LandingPage({ onOpenAuth }: LandingPageProps) {
  const { toggleTheme } = useTheme();
  const { openPreferences } = useCookieConsent();
  const heroRef = useRef<HTMLElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const isDesktop = useSyncExternalStore(
    subscribeDesktopMedia,
    getDesktopSnapshot,
    () => false
  );

  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  // Desktop-only lateral split scroll motion (zero horizontal overflow on mobile)
  const rightCardX = useTransform(heroScrollProgress, [0, 1], [0, 140]);
  const rightCardRotate = useTransform(heroScrollProgress, [0, 1], [0, 2]);
  const rightCardOpacity = useTransform(heroScrollProgress, [0, 1], [1, 0.25]);

  const leftCopyX = useTransform(heroScrollProgress, [0, 1], [0, -40]);
  const leftCopyOpacity = useTransform(heroScrollProgress, [0, 1], [1, 0.4]);

  const enableHeroLateral = isDesktop && !prefersReducedMotion;

  const handleScrollToSimulator = () => {
    const el = document.getElementById("simulador");
    if (el) {
      el.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "start",
      });
    }
  };

  return (
    <div className="relative z-10 min-h-dvh flex flex-col overflow-x-clip">
      {/* Global 2px Neon-Lime Scroll Progress Bar */}
      <GlobalScrollProgress />

      {/* Floating Translucent Navbar */}
      <header className="fixed top-0 inset-x-0 z-40 pointer-events-none px-4 sm:px-6 pt-[calc(0.75rem+env(safe-area-inset-top))] sm:pt-[calc(1rem+env(safe-area-inset-top))]">
        <div className="mx-auto w-full max-w-6xl">
          <div className="pointer-events-auto w-full h-[54px] flex items-center justify-between gap-2 sm:gap-3 rounded-full bg-white/75 dark:bg-[#0B0B10]/72 backdrop-blur-2xl backdrop-saturate-150 border border-black/[0.08] dark:border-white/[0.1] px-3 sm:px-4">
            <a
              href="#"
              aria-label="Creative Study início"
              className="shrink-0 rounded-full"
            >
              <BrandLogo className="hidden sm:inline-flex" />
              <BrandLogo compact className="inline-flex sm:hidden" />
            </a>

            <nav
              aria-label="Seções da página"
              className="hidden md:flex items-center gap-1"
            >
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="rounded-full px-3.5 py-1.5 font-display text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                >
                  {link.label}
                </a>
              ))}
            </nav>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Alternar modo claro e escuro"
                className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-[var(--border-glass)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <Sun className="hidden h-4 w-4 dark:block" aria-hidden="true" />
                <Moon className="block h-4 w-4 dark:hidden" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onOpenAuth("login")}
                className="rounded-full px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm font-display font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-hover)] cursor-pointer whitespace-nowrap"
              >
                Entrar
              </button>

              <button
                type="button"
                onClick={() => onOpenAuth("signup")}
                className="rounded-full border border-black/10 bg-[#B8FF00] hover:bg-[#c5ff29] px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-display font-semibold text-[#09090B] shadow-none transition-colors active:scale-[0.98] cursor-pointer whitespace-nowrap"
              >
                <span className="sm:hidden">Começar</span>
                <span className="hidden sm:inline">Começar gratuitamente</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full">
        {/* Section 1: Editorial Hero with Lateral Split Scroll */}
        <section
          ref={heroRef}
          className="relative overflow-x-clip pt-[calc(6rem+env(safe-area-inset-top))] sm:pt-[calc(7rem+env(safe-area-inset-top))] pb-10 sm:pb-14"
        >
          <FluidSilkBackdrop variant="hero" className="opacity-70" />

          <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-8 lg:gap-12 items-center">
              {/* Left Editorial Copy */}
              <motion.div
                style={
                  enableHeroLateral
                    ? { x: leftCopyX, opacity: leftCopyOpacity }
                    : undefined
                }
                className="text-left will-change-transform"
              >
                <motion.div
                  initial={
                    prefersReducedMotion
                      ? false
                      : { opacity: 0.2, y: 18, scale: 0.985 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0.01 }
                      : { duration: 0.42, ease: [0.22, 1, 0.36, 1] }
                  }
                >
                  <p className="text-xs font-display font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                    CREATIVE STUDY · 100% GRATUITO
                  </p>

                  <h1 className="mt-3.5 font-display text-4xl sm:text-5xl lg:text-[56px] font-medium tracking-[-0.035em] leading-[1.04] text-[var(--text-primary)]">
                    Pare de adivinhar
                    <br />
                    <span className="italic font-normal text-[var(--accent-lime-text)]">
                      o que estudar.
                    </span>
                  </h1>

                  <p className="mt-5 max-w-xl text-sm sm:text-base leading-relaxed text-[var(--text-secondary)]">
                    Cronograma semanal automático ponderado por dificuldade,
                    revisões espaçadas 1/7/30 dias, Estúdio Pomodoro com
                    registro automático, Gráfico Radar de matérias e Constância
                    Mensal com histórico em uma interface limpa e 100% gratuita.
                  </p>

                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenAuth("signup")}
                      className="inline-flex items-center justify-center gap-2 rounded-full border border-black/10 bg-[#B8FF00] hover:bg-[#c5ff29] active:scale-[0.99] px-6 py-3 font-display text-sm font-semibold text-[#09090B] shadow-none transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Começar gratuitamente</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={handleScrollToSimulator}
                      className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface-glass)] hover:bg-[var(--surface-hover)] backdrop-blur-xl px-5 py-3 font-display text-sm font-semibold text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Explorar simulador</span>
                      <ArrowDownRight
                        className="h-4 w-4 text-[var(--text-secondary)]"
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </motion.div>
              </motion.div>

              {/* Right Auto-Cycling Floating Spotlight Showcase */}
              <motion.div
                style={
                  enableHeroLateral
                    ? {
                        x: rightCardX,
                        rotate: rightCardRotate,
                        opacity: rightCardOpacity,
                      }
                    : undefined
                }
                className="will-change-transform"
              >
                <motion.div
                  initial={
                    prefersReducedMotion
                      ? false
                      : { opacity: 0.2, y: 20, scale: 0.98 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0.01 }
                      : {
                          duration: 0.45,
                          delay: 0.06,
                          ease: [0.22, 1, 0.36, 1],
                        }
                  }
                >
                  <HeroSpotlightCard />
                </motion.div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Seamless 60fps Infinite Marquee */}
        <ScrollCardReveal>
          <div
            aria-label="Módulos do Creative Study"
            className="cl-marquee relative border-y border-black/[0.08] dark:border-white/[0.08] bg-white/55 dark:bg-[#0B0B10]/55 backdrop-blur-md py-3.5 overflow-hidden"
          >
            <div className="cl-marquee-track items-center">
              {[0, 1].map((dupIdx) => (
                <div
                  key={dupIdx}
                  aria-hidden={dupIdx === 1 ? "true" : undefined}
                  className="flex items-center shrink-0"
                >
                  {[0, 1].map((repeatIdx) =>
                    MARQUEE_WORDS.map((word) => (
                      <span
                        key={`${dupIdx}-${repeatIdx}-${word}`}
                        className="inline-flex items-center gap-6 sm:gap-8 px-3 sm:px-4 font-display text-xs sm:text-sm font-medium uppercase tracking-[0.2em] text-[var(--text-secondary)] whitespace-nowrap"
                      >
                        <span>{word}</span>
                        <span
                          aria-hidden="true"
                          className="h-1 w-1 rounded-full bg-[var(--accent-lime-fill)]"
                        />
                      </span>
                    ))
                  )}
                </div>
              ))}
            </div>
          </div>
        </ScrollCardReveal>

        {/* Main Content Container */}
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          {/* Section 2: Real 100% In-Memory Interactive Sandbox */}
          <section
            id="simulador"
            className="scroll-mt-24 mt-14 sm:mt-18 text-left"
          >
            <ScrollHeadingReveal className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 sm:mb-7">
              <div className="max-w-2xl">
                <p className="text-xs font-display font-semibold uppercase tracking-[0.14em] text-[var(--accent-lime-text)]">
                  Simulador ao vivo
                </p>
                <h2 className="mt-2 font-display text-2xl sm:text-4xl font-medium tracking-[-0.03em] leading-[1.12] text-[var(--text-primary)]">
                  Teste agora,{" "}
                  <span className="italic font-normal text-[var(--accent-lime-text)]">
                    sem criar conta.
                  </span>
                </h2>
              </div>
              <p className="max-w-sm text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]">
                Navegue pelos 5 módulos reais, gere seu cronograma semanal,
                marque blocos concluídos e teste o Estúdio Pomodoro em memória.
              </p>
            </ScrollHeadingReveal>

            <ScrollStageReveal>
              <InteractiveSandbox onOpenAuth={onOpenAuth} />
            </ScrollStageReveal>
          </section>

          {/* Section 3: Como funciona em 3 passos */}
          <section
            id="modulos"
            className="scroll-mt-24 mt-16 sm:mt-20 text-left"
          >
            <ScrollHeadingReveal className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7 sm:mb-8">
              <div className="max-w-2xl">
                <p className="text-xs font-display font-semibold uppercase tracking-[0.14em] text-[var(--accent-lime-text)]">
                  Fluxo sem atrito
                </p>
                <h2 className="mt-2 font-display text-2xl sm:text-4xl font-medium tracking-[-0.03em] leading-[1.12] text-[var(--text-primary)]">
                  Como funciona em{" "}
                  <span className="italic font-normal text-[var(--accent-lime-text)]">
                    3 passos.
                  </span>
                </h2>
              </div>
              <p className="max-w-sm text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]">
                Em menos de dois minutos você sai de uma lista solta de matérias
                para uma semana equilibrada e executável.
              </p>
            </ScrollHeadingReveal>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {HOW_IT_WORKS_STEPS.map((step, idx) => {
                const Icon = step.icon;
                return (
                  <ScrollCardReveal key={step.number} index={idx} className="h-full">
                    <GlassCard
                      interactive
                      padding="md"
                      className="h-full flex flex-col justify-between gap-5"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="cs-subcard inline-flex h-10 w-10 items-center justify-center rounded-2xl text-[var(--text-primary)]">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <span className="tabular-nums rounded-full border border-[#E4E6EF] bg-black/[0.025] px-2.5 py-0.5 text-xs font-display font-semibold text-[var(--text-muted)] dark:border-white/[0.10] dark:bg-white/[0.04]">
                            Passo {step.number}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <h3 className="font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
                            {step.title}
                          </h3>
                          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                            {step.description}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        {step.preview.map((item) => (
                          <div
                            key={item.label}
                            className="cs-subcard flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
                          >
                            <span className="inline-flex min-w-0 items-center gap-2 font-medium text-[var(--text-primary)]">
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: item.color }}
                                aria-hidden="true"
                              />
                              <span className="truncate">{item.label}</span>
                            </span>
                            <span className="shrink-0 text-[11px] text-[var(--text-muted)] tabular-nums">
                              {item.meta}
                            </span>
                          </div>
                        ))}
                      </div>
                    </GlassCard>
                  </ScrollCardReveal>
                );
              })}
            </div>
          </section>

          {/* Section 4: 4-Pillar Bento Grid */}
          <section
            id="recursos"
            className="scroll-mt-24 mt-16 sm:mt-20 text-left"
          >
            <ScrollHeadingReveal className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7 sm:mb-8">
              <div className="max-w-2xl">
                <p className="text-xs font-display font-semibold uppercase tracking-[0.14em] text-[var(--accent-lime-text)]">
                  Os 4 pilares
                </p>
                <h2 className="mt-2 font-display text-2xl sm:text-4xl font-medium tracking-[-0.03em] leading-[1.12] text-[var(--text-primary)]">
                  Foco, revisão e{" "}
                  <span className="italic font-normal text-[var(--accent-lime-text)]">
                    constância real.
                  </span>
                </h2>
              </div>
              <p className="max-w-sm text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]">
                Cada módulo conversa com os outros: o que você estuda no Estúdio
                atualiza automaticamente seu cronograma, revisões e gráficos.
              </p>
            </ScrollHeadingReveal>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Pillar 1: Cronograma Inteligente */}
              <ScrollCardReveal index={0} className="h-full">
                <GlassCard
                  interactive
                  padding="md"
                  className="h-full flex flex-col justify-between gap-5"
                >
                  <div className="space-y-2.5">
                    <span className="cs-subcard inline-flex h-10 w-10 items-center justify-center rounded-2xl text-[var(--text-primary)]">
                      <CalendarDays className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h3 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                      Cronograma Inteligente
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                      Gera sua grade pelo peso de dificuldade de cada
                      disciplina, soma prioridade automática para provas
                      próximas e preserva sua grade de aulas.
                    </p>
                  </div>

                  <div className="cs-subcard space-y-2 rounded-2xl p-3.5">
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>Distribuição gerada</span>
                      <span className="tabular-nums font-medium text-[var(--accent-lime-text)]">
                        18 blocos · 16h 30m
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { day: "Seg", blocks: "3 blocos", hours: "3h" },
                        { day: "Ter", blocks: "3 blocos", hours: "3h" },
                        { day: "Qua", blocks: "2 blocos", hours: "2h 30m" },
                      ].map((d) => (
                        <div
                          key={d.day}
                          className="rounded-xl border border-[#E4E6EF] bg-black/[0.02] px-2.5 py-2 dark:border-white/[0.07] dark:bg-white/[0.025]"
                        >
                          <p className="text-xs font-semibold text-[var(--text-primary)]">
                            {d.day}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                            {d.blocks} · {d.hours}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </GlassCard>
              </ScrollCardReveal>

              {/* Pillar 2: Estúdio Pomodoro com registro automático */}
              <ScrollCardReveal index={1} className="h-full">
                <GlassCard
                  interactive
                  padding="md"
                  className="h-full flex flex-col justify-between gap-5"
                >
                  <div className="space-y-2.5">
                    <span className="cs-subcard inline-flex h-10 w-10 items-center justify-center rounded-2xl text-[var(--text-primary)]">
                      <Timer className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h3 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                      Estúdio Pomodoro com registro automático
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                      Timer limpo com pausas configuráveis, modo Deep Study e
                      sons ambiente gerados por Web Audio. Concluiu o bloco, o
                      tempo líquido já entra no histórico.
                    </p>
                  </div>

                  <div className="cs-subcard flex items-center justify-between gap-3 rounded-2xl p-3.5">
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-[var(--text-muted)]">
                        Cálculo II · Teoria
                      </p>
                      <p className="tabular-nums font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                        24:18
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-black/[0.03] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] dark:border-white/[0.09] dark:bg-white/[0.04]">
                        <Volume2 className="h-3 w-3" aria-hidden="true" />
                        <span>Ruído Marrom</span>
                      </span>
                      <span className="text-[11px] text-[var(--accent-lime-text)]">
                        Salva ao concluir
                      </span>
                    </div>
                  </div>
                </GlassCard>
              </ScrollCardReveal>

              {/* Pillar 3: Revisão Espaçada 1/7/30 dias */}
              <ScrollCardReveal index={2} className="h-full">
                <GlassCard
                  interactive
                  padding="md"
                  className="h-full flex flex-col justify-between gap-5"
                >
                  <div className="space-y-2.5">
                    <span className="cs-subcard inline-flex h-10 w-10 items-center justify-center rounded-2xl text-[var(--text-primary)]">
                      <RotateCw className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h3 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                      Revisão Espaçada 1/7/30 dias
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                      Conclua um tópico em Matérias e ele entra automaticamente
                      no ciclo de 1, 7 e 30 dias. Cada revisão volta para sua
                      semana no dia certo para fixar o conteúdo até a prova.
                    </p>
                  </div>

                  <div className="cs-subcard space-y-2 rounded-2xl p-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(["D+1", "D+7", "D+30"] as const).map((cycle, idx) => (
                        <span
                          key={cycle}
                          className={[
                            "tabular-nums rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                            idx === 1
                              ? "border-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]"
                              : "border-[#E4E6EF] text-[var(--text-secondary)] dark:border-white/[0.10]",
                          ].join(" ")}
                        >
                          {cycle}
                        </span>
                      ))}
                      <span className="ml-auto text-[11px] text-[var(--text-muted)]">
                        Ciclo automático
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Integrais por substituição agendada para D+7 e inserida
                      automaticamente no seu cronograma semanal.
                    </p>
                  </div>
                </GlassCard>
              </ScrollCardReveal>

              {/* Pillar 4: Desempenho & Constância */}
              <ScrollCardReveal index={3} className="h-full">
                <GlassCard
                  interactive
                  padding="md"
                  className="h-full flex flex-col justify-between gap-5"
                >
                  <div className="space-y-2.5">
                    <span className="cs-subcard inline-flex h-10 w-10 items-center justify-center rounded-2xl text-[var(--text-primary)]">
                      <BarChart3 className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h3 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                      Desempenho & Constância
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                      Equilibre seu esforço com o Gráfico Radar de matérias,
                      acompanhe sua taxa de acerto em questões e visualize sua
                      Constância Mensal com histórico detalhado dia a dia.
                    </p>
                  </div>

                  <div className="cs-subcard space-y-2.5 rounded-2xl p-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--text-muted)]">
                        Constância Mensal · Taxa de acerto
                      </span>
                      <span className="tabular-nums font-semibold text-[var(--accent-lime-text)]">
                        84% (168 / 200)
                      </span>
                    </div>
                    <div
                      className="grid grid-cols-[repeat(14,minmax(0,1fr))] gap-1"
                      aria-hidden="true"
                    >
                      {MINI_HEATMAP_LEVELS.map((level, i) => (
                        <span
                          key={i}
                          className={[
                            "h-2.5 rounded-[3px]",
                            level === 0
                              ? "bg-black/[0.06] dark:bg-white/[0.06]"
                              : level === 1
                                ? "bg-lime-200 dark:bg-[#B8FF00]/30"
                                : level === 2
                                  ? "bg-lime-400 dark:bg-[#B8FF00]/60"
                                  : "bg-[#65A30D] dark:bg-[#B8FF00]",
                          ].join(" ")}
                        />
                      ))}
                    </div>
                  </div>
                </GlassCard>
              </ScrollCardReveal>
            </div>
          </section>

          {/* Section 5: Final CTA over Fluid Silk Backdrop */}
          <section className="mt-16 sm:mt-20 mb-14 sm:mb-16">
            <ScrollCardReveal>
              <div className="relative overflow-hidden rounded-3xl border border-black/[0.08] dark:border-white/[0.1] bg-white/80 dark:bg-[#0B0B10]/80 backdrop-blur-xl px-6 py-10 sm:px-10 sm:py-12">
                <FluidSilkBackdrop variant="cta" />

                <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-8 text-left">
                  <ScrollHeadingReveal className="max-w-xl">
                    <p className="text-xs font-display font-semibold uppercase tracking-[0.14em] text-[var(--accent-lime-text)]">
                      Comece hoje
                    </p>
                    <h2 className="mt-2.5 font-display text-3xl sm:text-4xl lg:text-[44px] font-medium tracking-[-0.03em] leading-[1.08] text-[var(--text-primary)]">
                      100% gratuito,{" "}
                      <span className="italic font-normal text-[var(--accent-lime-text)]">
                        sem pegadinhas.
                      </span>
                    </h2>
                    <p className="mt-3 text-sm sm:text-base leading-relaxed text-[var(--text-secondary)]">
                      Sem limite de matérias e com todos os recursos liberados
                      desde o primeiro acesso. Crie sua conta gratuita com
                      Google ou e-mail para sincronizar seus estudos na nuvem e
                      exportar em JSON quando quiser.
                    </p>
                  </ScrollHeadingReveal>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenAuth("signup")}
                      className="inline-flex items-center justify-center gap-2 rounded-full border border-black/10 bg-[#B8FF00] hover:bg-[#c5ff29] active:scale-[0.99] px-6 py-3 font-display text-sm font-semibold text-[#09090B] shadow-none transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Começar gratuitamente</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenAuth("login")}
                      className="inline-flex items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface-glass-strong)] hover:bg-[var(--surface-hover)] px-6 py-3 font-display text-sm font-semibold text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Entrar
                    </button>
                  </div>
                </div>
              </div>
            </ScrollCardReveal>
          </section>
        </div>
      </main>

      {/* Clean Minimal Editorial Footer */}
      <footer className="border-t border-black/[0.08] dark:border-white/[0.08] py-8">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2">
              <BrandLogo />
              <p className="text-xs text-[var(--text-muted)]">
                © 2026 Creative Study. Planejamento de estudos automático e 100%
                gratuito.
              </p>
            </div>

            <nav
              aria-label="Links do rodapé"
              className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-display font-medium text-[var(--text-secondary)]"
            >
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="transition-colors hover:text-[var(--text-primary)]"
                >
                  {link.label}
                </a>
              ))}
              <Link
                href="/privacidade"
                className="transition-colors hover:text-[var(--text-primary)]"
              >
                Privacidade
              </Link>
              <Link
                href="/termos"
                className="transition-colors hover:text-[var(--text-primary)]"
              >
                Termos de Uso
              </Link>
              <Link
                href="/cookies"
                className="transition-colors hover:text-[var(--text-primary)]"
              >
                Cookies
              </Link>
              <button
                type="button"
                onClick={openPreferences}
                className="transition-colors hover:text-[var(--text-primary)] cursor-pointer"
              >
                Preferências de cookies
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth("login")}
                className="transition-colors hover:text-[var(--text-primary)] cursor-pointer"
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth("signup")}
                className="font-semibold text-[var(--accent-lime-text)] transition-opacity hover:opacity-85 cursor-pointer"
              >
                Criar conta
              </button>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
