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
  Layers,
  Timer,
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
    shortLabel: "1. Semana",
    title: "Planeje sua semana com clareza",
    summary:
      "Monte blocos de teoria, questões e revisão de segunda a domingo, mantenha sua grade de aulas organizada e registre provas e entregas no calendário mensal.",
    highlights: [
      "Marque blocos concluídos com um toque para somar automaticamente nas suas horas líquidas.",
      "Alterne entre Plano Semanal, Grade de Aulas e Calendário no módulo Cronograma.",
    ],
    icon: CalendarDays,
  },
  {
    id: "subjects",
    shortLabel: "2. Matérias",
    title: "Organize suas matérias e tópicos",
    summary:
      "Cadastre cada disciplina com uma cor dedicada e divida o conteúdo em tópicos objetivos para acompanhar exatamente o que já foi dominado.",
    highlights: [
      "A barra de progresso de cada matéria é atualizada automaticamente conforme você conclui tópicos.",
      "Use as mesmas cores em todo o cronograma, revisões e gráficos de desempenho.",
    ],
    icon: BookOpen,
  },
  {
    id: "reviews",
    shortLabel: "3. Revisões",
    title: "Revise no momento certo com flashcards",
    summary:
      "Combine a fila de revisão espaçada (1/7/30/90 dias ou personalizada) com baralhos de flashcards ilimitados para fortalecer a memória ativa.",
    highlights: [
      "Visualize pendências separadas por Atrasadas, Hoje e Próximas.",
      "Pratique flashcards com virada em 3D e avaliação em 4 níveis (Errei, Difícil, Bom, Fácil).",
    ],
    icon: Layers,
  },
  {
    id: "studio-performance",
    shortLabel: "4. Foco e Heatmap",
    title: "Foque no Estúdio e acompanhe no Heatmap",
    summary:
      "Inicie sessões Pomodoro vinculadas à matéria e ao tópico do momento. Ao concluir, suas horas líquidas alimentam o mapa anual de consistência de 365 dias.",
    highlights: [
      "Registre também acertos e total de questões para monitorar sua evolução por disciplina.",
      "Exporte um backup JSON quando quiser diretamente em Configurações.",
    ],
    icon: Timer,
    secondaryIcon: BarChart3,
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
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                isCurrent
                  ? "bg-slate-900/[0.08] text-slate-950 border-slate-900/[0.14] dark:bg-white/[0.12] dark:text-white dark:border-white/[0.15]"
                  : "border-black/[0.08] text-[var(--text-secondary)] hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.08] dark:hover:bg-white/[0.05]",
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
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-black/[0.08] bg-slate-900/[0.05] text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.06]">
              <PrimaryIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            {SecondaryIcon && (
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-black/[0.08] bg-slate-900/[0.05] text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.06]">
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

          <ul className="space-y-2.5 border-t border-black/[0.08] pt-4 dark:border-white/[0.08]">
            {step.highlights.map((text) => (
              <li
                key={text}
                className="flex items-start gap-2.5 text-sm text-[var(--text-secondary)]"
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
      description="Conheça o fluxo completo do Creative Study em 4 passos."
      maxWidthClass="max-w-lg"
      footer={
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.10] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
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
              className="inline-flex items-center gap-1.5 rounded-full bg-[#BEF264] px-5 py-2 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a]"
            >
              <span>Concluir</span>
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
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-slate-900/[0.12] dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white dark:hover:bg-white/[0.18]"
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
