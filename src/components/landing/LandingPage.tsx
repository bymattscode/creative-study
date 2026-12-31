"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  Check,
  Clock,
  Flame,
  Moon,
  Play,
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
import { InteractiveSandbox } from "@/components/landing/InteractiveSandbox";

const HERO_BLOCKS = [
  {
    subject: "Cálculo II",
    tag: "Teoria",
    topic: "Integrais por partes",
    duration: "60 min",
    color: "#8B5CF6",
    done: true,
  },
  {
    subject: "Direito Constitucional",
    tag: "Revisão 7d",
    topic: "Controle de constitucionalidade",
    duration: "45 min",
    color: "#38BDF8",
    done: true,
  },
  {
    subject: "Física Moderna",
    tag: "Questões",
    topic: "Efeito fotoelétrico",
    duration: "45 min",
    color: "#A3E635",
    done: false,
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    number: "01",
    title: "Cadastre matérias e dificuldade",
    description:
      "Defina o nível de dificuldade de cada disciplina (de Muito Fácil a Muito Difícil) e registre datas de provas ou simulados.",
    icon: BookOpen,
    preview: [
      { label: "Cálculo II", meta: "Muito Difícil · peso 5", color: "#8B5CF6" },
      { label: "Física Moderna", meta: "Difícil · peso 4", color: "#A3E635" },
      { label: "Constitucional", meta: "Médio · prova em 5d", color: "#38BDF8" },
    ],
  },
  {
    number: "02",
    title: "Defina suas horas livres",
    description:
      "Escolha os dias da semana em que estuda e ajuste sua disponibilidade real em intervalos de 30 minutos.",
    icon: SlidersHorizontal,
    preview: [
      { label: "Seg a Sex", meta: "3h 00m por dia", color: "#A3E635" },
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
      { label: "Teoria + Questões", meta: "Intercalados por peso", color: "#A3E635" },
      { label: "Revisões 1/7/30d", meta: "Inseridas no dia certo", color: "#38BDF8" },
      { label: "Provas em 7 dias", meta: "Prioridade +2 automática", color: "#FB7185" },
    ],
  },
];

const RING_RADIUS = 26;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const RING_PROGRESS = 0.78;

export interface LandingPageProps {
  onEnterApp: () => void;
}

