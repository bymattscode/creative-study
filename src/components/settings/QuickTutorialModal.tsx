"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  Check,
  Timer,
  Volume2,
  type LucideIcon,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { GlassModal } from "@/components/ui/GlassModal";

export interface QuickTutorialModalProps {
  open?: boolean;
  onClose?: () => void;
}

interface TutorialStep {
  id: string;
  shortLabel: string;
  title: string;
  summary: string;
  highlights: string[];
  icon: LucideIcon;
  secondaryIcon?: LucideIcon;
}

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: "schedule",
    shortLabel: "1. Grade de estudos",
    title: "Gerar grade de estudos automaticamente por dificuldade",
    summary:
      "Configure seus dias ativos e horas livres em intervalos de 30 minutos. Com 1 clique, o motor monta sua grade distribuindo teoria, questões e revisões pelo peso de cada matéria.",
    highlights: [
      "Use o botão Gerar grade de estudos sempre que ajustar matérias, dificuldades ou disponibilidade.",
      "Blocos que você já concluiu são preservados automaticamente enquanto apenas os pendentes são reorganizados.",
    ],
    icon: CalendarDays,
  },
  {
    id: "exams-reviews",
    shortLabel: "2. Provas e Revisões",
    title: "Provas e Trabalhos + Revisão espaçada 1/7/30d",
    summary:
      "Cadastre datas de Provas e Trabalhos dentro de cada matéria e conclua tópicos do edital para ativar a revisão espaçada automática em 1, 7 e 30 dias.",
    highlights: [
      "Provas e Trabalhos nos próximos 7 dias recebem prioridade extra na sua grade de estudos.",
      "Cada tópico concluído entra no ciclo de revisão espaçada 1/7/30d e aparece no dia certo para fixação.",
    ],
    icon: BookOpen,
  },
  {
    id: "studio",
    shortLabel: "3. Estúdio Pomodoro",
    title: "Foque no Estúdio Pomodoro com som ambiente nativo",
    summary:
      "Inicie sessões direto de qualquer bloco do cronograma ou escolha a matéria no Estúdio Pomodoro. Ao concluir o ciclo, o tempo líquido entra automaticamente no seu histórico.",
    highlights: [
      "Ative sons ambiente gerados localmente via Web Audio (ruído marrom ou chuva leve) sem depender de arquivos externos.",
      "Personalize foco, pausa curta e pausa longa a qualquer momento em Configurações.",
    ],
    icon: Timer,
    secondaryIcon: Volume2,
  },
  {
    id: "performance",
    shortLabel: "4. Desempenho",
    title: "Acompanhe Radar de matérias e Constância Mensal",
    summary:
      "Visualize equilíbrio entre disciplinas e ritmo real de estudo no módulo de Desempenho, com todos os dados atualizados em tempo real.",
    highlights: [
      "Compare horas dedicadas entre disciplinas no Gráfico Radar de matérias junto com sua taxa de acerto em questões.",
      "Acompanhe sua Constância Mensal com histórico detalhado de sessões e exporte backups em JSON quando quiser.",
    ],
    icon: BarChart3,
  },
];

function QuickTutorialBody({
  stepIndex,
  onSelectStep,
}: {
  stepIndex: number;
  onSelectStep: (idx: number) => void;
}) {
  const step = TUTORIAL_STEPS[stepIndex];
  const PrimaryIcon = step.icon;
  const SecondaryIcon = step.secondaryIcon;

  return (
    <div className="space-y-5">
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="tablist"
        aria-label="Etapas do tutorial"
      >
        {TUTORIAL_STEPS.map((item, idx) => {
          const isCurrent = idx === stepIndex;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              onClick={() => onSelectStep(idx)}
              className={[
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                isCurrent
                  ? "bg-slate-900/[0.08] text-slate-950 border-slate-900/[0.14] dark:bg-white/[0.12] dark:text-white dark:border-white/[0.15]"
                  : "border-[#E4E6EF] text-[var(--text-secondary)] hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.08] dark:hover:bg-white/[0.05]",
              ].join(" ")}
            >
              {item.shortLabel}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16 }}
          className="space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <span className="cs-subcard inline-flex h-11 w-11 items-center justify-center rounded-2xl text-[var(--text-primary)]">
              <PrimaryIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            {SecondaryIcon && (
              <span className="cs-subcard inline-flex h-11 w-11 items-center justify-center rounded-2xl text-[var(--text-primary)]">
                <SecondaryIcon className="h-5 w-5" aria-hidden="true" />
              </span>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
              {step.title}
            </h3>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {step.summary}
            </p>
          </div>

          <ul className="space-y-2.5 pt-1">
            {step.highlights.map((text) => (
              <li
                key={text}
                className="cs-subcard flex items-start gap-2.5 rounded-2xl p-3 text-sm text-[var(--text-secondary)]"
              >
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]">
                  <Check className="h-3 w-3" aria-hidden="true" />
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function QuickTutorialModal({
  open,
  onClose,
}: QuickTutorialModalProps) {
  const { isTutorialOpen, setIsTutorialOpen } = useStudy();
  const [stepIndex, setStepIndex] = useState(0);

  const resolvedOpen = open ?? isTutorialOpen;
  const closeModal = onClose ?? (() => setIsTutorialOpen(false));
  const handleClose = () => {
    closeModal();
    setStepIndex(0);
  };

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TUTORIAL_STEPS.length - 1;

  return (
    <GlassModal
      open={resolvedOpen}
      onClose={handleClose}
      title="Tutorial rápido"
      description="Entenda o fluxo do Creative Study em 4 passos objetivos."
      maxWidthClass="max-w-lg"
      footer={
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EF] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[0.10] dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Anterior</span>
          </button>

          <span className="tabular-nums text-xs font-medium text-[var(--text-muted)]">
            {stepIndex + 1} de {TUTORIAL_STEPS.length}
          </span>

          {isLast ? (
            <button
              type="button"
              onClick={handleClose}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#B8FF00] px-5 py-2 text-sm font-semibold text-[#09090B] shadow-none transition-colors hover:bg-[#c5ff29] cursor-pointer"
            >
              <span>Começar</span>
              <Check className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                setStepIndex((prev) =>
                  Math.min(TUTORIAL_STEPS.length - 1, prev + 1)
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-slate-900/[0.12] dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white dark:hover:bg-white/[0.18] cursor-pointer"
            >
              <span>Próximo</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      }
    >
      <QuickTutorialBody stepIndex={stepIndex} onSelectStep={setStepIndex} />
    </GlassModal>
  );
}
