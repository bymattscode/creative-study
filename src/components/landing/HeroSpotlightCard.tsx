"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Flame, Volume2 } from "lucide-react";
import { FluidSilkBackdrop } from "@/components/landing/FluidSilkBackdrop";

const SPOTLIGHT_SLIDES = [
  {
    id: "schedule",
    eyebrow: "01 / CRONOGRAMA AUTOMÁTICO",
    title: "Plano semanal ponderado",
    summary: "Blocos intercalados por dificuldade e encaixados nas horas livres.",
  },
  {
    id: "subjects",
    eyebrow: "02 / MATÉRIAS & EDITAL",
    title: "Disciplinas, pesos e provas",
    summary: "Prioridade automática para provas próximas e domínio por tópico.",
  },
  {
    id: "studio",
    eyebrow: "03 / ESTÚDIO POMODORO",
    title: "Foco cronometrado e revisões",
    summary: "Timer com som ambiente e ciclo automático de revisões 1/7/30d.",
  },
  {
    id: "performance",
    eyebrow: "04 / DESEMPENHO & CONSTÂNCIA",
    title: "Mapa anual e horas líquidas",
    summary: "Sequência ativa, horas realizadas e consistência ao longo do ano.",
  },
] as const;

type SpotlightSlideId = (typeof SPOTLIGHT_SLIDES)[number]["id"];

const SCHEDULE_PREVIEW_BLOCKS = [
  {
    subject: "Cálculo II",
    meta: "Teoria · 60m",
    badge: "Peso 5",
    badgeClass:
      "border-violet-500/30 bg-violet-500/12 text-violet-700 dark:text-violet-300",
    dotColor: "#8B5CF6",
    done: true,
  },
  {
    subject: "Estruturas de Dados",
    meta: "Questões · 50m",
    badge: "Peso 4",
    badgeClass:
      "border-sky-500/30 bg-sky-500/12 text-sky-700 dark:text-sky-300",
    dotColor: "#38BDF8",
    done: true,
  },
  {
    subject: "Direito Const.",
    meta: "Revisão · 35m",
    badge: "D+7",
    badgeClass:
      "border-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]",
    dotColor: "var(--accent-lime-fill)",
    done: false,
  },
] as const;

const SUBJECTS_PREVIEW_ITEMS = [
  {
    name: "Cálculo II",
    detail: "Muito Difícil · Peso 5",
    mastery: 74,
    dotColor: "#8B5CF6",
    highlight: false,
  },
  {
    name: "Direito Const.",
    detail: "+2 Prova em 5d",
    mastery: 86,
    dotColor: "#FB7185",
    highlight: true,
  },
  {
    name: "Estruturas de Dados",
    detail: "Difícil · Peso 4",
    mastery: 62,
    dotColor: "#38BDF8",
    highlight: false,
  },
] as const;

const CONSISTENCY_HEATMAP_PREVIEW: number[][] = [
  [1, 2, 3, 2, 1, 3, 3, 2, 2, 3, 3, 3, 2, 3],
  [2, 3, 2, 1, 2, 3, 2, 3, 3, 2, 3, 3, 3, 2],
  [1, 2, 3, 3, 2, 2, 3, 3, 2, 3, 2, 3, 3, 3],
  [2, 1, 2, 3, 3, 1, 2, 3, 3, 2, 3, 2, 3, 3],
  [1, 3, 3, 2, 2, 3, 3, 2, 3, 3, 3, 3, 2, 3],
];

const POMODORO_RADIUS = 30;
const POMODORO_CIRCUMFERENCE = 2 * Math.PI * POMODORO_RADIUS;
const POMODORO_PROGRESS = 0.78;

function getHeatLevelClass(level: number): string {
  switch (level) {
    case 3:
      return "bg-[#65A30D] dark:bg-[#B8FF00]";
    case 2:
      return "bg-lime-400 dark:bg-[#B8FF00]/60";
    case 1:
      return "bg-lime-200 dark:bg-[#B8FF00]/28";
    default:
      return "bg-black/[0.06] dark:bg-white/[0.07]";
  }
}