export function LandingPage({ onEnterApp }: LandingPageProps) {
  const { toggleTheme } = useTheme();
  const { openPreferences } = useCookieConsent();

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
          className="glass-surface flex h-[54px] items-center justify-between gap-2 rounded-full border border-[#E4E6EF] px-3 sm:px-4 dark:border-white/[0.10]"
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
              href="#como-funciona"
              className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.06]"
            >
              Como funciona
            </a>
            <a
              href="#recursos"
              className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.06]"
            >
              Recursos
            </a>
            <a
              href="#simulador"
              className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.06]"
            >
              Simulador
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Alternar tema claro e escuro"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E6EF] bg-black/[0.03] text-[var(--text-secondary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
            >
              <Sun className="hidden h-4 w-4 dark:block" aria-hidden="true" />
              <Moon className="block h-4 w-4 dark:hidden" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onEnterApp}
              className="hidden rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.06] sm:inline-flex cursor-pointer"
            >
              Entrar
            </button>

            <button
              type="button"
              onClick={onEnterApp}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#BEF264] px-4 text-[13px] font-semibold text-[#050507] shadow-none transition-colors hover:bg-[#D9F99D] cursor-pointer"
            >
              <span>Começar gratuitamente</span>
            </button>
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
                <div className="inline-flex items-center gap-2 rounded-full border border-[#E4E6EF] bg-[var(--surface-glass)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] backdrop-blur-xl dark:border-white/[0.10]">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[var(--accent-lime-fill)]"
                    aria-hidden="true"
                  />
                  <span>Creative Study · 100% gratuito</span>
                </div>

                <h1 className="font-display text-4xl font-semibold leading-[1.06] tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-[54px]">
                  <span className="block">
                    Pare de adivinhar o que estudar.
                  </span>
                  <span className="mt-1 block italic font-normal text-[var(--accent-lime-text)]">
                    Monte sua semana em 1 clique.
                  </span>
                </h1>

                <p className="max-w-xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
                  O motor automático calcula seu plano semanal pelo peso de
                  dificuldade de cada matéria, prioriza provas nos próximos 7
                  dias e encaixa revisões espaçadas de 1, 7 e 30 dias direto nas
                  suas horas livres.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onEnterApp}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-[#BEF264] px-6 text-sm font-semibold text-[#050507] shadow-none transition-colors hover:bg-[#D9F99D] cursor-pointer"
                  >
                    <span>Começar gratuitamente</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={scrollToSimulator}
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-[#E4E6EF] bg-[var(--surface-glass)] px-5 text-sm font-medium text-[var(--text-primary)] backdrop-blur-xl transition-colors hover:bg-[var(--surface-hover)] dark:border-white/[0.12]"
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
                    <span>5 módulos integrados</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check
                      className="h-3.5 w-3.5 text-[var(--accent-lime-text)]"
                      aria-hidden="true"
                    />
                    <span>Backup JSON e nuvem grátis</span>
                  </span>
                </div>
              </motion.div>

              {/* Right live preview card */}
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
                <GlassCard padding="md" className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-[var(--text-muted)]">
                        Hoje no painel
                      </p>
                      <p className="mt-0.5 font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                        Semana 4 em andamento
                      </p>
                    </div>

                    <span className="cs-subcard inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-[var(--text-primary)]">
                      <Flame
                        className="h-3.5 w-3.5 text-[var(--accent-lime-text)]"
                        aria-hidden="true"
                      />
                      <span className="tabular-nums">12 dias</span>
                    </span>
                  </div>

                  {/* Weekly progress ring subcard */}
                  <div className="cs-subcard flex items-center justify-between gap-4 rounded-2xl p-3.5">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                        <svg
                          viewBox="0 0 64 64"
                          className="h-16 w-16 -rotate-90"
                          aria-hidden="true"
                        >
                          <circle
                            cx="32"
                            cy="32"
                            r={RING_RADIUS}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="5"
                            className="text-black/[0.08] dark:text-white/[0.08]"
                          />
                          <circle
                            cx="32"
                            cy="32"
                            r={RING_RADIUS}
                            fill="none"
                            stroke="var(--accent-lime-fill)"
                            strokeWidth="5"
                            strokeLinecap="round"
                            strokeDasharray={RING_CIRCUMFERENCE}
                            strokeDashoffset={
                              RING_CIRCUMFERENCE * (1 - RING_PROGRESS)
                            }
                          />
                        </svg>
                        <span className="tabular-nums absolute text-xs font-semibold text-[var(--text-primary)]">
                          78%
                        </span>
                      </div>

                      <div className="min-w-0 space-y-0.5">
                        <p className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Meta semanal</span>
                        </p>
                        <p className="tabular-nums font-display text-base font-semibold text-[var(--text-primary)]">
                          14h 30m{" "}
                          <span className="text-xs font-normal text-[var(--text-muted)]">
                            de 18h 30m
                          </span>
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Distribuição automática por peso
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Today's study blocks */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>Blocos de hoje</span>
                      <span className="tabular-nums">2 de 3 concluídos</span>
                    </div>

                    <div className="space-y-2">
                      {HERO_BLOCKS.map((block) => (
                        <div
                          key={block.subject}
                          className="cs-subcard flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5"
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
                                  "truncate text-xs font-semibold",
                                  block.done
                                    ? "line-through text-[var(--text-muted)]"
                                    : "text-[var(--text-primary)]",
                                ].join(" ")}
                              >
                                {block.subject}
                              </p>
                              <p className="truncate text-[11px] text-[var(--text-muted)]">
                                {block.tag} · {block.topic} · {block.duration}
                              </p>
                            </div>
                          </div>

                          <span
                            className={[
                              "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                              block.done
                                ? "border-transparent bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]"
                                : "border-[#E4E6EF] dark:border-white/[0.14]",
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

        {/* Section 1: Como funciona em 3 passos */}
        <section
          id="como-funciona"
          className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16"
        >
          <div className="mb-8 max-w-2xl space-y-2">
            <p className="text-xs font-medium text-[var(--accent-lime-text)]">
              Fluxo sem atrito
            </p>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Como funciona em 3 passos.
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              Em menos de dois minutos você sai de uma lista solta de matérias
              para uma semana equilibrada e executável.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {HOW_IT_WORKS_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <GlassCard
                  key={step.number}
                  interactive
                  padding="md"
                  className="flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="cs-subcard inline-flex h-10 w-10 items-center justify-center rounded-2xl text-[var(--text-primary)]">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="tabular-nums rounded-full border border-[#E4E6EF] bg-black/[0.025] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-muted)] dark:border-white/[0.10] dark:bg-white/[0.04]">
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
                        <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                          {item.meta}
                        </span>
                      </div>
                    ))}
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </section>

        {/* Section 2: Os 4 pilares */}
        <section
          id="recursos"
          className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16"
        >
          <div className="mb-8 max-w-2xl space-y-2">
            <p className="text-xs font-medium text-[var(--accent-lime-text)]">
              Os 4 pilares
            </p>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Construído para manter foco, revisão e constância.
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              Cada módulo conversa com os outros: o que você estuda no Estúdio
              atualiza automaticamente seu cronograma, revisões e gráficos.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Pillar 1: Cronograma Inteligente */}
            <GlassCard interactive padding="md" className="flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <span className="cs-subcard inline-flex h-10 w-10 items-center justify-center rounded-2xl text-[var(--text-primary)]">
                  <CalendarDays className="h-4 w-4" aria-hidden="true" />
                </span>
                <h3 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  Cronograma Inteligente
                </h3>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  Gera sua semana pelo peso de dificuldade de cada disciplina,
                  soma prioridade automática para provas próximas e preserva sua
                  grade de aulas.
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
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {d.blocks} · {d.hours}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </GlassCard>

            {/* Pillar 2: Estúdio Pomodoro com registro automático */}
            <GlassCard interactive padding="md" className="flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <span className="cs-subcard inline-flex h-10 w-10 items-center justify-center rounded-2xl text-[var(--text-primary)]">
                  <Timer className="h-4 w-4" aria-hidden="true" />
                </span>
                <h3 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  Estúdio Pomodoro com registro automático
                </h3>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  Timer limpo com pausas configuráveis, modo Deep Study e sons
                  ambiente gerados por Web Audio. Concluiu o bloco, o tempo
                  líquido já entra no histórico.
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
                    <span>Ruído marrom</span>
                  </span>
                  <span className="text-[11px] text-[var(--accent-lime-text)]">
                    Salva ao concluir
                  </span>
                </div>
              </div>
            </GlassCard>

            {/* Pillar 3: Revisão Espaçada 1/7/30 dias + Caderno de Erros */}
            <GlassCard interactive padding="md" className="flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <span className="cs-subcard inline-flex h-10 w-10 items-center justify-center rounded-2xl text-[var(--text-primary)]">
                  <RotateCw className="h-4 w-4" aria-hidden="true" />
                </span>
                <h3 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  Revisão Espaçada 1/7/30 dias + Caderno de Erros
                </h3>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  Conclua um tópico e ele entra no ciclo 1, 7 e 30 dias
                  automaticamente. Registre o que errou nas questões junto com a
                  correção para revisar antes da prova.
                </p>
              </div>

              <div className="cs-subcard space-y-2 rounded-2xl p-3.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {["D+1", "D+7", "D+30"].map((cycle, idx) => (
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
                  Caderno de erros: sinal trocado na substituição trigonométrica
                  (resolvido após revisão).
                </p>
              </div>
            </GlassCard>

            {/* Pillar 4: Desempenho & Constância */}
            <GlassCard interactive padding="md" className="flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <span className="cs-subcard inline-flex h-10 w-10 items-center justify-center rounded-2xl text-[var(--text-primary)]">
                  <BarChart3 className="h-4 w-4" aria-hidden="true" />
                </span>
                <h3 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  Desempenho & Constância
                </h3>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  Compare horas planejadas vs. realizadas por matéria, acompanhe
                  sua taxa de acerto em questões e visualize o ano inteiro no
                  mapa de consistência de 365 dias.
                </p>
              </div>

              <div className="cs-subcard space-y-2.5 rounded-2xl p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)]">
                    Taxa de acerto em questões
                  </span>
                  <span className="tabular-nums font-semibold text-[var(--accent-lime-text)]">
                    84% (168 / 200)
                  </span>
                </div>
                <div className="grid grid-cols-14 gap-1" aria-hidden="true">
                  {[
                    2, 1, 3, 2, 0, 2, 3, 3, 1, 2, 3, 2, 1, 3, 1, 3, 2, 2, 3, 1,
                    2, 0, 2, 3, 2, 3, 3, 2,
                  ].map((level, i) => (
                    <span
                      key={i}
                      className={[
                        "h-2.5 rounded-[3px]",
                        level === 0
                          ? "bg-black/[0.06] dark:bg-white/[0.06]"
                          : level === 1
                            ? "bg-lime-200 dark:bg-[#BEF264]/30"
                            : level === 2
                              ? "bg-lime-400 dark:bg-[#BEF264]/60"
                              : "bg-[#65A30D] dark:bg-[#BEF264]",
                      ].join(" ")}
                    />
                  ))}
                </div>
              </div>
            </GlassCard>
          </div>
        </section>

        {/* Section 3: Interactive Simulator */}
        <section
          id="simulador"
          className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16"
        >
          <div className="mb-7 max-w-2xl space-y-2 sm:mb-9">
            <p className="text-xs font-medium text-[var(--accent-lime-text)]">
              Simulador ao vivo
            </p>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Teste o espaço real antes de começar.
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              Navegue pelos 5 módulos, gere um novo cronograma, marque blocos
              concluídos e experimente o Estúdio Pomodoro diretamente aqui.
              Tudo roda em memória sem alterar seus dados.
            </p>
          </div>

          <InteractiveSandbox onEnterApp={onEnterApp} />
        </section>

        {/* Closing CTA block */}
        <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <GlassCard padding="lg" className="relative overflow-hidden">
            <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div className="max-w-xl space-y-2">
                <h2 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                  100% gratuito, sem pegadinhas
                </h2>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                  Sem limite de matérias, sem cadastro obrigatório e com todos
                  os recursos liberados desde o primeiro acesso. Salve no seu
                  navegador, exporte em JSON ou sincronize na nuvem quando
                  preferir.
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onEnterApp}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-[#BEF264] px-6 text-sm font-semibold text-[#050507] shadow-none transition-colors hover:bg-[#D9F99D] cursor-pointer"
                >
                  <span>Começar gratuitamente</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </GlassCard>
        </section>
      </main>

      {/* Minimal Editorial Footer */}
      <footer className="mx-auto w-full max-w-6xl border-t border-[#E4E6EF] px-4 pt-8 pb-24 dark:border-white/[0.08] sm:px-6">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
            <BrandLogo />
            <span className="text-xs text-[var(--text-muted)]">
              Planejamento de estudos automático e 100% gratuito.
            </span>
          </div>

          <nav
            aria-label="Links do rodapé"
            className="flex flex-wrap items-center gap-4 text-xs font-medium text-[var(--text-secondary)]"
          >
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
              onClick={onEnterApp}
              className="inline-flex items-center gap-1 text-[var(--text-primary)] transition-opacity hover:opacity-80 cursor-pointer"
            >
              <span>Abrir aplicativo</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
}
