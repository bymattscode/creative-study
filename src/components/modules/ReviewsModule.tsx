"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Layers,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import {
  addDaysToKey,
  diffDaysBetweenKeys,
  formatShortPtBrDate,
} from "@/lib/date-utils";
import {
  CLASSIC_REVIEW_INTERVALS,
  type Flashcard,
  type FlashcardRating,
  type ReviewItem,
  type ReviewModelMode,
  type Subject,
} from "@/lib/storage";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassModal } from "@/components/ui/GlassModal";
import { GlassSelect, type GlassSelectOption } from "@/components/ui/GlassSelect";

type ReviewsSubTab = "queue" | "flashcards";
type ReviewFilter = "all" | "overdue" | "today" | "upcoming";
type ReviewBucket = "overdue" | "today" | "upcoming";

const SCHEDULE_REVIEW_FORM_ID = "creative-study-schedule-review-form";
const REVIEW_MODEL_FORM_ID = "creative-study-review-model-form";
const FLASHCARD_FORM_ID = "creative-study-flashcard-form";

const SELECTED_NEUTRAL_PILL =
  "bg-slate-900/[0.08] text-slate-950 border-slate-900/[0.14] dark:bg-white/[0.12] dark:text-white dark:border-white/[0.15]";
const UNSELECTED_NEUTRAL_PILL =
  "border-black/[0.07] bg-transparent text-[var(--text-secondary)] hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.08] dark:hover:bg-white/[0.06]";

function parseIntervalsString(raw: string): number[] | null {
  const tokens = raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  if (tokens.length === 0 || tokens.length > 8) return null;

  const parsed: number[] = [];
  for (const token of tokens) {
    if (!/^\d+$/.test(token)) return null;
    const value = Number(token);
    if (!Number.isInteger(value) || value < 1 || value > 365) return null;
    parsed.push(value);
  }
  return parsed;
}

function getReviewBucket(dueDate: string, todayKey: string): ReviewBucket {
  if (dueDate < todayKey) return "overdue";
  if (dueDate === todayKey) return "today";
  return "upcoming";
}

function previewFlashcardIntervalDays(
  card: Flashcard,
  rating: FlashcardRating
): number {
  const ease = card.ease || 2.5;
  const reps = card.reps || 0;
  const intervalDays = card.intervalDays || 1;

  if (rating === "again") return 1;
  if (rating === "hard") return Math.max(1, Math.round(intervalDays * 1.2));
  if (rating === "good") {
    const nextReps = reps + 1;
    return nextReps === 1
      ? 1
      : nextReps === 2
        ? 4
        : Math.round(intervalDays * ease);
  }
  const nextReps = reps + 1;
  const nextEase = Math.min(3.0, ease + 0.15);
  return nextReps === 1 ? 4 : Math.round(intervalDays * nextEase * 1.3);
}

/* -------------------------------------------------------------------------- */
/* Modal Forms                                                                */
/* -------------------------------------------------------------------------- */

interface ScheduleReviewFormProps {
  subjects: Subject[];
  todayKey: string;
  onSave: (payload: { subjectId: string; topic: string; dueDate: string }) => void;
}