function renderSlidePreview(id: SpotlightSlideId) {
  switch (id) {
    case "schedule":
      return (
        <div className="space-y-2.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-[var(--text-secondary)]">
                Progresso semanal
              </span>
              <span className="font-display font-bold text-[var(--text-primary)] tabular-nums">
                13/18 ·{" "}
                <span className="text-[var(--accent-lime-text)]">72%</span>
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-hover)]">
              <div className="h-full w-[72%] rounded-full bg-[var(--accent-lime-fill)]" />
            </div>
          </div>

          <div className="space-y-1.5">
            {SCHEDULE_PREVIEW_BLOCKS.map((block) => (
              <div
                key={block.subject}
                className="flex items-center justify-between gap-2 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--surface-subtle)] px-2.5 py-1.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${
                      block.done
                        ? "border-[var(--accent-lime-border)] bg-[var(--accent-lime-fill)] text-[#09090B]"
                        : "border-[var(--border-strong)]"
                    }`}
                  >
                    {block.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                  </span>
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: block.dotColor }}
                    aria-hidden="true"
                  />
                  <span
                    className={`text-xs truncate ${
                      block.done
                        ? "line-through text-[var(--text-muted)]"
                        : "font-medium text-[var(--text-primary)]"
                    }`}
                  >
                    {block.subject} · {block.meta}
                  </span>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums ${block.badgeClass}`}
                >
                  {block.badge}
                </span>
              </div>
            ))}
          </div>
        </div>
      );

    case "subjects":
      return (
        <div className="space-y-2">
          {SUBJECTS_PREVIEW_ITEMS.map((item) => (
            <div
              key={item.name}
              className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--surface-subtle)] px-3 py-2 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: item.dotColor }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {item.name}
                  </span>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                    item.highlight
                      ? "border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-300"
                      : "border-black/[0.08] dark:border-white/[0.10] bg-[var(--surface-glass)] text-[var(--text-secondary)]"
                  }`}
                >
                  {item.detail}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-hover)]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${item.mastery}%`,
                      backgroundColor: item.dotColor,
                    }}
                  />
                </div>
                <span className="text-[10px] font-display font-semibold text-[var(--text-muted)] tabular-nums">
                  {item.mastery}%
                </span>
              </div>
            </div>
          ))}
        </div>
      );

    case "studio":
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--surface-subtle)] px-3.5 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative flex h-[72px] w-[72px] shrink-0 items-center justify-center">
                <svg
                  viewBox="0 0 72 72"
                  className="h-[72px] w-[72px] -rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx="36"
                    cy="36"
                    r={POMODORO_RADIUS}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4.5"
                    className="text-black/[0.08] dark:text-white/[0.09]"
                  />
                  <circle
                    cx="36"
                    cy="36"
                    r={POMODORO_RADIUS}
                    fill="none"
                    stroke="var(--accent-lime-fill)"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeDasharray={POMODORO_CIRCUMFERENCE}
                    strokeDashoffset={
                      POMODORO_CIRCUMFERENCE * (1 - POMODORO_PROGRESS)
                    }
                  />
                </svg>
                <span className="absolute font-display text-sm font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
                  05:30
                </span>
              </div>

              <div className="min-w-0 space-y-1">
                <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                  Sessão de Foco
                </p>
                <p className="text-[11px] text-[var(--text-secondary)] truncate">
                  Cálculo II · Integrais
                </p>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-purple-border)] bg-[var(--accent-purple-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-purple-text)]">
                  <Volume2 className="h-3 w-3" aria-hidden="true" />
                  <span>Ruído Marrom</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--surface-subtle)] px-3 py-2">
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              Ciclo de revisão
            </span>
            <div className="flex items-center gap-1.5">
              {(["D+1", "D+7", "D+30"] as const).map((chip, idx) => (
                <span
                  key={chip}
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-display font-semibold tabular-nums ${
                    idx === 1
                      ? "border-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]"
                      : "border-black/[0.08] dark:border-white/[0.10] text-[var(--text-secondary)]"
                  }`}
                >
                  {chip}
                </span>
              ))}
            </div>
          </div>
        </div>
      );

    case "performance":
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-purple-border)] bg-[var(--accent-purple-soft)] px-2.5 py-1 text-[11px] font-display font-bold text-[var(--text-primary)] tabular-nums">
              <Flame
                className="h-3.5 w-3.5 text-[var(--accent-lime-text)]"
                aria-hidden="true"
              />
              <span>12 dias</span>
            </span>
            <span className="text-[11px] font-display font-semibold text-[var(--accent-lime-text)] tabular-nums">
              18h 40m líquidas
            </span>
          </div>

          <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--surface-subtle)] p-3 space-y-2">
            <div
              className="grid grid-cols-[repeat(14,minmax(0,1fr))] gap-1"
              aria-hidden="true"
            >
              {CONSISTENCY_HEATMAP_PREVIEW.flatMap((row, rIdx) =>
                row.map((val, cIdx) => (
                  <span
                    key={`${rIdx}-${cIdx}`}
                    className={`aspect-square rounded-[3px] ${getHeatLevelClass(val)}`}
                  />
                ))
              )}
            </div>
            <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
              <span>Menos</span>
              <div className="flex items-center gap-1" aria-hidden="true">
                <span className="h-2 w-2 rounded-[2px] bg-black/[0.06] dark:bg-white/[0.07]" />
                <span className="h-2 w-2 rounded-[2px] bg-lime-200 dark:bg-[#B8FF00]/28" />
                <span className="h-2 w-2 rounded-[2px] bg-lime-400 dark:bg-[#B8FF00]/60" />
                <span className="h-2 w-2 rounded-[2px] bg-[#65A30D] dark:bg-[#B8FF00]" />
              </div>
              <span>Mais</span>
            </div>
          </div>
        </div>
      );
  }
}

export function HeroSpotlightCard() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (isPaused || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SPOTLIGHT_SLIDES.length);
    }, 4400);
    return () => {
      window.clearInterval(timer);
    };
  }, [isPaused, prefersReducedMotion]);

  const activeSlide = SPOTLIGHT_SLIDES[activeIndex];
  const formattedCounter = `0${activeIndex + 1}/0${SPOTLIGHT_SLIDES.length}`;

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsPaused(false);
        }
      }}
      className="relative rounded-3xl border border-black/[0.08] dark:border-white/[0.09] bg-[var(--surface-glass)] p-4 sm:p-6 overflow-hidden shadow-2xl"
    >
      {/* Fluid GPU Silk Waves framing the floating card */}
      <FluidSilkBackdrop variant="card" />

      {/* Floating Frosted Specular Card */}
      <div className="relative z-10 rounded-2xl border border-black/[0.08] dark:border-white/[0.12] bg-white/88 dark:bg-[#0B0B10]/85 backdrop-blur-xl shadow-[0_24px_48px_-24px_rgba(0,0,0,0.6)] overflow-hidden">
        {/* Illuminated specular top rim highlight */}
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-black/20 dark:via-white/35 to-transparent"
        />

        <div className="p-4 sm:p-5">
          {/* Synchronized Top Header: Active Eyebrow + Counter */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/[0.08] dark:border-white/[0.08]">
            <span className="text-[11px] font-display font-semibold uppercase tracking-wider text-[var(--accent-lime-text)] truncate">
              {activeSlide.eyebrow}
            </span>
            <span className="shrink-0 font-display text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
              {formattedCounter}
            </span>
          </div>

          {/* Overlapping Crossfade Stage */}
          <div className="relative h-[268px] sm:h-[278px] overflow-hidden mt-3.5">
            <AnimatePresence initial={false}>
              <motion.div
                key={activeSlide.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.01 }
                    : { duration: 0.35, ease: [0.22, 1, 0.36, 1] }
                }
                className="absolute inset-0 flex flex-col justify-between"
              >
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                    {activeSlide.title}
                  </h2>
                  <p className="mt-1 text-xs sm:text-[13px] leading-relaxed text-[var(--text-secondary)]">
                    {activeSlide.summary}
                  </p>
                </div>

                <div className="pt-2">{renderSlidePreview(activeSlide.id)}</div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Bottom Clickable Synchronized Progress Bars */}
          <div
            role="tablist"
            aria-label="Destaques do Creative Study"
            className="mt-4 pt-3 border-t border-black/[0.08] dark:border-white/[0.08] grid grid-cols-4 gap-2"
          >
            {SPOTLIGHT_SLIDES.map((slide, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={slide.title}
                  onClick={() => setActiveIndex(idx)}
                  className="group py-1 cursor-pointer text-left"
                >
                  <span
                    className={`block h-1 w-full rounded-full transition-colors duration-300 ${
                      isSelected
                        ? "bg-[var(--accent-lime-fill)]"
                        : "bg-[var(--surface-hover)] group-hover:bg-[var(--border-strong)]"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