function ScheduleReviewForm({
  subjects,
  todayKey,
  onSave,
}: ScheduleReviewFormProps) {
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [topic, setTopic] = useState("");
  const [dueDate, setDueDate] = useState(todayKey);
  const [errors, setErrors] = useState<{
    subjectId?: string;
    topic?: string;
    dueDate?: string;
  }>({});

  const subjectOptions: GlassSelectOption[] = useMemo(
    () =>
      subjects.map((sub) => ({
        value: sub.id,
        label: sub.name,
        colorHex: sub.color,
      })),
    [subjects]
  );

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: {
      subjectId?: string;
      topic?: string;
      dueDate?: string;
    } = {};

    if (!subjectId) {
      nextErrors.subjectId = "Selecione uma matéria.";
    }
    const cleanTopic = topic.trim();
    if (!cleanTopic) {
      nextErrors.topic = "Informe o tópico que será revisado.";
    } else if (cleanTopic.length > 100) {
      nextErrors.topic = "Use no máximo 100 caracteres.";
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      nextErrors.dueDate = "Escolha uma data válida para a revisão.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave({ subjectId, topic: cleanTopic, dueDate });
  };

  if (subjects.length === 0) {
    return (
      <form
        id={SCHEDULE_REVIEW_FORM_ID}
        noValidate
        onSubmit={(event) => event.preventDefault()}
      >
        <p className="text-sm text-[var(--text-secondary)]">
          Cadastre pelo menos uma matéria no módulo Matérias antes de agendar uma revisão.
        </p>
      </form>
    );
  }

  return (
    <form
      id={SCHEDULE_REVIEW_FORM_ID}
      noValidate
      onSubmit={handleSubmit}
      className="space-y-4"
    >
      <div className="space-y-1.5">
        <label
          htmlFor="review-subject-select"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Matéria
        </label>
        <GlassSelect
          id="review-subject-select"
          value={subjectId}
          onChange={(val) => {
            setSubjectId(val);
            if (errors.subjectId) {
              setErrors((prev) => ({ ...prev, subjectId: undefined }));
            }
          }}
          options={subjectOptions}
          placeholder="Selecione uma matéria"
        />
        {errors.subjectId && (
          <p
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.subjectId}</span>
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="review-topic-input"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Tópico da revisão
        </label>
        <input
          id="review-topic-input"
          type="text"
          value={topic}
          maxLength={110}
          placeholder="Ex: Integrais por partes, Controle de Constitucionalidade"
          onChange={(event) => {
            setTopic(event.target.value);
            if (errors.topic) {
              setErrors((prev) => ({ ...prev, topic: undefined }));
            }
          }}
          aria-invalid={Boolean(errors.topic)}
          className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm"
        />
        {errors.topic && (
          <p
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.topic}</span>
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="review-due-date-input"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Data da próxima revisão
        </label>
        <input
          id="review-due-date-input"
          type="date"
          value={dueDate}
          onChange={(event) => {
            setDueDate(event.target.value);
            if (errors.dueDate) {
              setErrors((prev) => ({ ...prev, dueDate: undefined }));
            }
          }}
          aria-invalid={Boolean(errors.dueDate)}
          className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm tabular-nums"
        />
        {errors.dueDate && (
          <p
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.dueDate}</span>
          </p>
        )}
      </div>
    </form>
  );
}

interface ReviewModelFormProps {
  initialMode: ReviewModelMode;
  initialCustomIntervals: number[];
  onSave: (payload: {
    reviewModel: ReviewModelMode;
    customReviewIntervals: number[];
  }) => void;
}

function ReviewModelForm({
  initialMode,
  initialCustomIntervals,
  onSave,
}: ReviewModelFormProps) {
  const [mode, setMode] = useState<ReviewModelMode>(initialMode);
  const [customInput, setCustomInput] = useState(
    initialCustomIntervals.length > 0
      ? initialCustomIntervals.join(", ")
      : "1, 3, 7, 15, 30"
  );
  const [error, setError] = useState<string | null>(null);

  const parsedPreview = useMemo(
    () => parseIntervalsString(customInput),
    [customInput]
  );

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mode === "classic") {
      onSave({
        reviewModel: "classic",
        customReviewIntervals: initialCustomIntervals,
      });
      return;
    }

    const parsed = parseIntervalsString(customInput);
    if (!parsed) {
      setError(
        "Informe de 1 a 8 intervalos inteiros entre 1 e 365 dias, separados por vírgula."
      );
      return;
    }

    onSave({
      reviewModel: "custom",
      customReviewIntervals: parsed,
    });
  };

  return (
    <form
      id={REVIEW_MODEL_FORM_ID}
      noValidate
      onSubmit={handleSubmit}
      className="space-y-5"
    >
      <div className="space-y-2">
        <span className="block text-sm font-medium text-[var(--text-primary)]">
          Cadência de repetição espaçada
        </span>
        <div
          role="radiogroup"
          aria-label="Modelo de revisão espaçada"
          className="grid grid-cols-1 gap-2 sm:grid-cols-2"
        >
          <button
            type="button"
            role="radio"
            aria-checked={mode === "classic"}
            onClick={() => {
              setMode("classic");
              setError(null);
            }}
            className={[
              "rounded-full border px-4 py-2.5 text-sm font-medium transition-colors",
              mode === "classic" ? SELECTED_NEUTRAL_PILL : UNSELECTED_NEUTRAL_PILL,
            ].join(" ")}
          >
            Clássico 1/7/30/90
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={mode === "custom"}
            onClick={() => setMode("custom")}
            className={[
              "rounded-full border px-4 py-2.5 text-sm font-medium transition-colors",
              mode === "custom" ? SELECTED_NEUTRAL_PILL : UNSELECTED_NEUTRAL_PILL,
            ].join(" ")}
          >
            Personalizado
          </button>
        </div>
      </div>

      {mode === "classic" ? (
        <div className="space-y-2.5 border-t border-black/[0.06] pt-4 dark:border-white/[0.07]">
          <p className="text-sm text-[var(--text-secondary)]">
            Novas revisões seguem a curva padrão de consolidação em 4 etapas:
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {CLASSIC_REVIEW_INTERVALS.map((days, idx) => (
              <span
                key={days}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-black/[0.03] px-3 py-1 text-xs font-medium tabular-nums text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.05]"
              >
                <span className="text-[var(--text-muted)]">Etapa {idx + 1}:</span>
                <span>+{days}d</span>
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3 border-t border-black/[0.06] pt-4 dark:border-white/[0.07]">
          <div className="space-y-1.5">
            <label
              htmlFor="custom-intervals-input"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Intervalos em dias (separados por vírgula)
            </label>
            <input
              id="custom-intervals-input"
              type="text"
              value={customInput}
              placeholder="Ex: 1, 3, 7, 15, 30"
              onChange={(event) => {
                setCustomInput(event.target.value);
                if (error) setError(null);
              }}
              aria-invalid={Boolean(error)}
              className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm tabular-nums"
            />
            {error ? (
              <p
                role="alert"
                className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
              >
                <AlertCircle
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </p>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                Defina de 1 a 8 etapas com valores inteiros entre 1 e 365 dias.
              </p>
            )}
          </div>

          {parsedPreview && (
            <div className="flex flex-wrap items-center gap-2">
              {parsedPreview.map((days, idx) => (
                <span
                  key={`${idx}-${days}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-black/[0.03] px-3 py-1 text-xs font-medium tabular-nums text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.05]"
                >
                  <span className="text-[var(--text-muted)]">
                    Etapa {idx + 1}:
                  </span>
                  <span>+{days}d</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </form>
  );
}

interface FlashcardModalFormProps {
  subjects: Subject[];
  existingDecks: string[];
  initialCard: Flashcard | null;
  defaultSubjectId: string;
  onSave: (payload: {
    subjectId: string;
    deck: string;
    front: string;
    back: string;
  }) => void;
}

function FlashcardModalForm({
  subjects,
  existingDecks,
  initialCard,
  defaultSubjectId,
  onSave,
}: FlashcardModalFormProps) {
  const [subjectId, setSubjectId] = useState(
    initialCard?.subjectId ?? defaultSubjectId ?? subjects[0]?.id ?? ""
  );
  const [deck, setDeck] = useState(initialCard?.deck ?? "");
  const [front, setFront] = useState(initialCard?.front ?? "");
  const [back, setBack] = useState(initialCard?.back ?? "");
  const [errors, setErrors] = useState<{
    subjectId?: string;
    deck?: string;
    front?: string;
    back?: string;
  }>({});

  const subjectOptions: GlassSelectOption[] = useMemo(
    () =>
      subjects.map((sub) => ({
        value: sub.id,
        label: sub.name,
        colorHex: sub.color,
      })),
    [subjects]
  );

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: {
      subjectId?: string;
      deck?: string;
      front?: string;
      back?: string;
    } = {};

    if (!subjectId) {
      nextErrors.subjectId = "Selecione uma matéria.";
    }
    const cleanDeck = deck.trim();
    if (!cleanDeck) {
      nextErrors.deck = "Informe o nome do baralho.";
    } else if (cleanDeck.length > 50) {
      nextErrors.deck = "Use no máximo 50 caracteres.";
    }
    const cleanFront = front.trim();
    if (!cleanFront) {
      nextErrors.front = "Escreva a pergunta ou conceito da frente.";
    }
    const cleanBack = back.trim();
    if (!cleanBack) {
      nextErrors.back = "Escreva a resposta do verso.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      subjectId,
      deck: cleanDeck,
      front: cleanFront,
      back: cleanBack,
    });
  };

  if (subjects.length === 0) {
    return (
      <form
        id={FLASHCARD_FORM_ID}
        noValidate
        onSubmit={(event) => event.preventDefault()}
      >
        <p className="text-sm text-[var(--text-secondary)]">
          Cadastre pelo menos uma matéria no módulo Matérias antes de criar flashcards.
        </p>
      </form>
    );
  }

  return (
    <form
      id={FLASHCARD_FORM_ID}
      noValidate
      onSubmit={handleSubmit}
      className="space-y-4"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="flashcard-subject-select"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Matéria
          </label>
          <GlassSelect
            id="flashcard-subject-select"
            value={subjectId}
            onChange={(val) => {
              setSubjectId(val);
              if (errors.subjectId) {
                setErrors((prev) => ({ ...prev, subjectId: undefined }));
              }
            }}
            options={subjectOptions}
            placeholder="Selecione uma matéria"
          />
          {errors.subjectId && (
            <p
              role="alert"
              className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.subjectId}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="flashcard-deck-input"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Baralho
          </label>
          <input
            id="flashcard-deck-input"
            type="text"
            value={deck}
            maxLength={60}
            placeholder="Ex: Fórmulas, Súmulas, Vocabulário"
            onChange={(event) => {
              setDeck(event.target.value);
              if (errors.deck) {
                setErrors((prev) => ({ ...prev, deck: undefined }));
              }
            }}
            aria-invalid={Boolean(errors.deck)}
            className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
          {errors.deck && (
            <p
              role="alert"
              className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.deck}</span>
            </p>
          )}
        </div>
      </div>

      {existingDecks.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-[var(--text-muted)]">Baralhos:</span>
          {existingDecks.slice(0, 6).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => {
                setDeck(name);
                if (errors.deck) {
                  setErrors((prev) => ({ ...prev, deck: undefined }));
                }
              }}
              className={[
                "rounded-full border px-2.5 py-0.5 text-xs transition-colors",
                deck.trim() === name
                  ? SELECTED_NEUTRAL_PILL
                  : UNSELECTED_NEUTRAL_PILL,
              ].join(" ")}
            >
              {name}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-1.5">
        <label
          htmlFor="flashcard-front-textarea"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Frente (pergunta ou conceito)
        </label>
        <textarea
          id="flashcard-front-textarea"
          rows={3}
          value={front}
          placeholder="Qual é a pergunta, definição ou gatilho de memória?"
          onChange={(event) => {
            setFront(event.target.value);
            if (errors.front) {
              setErrors((prev) => ({ ...prev, front: undefined }));
            }
          }}
          aria-invalid={Boolean(errors.front)}
          className="cs-input w-full resize-none rounded-xl px-3.5 py-2.5 text-sm leading-relaxed"
        />
        {errors.front && (
          <p
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.front}</span>
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="flashcard-back-textarea"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Verso (resposta)
        </label>
        <textarea
          id="flashcard-back-textarea"
          rows={4}
          value={back}
          placeholder="Escreva a resposta objetiva para conferência rápida."
          onChange={(event) => {
            setBack(event.target.value);
            if (errors.back) {
              setErrors((prev) => ({ ...prev, back: undefined }));
            }
          }}
          aria-invalid={Boolean(errors.back)}
          className="cs-input w-full resize-none rounded-xl px-3.5 py-2.5 text-sm leading-relaxed"
        />
        {errors.back && (
          <p
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.back}</span>
          </p>
        )}
      </div>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/* Interactive Flashcard Study Session                                        */
/* -------------------------------------------------------------------------- */

interface StudySessionContentProps {
  cards: Flashcard[];
  subjectMap: Map<string, Subject>;
  onRate: (id: string, rating: FlashcardRating) => void;
  onFinish: () => void;
}

function StudySessionContent({
  cards,
  subjectMap,
  onRate,
  onFinish,
}: StudySessionContentProps) {
  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);

  const isCompleted = index >= cards.length;
  const currentCard = isCompleted ? null : cards[index];
  const currentSubject = currentCard
    ? subjectMap.get(currentCard.subjectId)
    : undefined;

  const handleRate = useCallback(
    (rating: FlashcardRating) => {
      if (!currentCard) return;
      onRate(currentCard.id, rating);
      setReviewedCount((prev) => prev + 1);
      setIsFlipped(false);
      setIndex((prev) => prev + 1);
    },
    [currentCard, onRate]
  );

  useEffect(() => {
    if (isCompleted) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        return;
      }

      if (event.code === "Space" || event.key === " ") {
        if (tag === "BUTTON") return;
        event.preventDefault();
        setIsFlipped((prev) => !prev);
        return;
      }

      if (isFlipped) {
        if (event.key === "1") {
          event.preventDefault();
          handleRate("again");
        } else if (event.key === "2") {
          event.preventDefault();
          handleRate("hard");
        } else if (event.key === "3") {
          event.preventDefault();
          handleRate("good");
        } else if (event.key === "4") {
          event.preventDefault();
          handleRate("easy");
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isCompleted, isFlipped, handleRate]);

  if (isCompleted || !currentCard) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h3 className="mt-4 font-display text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          Sessão concluída
        </h3>
        <p className="mt-1.5 max-w-sm text-sm text-[var(--text-secondary)]">
          Você revisou{" "}
          <span className="tabular-nums font-semibold text-[var(--text-primary)]">
            {reviewedCount} {reviewedCount === 1 ? "cartão" : "cartões"}
          </span>{" "}
          e os próximos intervalos foram atualizados automaticamente.
        </p>
        <button
          type="button"
          onClick={onFinish}
          className="mt-6 rounded-full bg-[#BEF264] px-6 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a]"
        >
          Concluir
        </button>
      </div>
    );
  }

  const progressPct = Math.round(((index + 1) / cards.length) * 100);
  const hardDays = previewFlashcardIntervalDays(currentCard, "hard");
  const goodDays = previewFlashcardIntervalDays(currentCard, "good");
  const easyDays = previewFlashcardIntervalDays(currentCard, "easy");

  return (
    <div className="space-y-5">
      {/* Progress & Subject / Deck Metadata */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="tabular-nums text-xs font-medium text-[var(--text-secondary)]">
            Cartão {index + 1} de {cards.length}
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            {currentSubject && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-black/[0.03] px-2.5 py-0.5 text-xs font-medium text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.06]">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: currentSubject.color }}
                  aria-hidden="true"
                />
                {currentSubject.name}
              </span>
            )}
            <span className="inline-flex items-center rounded-full border border-black/[0.08] px-2.5 py-0.5 text-xs text-[var(--text-secondary)] dark:border-white/[0.10]">
              {currentCard.deck}
            </span>
          </div>
        </div>

        <div className="h-1 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
          <motion.div
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="h-full rounded-full bg-[var(--accent-lime-fill)]"
          />
        </div>
      </div>

      {/* 3D Flip Card */}
      <div style={{ perspective: 1200 }}>
        <motion.div
          key={currentCard.id}
          role="button"
          tabIndex={0}
          aria-pressed={isFlipped}
          aria-label={
            isFlipped
              ? "Verso do flashcard. Clique para ver a frente."
              : "Frente do flashcard. Clique para revelar a resposta."
          }
          onClick={() => setIsFlipped((prev) => !prev)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setIsFlipped((prev) => !prev);
            }
          }}
          initial={false}
          animate={{ rotateY: isFlipped ? 180 : 0 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformStyle: "preserve-3d" }}
          className="grid min-h-[240px] cursor-pointer select-none focus-visible:rounded-3xl"
        >
          {/* Front Face */}
          <div
            style={{ backfaceVisibility: "hidden" }}
            className="col-start-1 row-start-1 flex flex-col justify-between rounded-3xl border border-black/[0.09] bg-black/[0.025] p-6 dark:border-white/[0.10] dark:bg-white/[0.035]"
          >
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>Frente</span>
              <span>Clique ou pressione Espaço</span>
            </div>

            <div className="my-6 flex flex-1 items-center justify-center text-center">
              <p className="whitespace-pre-wrap font-display text-lg font-medium leading-relaxed text-[var(--text-primary)] sm:text-xl">
                {currentCard.front}
              </p>
            </div>

            <div className="flex justify-center">
              <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Virar cartão
              </span>
            </div>
          </div>

          {/* Back Face */}
          <div
            style={{
              backfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
            }}
            className="col-start-1 row-start-1 flex flex-col justify-between rounded-3xl border border-slate-900/[0.14] bg-slate-900/[0.04] p-6 dark:border-white/[0.16] dark:bg-white/[0.06]"
          >
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span className="font-medium text-[var(--accent-lime-text)]">
                Verso
              </span>
              <span>Avalie sua lembrança</span>
            </div>

            <div className="my-6 flex flex-1 items-center justify-center text-center">
              <p className="whitespace-pre-wrap text-base leading-relaxed text-[var(--text-primary)] sm:text-lg">
                {currentCard.back}
              </p>
            </div>

            <div className="flex justify-center">
              <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Voltar para a frente
              </span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Controls: Reveal or Rate */}
      {!isFlipped ? (
        <div className="flex flex-col items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setIsFlipped(true)}
            className="w-full rounded-full bg-[#BEF264] px-5 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a] sm:w-auto sm:min-w-[220px]"
          >
            Mostrar resposta
          </button>
        </div>
      ) : (
        <div className="space-y-2 pt-1">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => handleRate("again")}
              className="flex flex-col items-center justify-center rounded-full border border-rose-500/25 bg-rose-500/[0.06] px-3 py-2.5 text-center transition-colors hover:border-rose-500/45 hover:bg-rose-500/[0.12]"
            >
              <span className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                Errei
              </span>
              <span className="tabular-nums text-xs text-[var(--text-secondary)]">
                1d
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleRate("hard")}
              className="flex flex-col items-center justify-center rounded-full border border-amber-500/25 bg-amber-500/[0.06] px-3 py-2.5 text-center transition-colors hover:border-amber-500/45 hover:bg-amber-500/[0.12]"
            >
              <span className="text-sm font-semibold text-amber-700 dark:text-amber-300">
                Difícil
              </span>
              <span className="tabular-nums text-xs text-[var(--text-secondary)]">
                {hardDays}d
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleRate("good")}
              className="flex flex-col items-center justify-center rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-3 py-2.5 text-center transition-colors hover:bg-slate-900/[0.13] dark:border-white/[0.15] dark:bg-white/[0.12] dark:hover:bg-white/[0.18]"
            >
              <span className="text-sm font-semibold text-slate-950 dark:text-white">
                Bom
              </span>
              <span className="tabular-nums text-xs text-[var(--text-secondary)]">
                {goodDays}d
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleRate("easy")}
              className="flex flex-col items-center justify-center rounded-full border border-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] px-3 py-2.5 text-center transition-colors hover:opacity-90"
            >
              <span className="text-sm font-semibold text-[var(--accent-lime-text)]">
                Fácil
              </span>
              <span className="tabular-nums text-xs text-[var(--text-secondary)]">
                {easyDays}d
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Review List Row                                                            */
/* -------------------------------------------------------------------------- */

interface ReviewRowProps {
  item: ReviewItem;
  subject?: Subject;
  todayKey: string;
  onComplete: (item: ReviewItem) => void;
  onDelete: (id: string) => void;
}

function ReviewRow({
  item,
  subject,
  todayKey,
  onComplete,
  onDelete,
}: ReviewRowProps) {
  const bucket = getReviewBucket(item.dueDate, todayKey);
  const daysOverdue =
    bucket === "overdue" ? diffDaysBetweenKeys(item.dueDate, todayKey) : 0;
  const totalStages = Math.max(
    1,
    item.intervals.length || CLASSIC_REVIEW_INTERVALS.length
  );
  const currentStage = Math.min(item.intervalIndex + 1, totalStages);

  const dueLabel =
    bucket === "today"
      ? "Hoje"
      : bucket === "overdue"
        ? daysOverdue === 1
          ? "1 dia de atraso"
          : `${daysOverdue} dias de atraso`
        : formatShortPtBrDate(item.dueDate);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.18 }}
      className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: subject?.color ?? "#A3E635" }}
              aria-hidden="true"
            />
            <span>{subject?.name ?? "Matéria"}</span>
          </span>

          <span className="text-xs text-[var(--text-muted)]">·</span>

          <span className="tabular-nums text-xs text-[var(--text-muted)]">
            Etapa {currentStage}/{totalStages}
          </span>
        </div>

        <p className="truncate text-sm font-medium text-[var(--text-primary)]">
          {item.topic}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
        <span
          className={[
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium tabular-nums",
            bucket === "overdue"
              ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
              : bucket === "today"
                ? "bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]"
                : "bg-black/[0.04] text-[var(--text-secondary)] dark:bg-white/[0.06]",
          ].join(" ")}
        >
          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{dueLabel}</span>
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onComplete(item)}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-3.5 py-1.5 text-xs font-medium text-slate-950 transition-colors hover:bg-slate-900/[0.13] dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white dark:hover:bg-white/[0.18]"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Concluir</span>
          </button>

          <button
            type="button"
            onClick={() => onDelete(item.id)}
            aria-label={`Remover revisão ${item.topic}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Module                                                                */
/* -------------------------------------------------------------------------- */

export function ReviewsModule() {
  const {
    state,
    todayKey,
    updateProfile,
    addReview,
    completeReview,
    deleteReview,
    addFlashcard,
    updateFlashcard,
    deleteFlashcard,
    rateFlashcard,
  } = useStudy();

  const [activeTab, setActiveTab] = useState<ReviewsSubTab>("queue");

  // Sub-tab 1: Review Queue state
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("all");
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [modelModalOpen, setModelModalOpen] = useState(false);
  const [completionFeedback, setCompletionFeedback] = useState<string | null>(
    null
  );
  const feedbackTimerRef = useRef<number | null>(null);

  // Sub-tab 2: Flashcards state
  const [selectedSubjectFilter, setSelectedSubjectFilter] =
    useState<string>("all");
  const [flashcardModalOpen, setFlashcardModalOpen] = useState(false);
  const [editingFlashcard, setEditingFlashcard] = useState<Flashcard | null>(
    null
  );
  const [deletingFlashcard, setDeletingFlashcard] = useState<Flashcard | null>(
    null
  );
  const [studyQueue, setStudyQueue] = useState<Flashcard[] | null>(null);
  const [studySessionKey, setStudySessionKey] = useState(0);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    for (const sub of state.subjects) {
      map.set(sub.id, sub);
    }
    return map;
  }, [state.subjects]);

  // Review queue calculations
  const sortedReviews = useMemo(
    () =>
      [...state.reviews].sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [state.reviews]
  );

  const groupedReviews = useMemo(() => {
    const overdue: ReviewItem[] = [];
    const today: ReviewItem[] = [];
    const upcoming: ReviewItem[] = [];

    for (const item of sortedReviews) {
      const bucket = getReviewBucket(item.dueDate, todayKey);
      if (bucket === "overdue") overdue.push(item);
      else if (bucket === "today") today.push(item);
      else upcoming.push(item);
    }
    return { overdue, today, upcoming };
  }, [sortedReviews, todayKey]);

  const pendingReviewsTotal =
    groupedReviews.overdue.length + groupedReviews.today.length;

  const reviewModelLabel = useMemo(() => {
    if (
      state.profile.reviewModel === "custom" &&
      state.profile.customReviewIntervals.length > 0
    ) {
      return `Personalizado: ${state.profile.customReviewIntervals.join("/")}`;
    }
    return `Modelo: Clássico ${CLASSIC_REVIEW_INTERVALS.join("/")}`;
  }, [state.profile.reviewModel, state.profile.customReviewIntervals]);

  const handleCompleteReview = (item: ReviewItem) => {
    const activeIntervals =
      item.intervals.length > 0
        ? item.intervals
        : [...CLASSIC_REVIEW_INTERVALS];
    const nextIdx = Math.min(
      item.intervalIndex + 1,
      activeIntervals.length - 1
    );
    const nextDays = activeIntervals[nextIdx] ?? 30;
    const nextDateKey = addDaysToKey(todayKey, nextDays);

    completeReview(item.id);

    setCompletionFeedback(
      `"${item.topic}" concluída. Próxima revisão em ${formatShortPtBrDate(nextDateKey)} (+${nextDays}d).`
    );
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setCompletionFeedback(null);
      feedbackTimerRef.current = null;
    }, 3800);
  };

  // Flashcards calculations
  const activeSubjectFilter =
    selectedSubjectFilter !== "all" && !subjectMap.has(selectedSubjectFilter)
      ? "all"
      : selectedSubjectFilter;

  const filteredFlashcards = useMemo(() => {
    const base =
      activeSubjectFilter === "all"
        ? state.flashcards
        : state.flashcards.filter(
            (card) => card.subjectId === activeSubjectFilter
          );
    return [...base].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [state.flashcards, activeSubjectFilter]);

  const pendingFilteredFlashcards = useMemo(
    () => filteredFlashcards.filter((card) => card.dueDate <= todayKey),
    [filteredFlashcards, todayKey]
  );

  const totalDueFlashcards = useMemo(
    () => state.flashcards.filter((card) => card.dueDate <= todayKey).length,
    [state.flashcards, todayKey]
  );

  const existingDecks = useMemo(() => {
    const set = new Set<string>();
    for (const card of state.flashcards) {
      if (card.deck.trim()) set.add(card.deck.trim());
    }
    return Array.from(set);
  }, [state.flashcards]);

  const flashcardCountBySubject = useMemo(() => {
    const counts = new Map<string, number>();
    for (const card of state.flashcards) {
      counts.set(card.subjectId, (counts.get(card.subjectId) ?? 0) + 1);
    }
    return counts;
  }, [state.flashcards]);

  const launchStudySession = (cardsToStudy: Flashcard[]) => {
    if (cardsToStudy.length === 0) return;
    setStudyQueue(cardsToStudy);
    setStudySessionKey((prev) => prev + 1);
  };

  const handleCardClick = (clickedCard: Flashcard) => {
    const ordered = [
      clickedCard,
      ...filteredFlashcards.filter((card) => card.id !== clickedCard.id),
    ];
    launchStudySession(ordered);
  };

  const handleStartStudyCta = () => {
    if (pendingFilteredFlashcards.length > 0) {
      launchStudySession(pendingFilteredFlashcards);
    } else {
      launchStudySession(filteredFlashcards);
    }
  };

  const openCreateFlashcard = () => {
    setEditingFlashcard(null);
    setFlashcardModalOpen(true);
  };

  const openEditFlashcard = (card: Flashcard) => {
    setEditingFlashcard(card);
    setFlashcardModalOpen(true);
  };

  const handleSaveFlashcard = (payload: {
    subjectId: string;
    deck: string;
    front: string;
    back: string;
  }) => {
    if (editingFlashcard) {
      updateFlashcard(editingFlashcard.id, payload);
    } else {
      addFlashcard(payload);
    }
    setFlashcardModalOpen(false);
    setEditingFlashcard(null);
  };

  const reviewSections = useMemo<
    Array<{
      key: ReviewBucket;
      title: string;
      accentClass: string;
      items: ReviewItem[];
    }>
  >(() => {
    const overdueSection = {
      key: "overdue" as const,
      title: "Atrasadas",
      accentClass: "text-rose-600 dark:text-rose-400",
      items: groupedReviews.overdue,
    };
    const todaySection = {
      key: "today" as const,
      title: "Para hoje",
      accentClass: "text-[var(--accent-lime-text)]",
      items: groupedReviews.today,
    };
    const upcomingSection = {
      key: "upcoming" as const,
      title: "Próximas",
      accentClass: "text-[var(--text-secondary)]",
      items: groupedReviews.upcoming,
    };

    if (reviewFilter === "overdue") return [overdueSection];
    if (reviewFilter === "today") return [todaySection];
    if (reviewFilter === "upcoming") return [upcomingSection];

    return [overdueSection, todaySection, upcomingSection].filter(
      (section) => section.items.length > 0
    );
  }, [reviewFilter, groupedReviews]);

  const hasVisibleReviews = reviewSections.some(
    (section) => section.items.length > 0
  );

  return (
    <section className="space-y-6" aria-label="Revisões e Flashcards">
      {/* Header + Sub-tabs */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Revisões
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Fila de revisão espaçada e flashcards com estudo ativo.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Seções de revisão"
          className="inline-flex w-fit items-center gap-1 rounded-full border border-black/[0.08] bg-black/[0.025] p-1 dark:border-white/[0.08] dark:bg-white/[0.03]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "queue"}
            onClick={() => setActiveTab("queue")}
            className={[
              "inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
              activeTab === "queue"
                ? SELECTED_NEUTRAL_PILL
                : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
            ].join(" ")}
          >
            <span>Fila de Revisões</span>
            {pendingReviewsTotal > 0 && (
              <span className="tabular-nums text-xs text-[var(--text-muted)]">
                {pendingReviewsTotal}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "flashcards"}
            onClick={() => setActiveTab("flashcards")}
            className={[
              "inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
              activeTab === "flashcards"
                ? SELECTED_NEUTRAL_PILL
                : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
            ].join(" ")}
          >
            <span>Flashcards</span>
            {totalDueFlashcards > 0 && (
              <span className="tabular-nums text-xs text-[var(--text-muted)]">
                {totalDueFlashcards}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* Sub-tab 1: Fila de Revisões                                          */}
      {/* ==================================================================== */}
      {activeTab === "queue" && (
        <div className="space-y-5" role="tabpanel" aria-label="Fila de Revisões">
          {/* Top action bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-black/[0.03] px-3.5 py-1.5 text-xs font-medium tabular-nums text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.05]">
                <Calendar
                  className="h-3.5 w-3.5 text-[var(--text-secondary)]"
                  aria-hidden="true"
                />
                <span>{reviewModelLabel}</span>
              </span>

              <button
                type="button"
                onClick={() => setModelModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Configurar modelo</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setScheduleModalOpen(true)}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-full bg-[#BEF264] px-4 py-2 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a] sm:self-auto"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Agendar revisão</span>
            </button>
          </div>

          {/* Filter pills */}
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Filtrar revisões"
          >
            {(
              [
                {
                  id: "all" as const,
                  label: "Todas",
                  count: state.reviews.length,
                },
                {
                  id: "overdue" as const,
                  label: "Atrasadas",
                  count: groupedReviews.overdue.length,
                },
                {
                  id: "today" as const,
                  label: "Hoje",
                  count: groupedReviews.today.length,
                },
                {
                  id: "upcoming" as const,
                  label: "Próximas",
                  count: groupedReviews.upcoming.length,
                },
              ] as const
            ).map((pill) => {
              const selected = reviewFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setReviewFilter(pill.id)}
                  className={[
                    "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                    selected ? SELECTED_NEUTRAL_PILL : UNSELECTED_NEUTRAL_PILL,
                  ].join(" ")}
                >
                  <span>{pill.label}</span>
                  <span className="tabular-nums text-[var(--text-secondary)]">{pill.count}</span>
                </button>
              );
            })}
          </div>

          {/* Brief completion feedback */}
          <AnimatePresence>
            {completionFeedback && (
              <motion.div
                role="status"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="flex items-center gap-2.5 rounded-2xl border border-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] px-4 py-2.5 text-sm text-[var(--accent-lime-text)]"
              >
                <CheckCircle2
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{completionFeedback}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Review groups / empty state */}
          {!hasVisibleReviews ? (
            <GlassCard className="flex flex-col items-center justify-center py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-black/[0.08] bg-black/[0.03] text-[var(--text-secondary)] dark:border-white/[0.10] dark:bg-white/[0.05]">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 font-display text-base font-semibold text-[var(--text-primary)]">
                {reviewFilter === "all"
                  ? "Nenhuma revisão agendada"
                  : reviewFilter === "overdue"
                    ? "Nenhuma revisão atrasada"
                    : reviewFilter === "today"
                      ? "Nenhuma revisão pendente para hoje"
                      : "Nenhuma revisão futura agendada"}
              </h2>
              <p className="mt-1 max-w-sm text-sm text-[var(--text-secondary)]">
                {reviewFilter === "all"
                  ? "Agende seus tópicos estudados para manter a retenção alta nos ciclos espaçados."
                  : "Tudo em dia neste filtro. Você pode alternar para Todas ou agendar um novo tópico."}
              </p>
            </GlassCard>
          ) : (
            <div className="space-y-4">
              {reviewSections.map((section) => (
                <GlassCard key={section.key} className="space-y-3">
                  <div className="flex items-center justify-between border-b border-black/[0.06] pb-3 dark:border-white/[0.07]">
                    <h2
                      className={`font-display text-sm font-semibold ${section.accentClass}`}
                    >
                      {section.title}
                    </h2>
                    <span className="tabular-nums text-xs text-[var(--text-muted)]">
                      {section.items.length}{" "}
                      {section.items.length === 1 ? "item" : "itens"}
                    </span>
                  </div>

                  <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
                    <AnimatePresence initial={false}>
                      {section.items.map((item) => (
                        <ReviewRow
                          key={item.id}
                          item={item}
                          subject={subjectMap.get(item.subjectId)}
                          todayKey={todayKey}
                          onComplete={handleCompleteReview}
                          onDelete={deleteReview}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                </GlassCard>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* Sub-tab 2: Flashcards (100% free & unlocked)                         */}
      {/* ==================================================================== */}
      {activeTab === "flashcards" && (
        <div className="space-y-5" role="tabpanel" aria-label="Flashcards">
          {/* Header actions & subject filter */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Filtrar flashcards por matéria"
            >
              <button
                type="button"
                aria-pressed={activeSubjectFilter === "all"}
                onClick={() => setSelectedSubjectFilter("all")}
                className={[
                  "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                  activeSubjectFilter === "all"
                    ? SELECTED_NEUTRAL_PILL
                    : UNSELECTED_NEUTRAL_PILL,
                ].join(" ")}
              >
                <span>Todas</span>
                <span className="tabular-nums text-[var(--text-secondary)]">
                  {state.flashcards.length}
                </span>
              </button>

              {state.subjects.map((subject) => {
                const count = flashcardCountBySubject.get(subject.id) ?? 0;
                const selected = activeSubjectFilter === subject.id;
                return (
                  <button
                    key={subject.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedSubjectFilter(subject.id)}
                    className={[
                      "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                      selected ? SELECTED_NEUTRAL_PILL : UNSELECTED_NEUTRAL_PILL,
                    ].join(" ")}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: subject.color }}
                      aria-hidden="true"
                    />
                    <span className="max-w-[140px] truncate">{subject.name}</span>
                    <span className="tabular-nums text-[var(--text-secondary)]">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={filteredFlashcards.length === 0}
                onClick={handleStartStudyCta}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-4 py-2 text-sm font-medium text-slate-950 transition-colors hover:bg-slate-900/[0.13] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white dark:hover:bg-white/[0.18]"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span className="tabular-nums">
                  {pendingFilteredFlashcards.length > 0
                    ? `Estudar pendentes (${pendingFilteredFlashcards.length})`
                    : `Estudar baralho (${filteredFlashcards.length})`}
                </span>
              </button>

              <button
                type="button"
                onClick={openCreateFlashcard}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#BEF264] px-4 py-2 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Novo flashcard</span>
              </button>
            </div>
          </div>

          {/* Flashcards Grid or Empty State */}
          {filteredFlashcards.length === 0 ? (
            <GlassCard className="flex flex-col items-center justify-center py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-black/[0.08] bg-black/[0.03] text-[var(--text-secondary)] dark:border-white/[0.10] dark:bg-white/[0.05]">
                <Layers className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 font-display text-base font-semibold text-[var(--text-primary)]">
                Nenhum flashcard encontrado
              </h2>
              <p className="mt-1 max-w-sm text-sm text-[var(--text-secondary)]">
                Crie cartões de pergunta e resposta para praticar recordação ativa com agendamento espaçado.
              </p>
            </GlassCard>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredFlashcards.map((card) => {
                const subject = subjectMap.get(card.subjectId);
                const isDue = card.dueDate <= todayKey;

                return (
                  <GlassCard
                    key={card.id}
                    interactive
                    className="group flex flex-col justify-between gap-4"
                  >
                    {/* Card top row: metadata + actions */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: subject?.color ?? "#A3E635",
                            }}
                            aria-hidden="true"
                          />
                          <span className="max-w-[120px] truncate">
                            {subject?.name ?? "Matéria"}
                          </span>
                        </span>

                        <span className="rounded-full border border-black/[0.08] px-2 py-0.5 text-xs text-[var(--text-muted)] dark:border-white/[0.10]">
                          {card.deck}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => openEditFlashcard(card)}
                          aria-label={`Editar flashcard ${card.front}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingFlashcard(card)}
                          aria-label={`Excluir flashcard ${card.front}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Clickable study body */}
                    <button
                      type="button"
                      onClick={() => handleCardClick(card)}
                      className="flex flex-1 flex-col justify-between gap-4 text-left focus-visible:rounded-xl"
                    >
                      <p className="line-clamp-3 text-sm font-medium leading-relaxed text-[var(--text-primary)]">
                        {card.front}
                      </p>

                      <div className="flex items-center justify-between gap-2 border-t border-black/[0.06] pt-3 dark:border-white/[0.07]">
                        <span
                          className={[
                            "inline-flex items-center gap-1.5 text-xs font-medium tabular-nums",
                            isDue
                              ? "text-[var(--accent-lime-text)]"
                              : "text-[var(--text-muted)]",
                          ].join(" ")}
                        >
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {isDue
                              ? "Revisar hoje"
                              : `Próxima: ${formatShortPtBrDate(card.dueDate)}`}
                          </span>
                        </span>

                        <span className="text-xs font-medium text-[var(--text-secondary)] transition-colors group-hover:text-[var(--text-primary)]">
                          Estudar
                        </span>
                      </div>
                    </button>
                  </GlassCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* Modal 1: Manual Schedule Review                                      */}
      {/* ==================================================================== */}
      <GlassModal
        open={scheduleModalOpen}
        onClose={() => setScheduleModalOpen(false)}
        title="Agendar revisão"
        description="Adicione um tópico manualmente à sua fila de repetição espaçada."
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setScheduleModalOpen(false)}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form={SCHEDULE_REVIEW_FORM_ID}
              disabled={state.subjects.length === 0}
              className="rounded-full bg-[#BEF264] px-5 py-2 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Agendar revisão
            </button>
          </div>
        }
      >
        <ScheduleReviewForm
          key={scheduleModalOpen ? "schedule-open" : "schedule-closed"}
          subjects={state.subjects}
          todayKey={todayKey}
          onSave={(payload) => {
            addReview(payload);
            setScheduleModalOpen(false);
          }}
        />
      </GlassModal>

      {/* ==================================================================== */}
      {/* Modal 2: Spaced Repetition Model                                     */}
      {/* ==================================================================== */}
      <GlassModal
        open={modelModalOpen}
        onClose={() => setModelModalOpen(false)}
        title="Modelo de revisão espaçada"
        description="Escolha os intervalos aplicados automaticamente às novas revisões."
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setModelModalOpen(false)}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form={REVIEW_MODEL_FORM_ID}
              className="rounded-full bg-[#BEF264] px-5 py-2 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a]"
            >
              Salvar modelo
            </button>
          </div>
        }
      >
        <ReviewModelForm
          key={modelModalOpen ? "model-open" : "model-closed"}
          initialMode={state.profile.reviewModel}
          initialCustomIntervals={state.profile.customReviewIntervals}
          onSave={(payload) => {
            updateProfile(payload);
            setModelModalOpen(false);
          }}
        />
      </GlassModal>

      {/* ==================================================================== */}
      {/* Modal 3: Create / Edit Flashcard                                     */}
      {/* ==================================================================== */}
      <GlassModal
        open={flashcardModalOpen}
        onClose={() => {
          setFlashcardModalOpen(false);
          setEditingFlashcard(null);
        }}
        title={editingFlashcard ? "Editar flashcard" : "Novo flashcard"}
        description={
          editingFlashcard
            ? "Ajuste a pergunta, resposta ou organização deste cartão."
            : "Crie um cartão objetivo para revisar por recordação ativa."
        }
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setFlashcardModalOpen(false);
                setEditingFlashcard(null);
              }}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form={FLASHCARD_FORM_ID}
              disabled={state.subjects.length === 0}
              className="rounded-full bg-[#BEF264] px-5 py-2 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {editingFlashcard ? "Salvar alterações" : "Criar flashcard"}
            </button>
          </div>
        }
      >
        <FlashcardModalForm
          key={editingFlashcard?.id ?? "new-flashcard"}
          subjects={state.subjects}
          existingDecks={existingDecks}
          initialCard={editingFlashcard}
          defaultSubjectId={
            activeSubjectFilter !== "all"
              ? activeSubjectFilter
              : (state.subjects[0]?.id ?? "")
          }
          onSave={handleSaveFlashcard}
        />
      </GlassModal>

      {/* ==================================================================== */}
      {/* Modal 4: Delete Flashcard Confirm                                    */}
      {/* ==================================================================== */}
      <GlassModal
        open={Boolean(deletingFlashcard)}
        onClose={() => setDeletingFlashcard(null)}
        title="Excluir flashcard"
        description="Esta ação remove o cartão permanentemente do baralho."
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setDeletingFlashcard(null)}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                if (deletingFlashcard) {
                  deleteFlashcard(deletingFlashcard.id);
                }
                setDeletingFlashcard(null);
              }}
              className="rounded-full bg-rose-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-500"
            >
              Excluir cartão
            </button>
          </div>
        }
      >
        {deletingFlashcard && (
          <p className="text-sm text-[var(--text-secondary)]">
            Deseja excluir o cartão{" "}
            <span className="font-medium text-[var(--text-primary)]">
              &ldquo;{deletingFlashcard.front}&rdquo;
            </span>
            ?
          </p>
        )}
      </GlassModal>

      {/* ==================================================================== */}
      {/* Modal 5: Interactive Flashcard Study Session                         */}
      {/* ==================================================================== */}
      <GlassModal
        open={Boolean(studyQueue && studyQueue.length > 0)}
        onClose={() => setStudyQueue(null)}
        title="Estudo de Flashcards"
        description="Teste sua lembrança antes de revelar o verso."
        maxWidthClass="max-w-xl"
      >
        {studyQueue && studyQueue.length > 0 && (
          <StudySessionContent
            key={studySessionKey}
            cards={studyQueue}
            subjectMap={subjectMap}
            onRate={rateFlashcard}
            onFinish={() => setStudyQueue(null)}
          />
        )}
      </GlassModal>
    </section>
  );
}
