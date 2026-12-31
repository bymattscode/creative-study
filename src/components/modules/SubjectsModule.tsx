"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  FileWarning,
  GraduationCap,
  ListChecks,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { diffDaysBetweenKeys, formatShortPtBrDate } from "@/lib/date-utils";
import { computeSubjectEffectiveWeight } from "@/lib/schedule-generator";
import {
  DIFFICULTY_LABELS,
  DIFFICULTY_WEIGHTS,
  EXAM_KIND_LABELS,
  SUBJECT_COLORS,
  SUBJECT_DIFFICULTY_ORDER,
  type ErrorNotebookEntry,
  type ExamKind,
  type Subject,
  type SubjectDifficulty,
  type SubjectExam,
} from "@/lib/storage";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassModal } from "@/components/ui/GlassModal";

type SubjectWorkspaceTab = "topics" | "exams" | "errors";

const SUBJECT_FORM_ID = "creative-study-subject-form";
const EXAM_FORM_ID = "creative-study-exam-form";
const ERROR_NOTE_FORM_ID = "creative-study-error-note-form";

const EXAM_KINDS: ExamKind[] = ["prova", "trabalho", "simulado"];

const ELEVATED_SELECTED_CLASS =
  "bg-slate-900/[0.08] text-slate-950 border-slate-900/[0.14] dark:bg-white/[0.12] dark:text-white dark:border-white/[0.15]";

const NEUTRAL_BUTTON_CLASS =
  "border border-black/[0.10] bg-black/[0.03] text-[var(--text-primary)] transition-colors hover:border-black/[0.16] hover:bg-black/[0.06] disabled:opacity-40 disabled:cursor-not-allowed dark:border-white/[0.10] dark:bg-white/[0.05] dark:hover:border-white/[0.18] dark:hover:bg-white/[0.10]";

const PRIMARY_LIME_BUTTON_CLASS =
  "bg-[#BEF264] text-[#050507] shadow-none transition-colors hover:bg-[#D9F99D] disabled:opacity-40 disabled:cursor-not-allowed";

const EXAM_KIND_BADGE_STYLES: Record<ExamKind, string> = {
  prova:
    "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-300",
  trabalho:
    "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300",
  simulado:
    "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:border-violet-400/25 dark:bg-violet-400/10 dark:text-violet-300",
};

function formatDecimalNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function formatWeeklyHours(hours: number): string {
  return `${formatDecimalNumber(hours)}h/sem`;
}

function formatExamCountdown(days: number): string {
  if (days === 0) return "Hoje";
  if (days === 1) return "Em 1 dia";
  if (days > 1) return `Em ${days} dias`;
  if (days === -1) return "Há 1 dia";
  return `Há ${Math.abs(days)} dias`;
}

function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(year, month - 1, day, 12, 0, 0);
  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
}

/* -------------------------------------------------------------------------- */
/* Subject Create / Edit Modal Form                                           */
/* -------------------------------------------------------------------------- */

interface SubjectFormErrors {
  name?: string;
  weeklyTargetHours?: string;
}

interface SubjectModalFormProps {
  initialSubject: Subject | null;
  onSave: (payload: {
    name: string;
    color: string;
    difficulty: SubjectDifficulty;
    weeklyTargetHours: number;
  }) => void;
}

function SubjectModalForm({ initialSubject, onSave }: SubjectModalFormProps) {
  const [name, setName] = useState(initialSubject?.name ?? "");
  const [color, setColor] = useState<string>(
    initialSubject?.color ?? SUBJECT_COLORS[0].hex
  );
  const [difficulty, setDifficulty] = useState<SubjectDifficulty>(
    initialSubject?.difficulty ?? "medio"
  );
  const [weeklyTargetHours, setWeeklyTargetHours] = useState<string>(
    String(initialSubject?.weeklyTargetHours ?? 3)
  );
  const [errors, setErrors] = useState<SubjectFormErrors>({});

  const selectedColorMeta = useMemo(
    () => SUBJECT_COLORS.find((item) => item.hex === color) ?? SUBJECT_COLORS[0],
    [color]
  );

  const adjustWeeklyHours = (delta: number) => {
    const parsed = Number.parseFloat(weeklyTargetHours.replace(",", "."));
    const base = Number.isFinite(parsed) ? parsed : 3;
    const next = Math.min(40, Math.max(0.5, Math.round((base + delta) * 2) / 2));
    setWeeklyTargetHours(String(next));
    if (errors.weeklyTargetHours) {
      setErrors((prev) => ({ ...prev, weeklyTargetHours: undefined }));
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = name.trim();
    const parsedHours = Number.parseFloat(weeklyTargetHours.replace(",", "."));
    const nextErrors: SubjectFormErrors = {};

    if (!cleanName) {
      nextErrors.name = "Informe o nome da matéria.";
    } else if (cleanName.length > 60) {
      nextErrors.name = "Use no máximo 60 caracteres.";
    }

    if (!Number.isFinite(parsedHours)) {
      nextErrors.weeklyTargetHours = "Informe a meta semanal em horas.";
    } else if (parsedHours < 0.5 || parsedHours > 40) {
      nextErrors.weeklyTargetHours = "Escolha um valor entre 0.5h e 40h por semana.";
    } else if (Math.abs(parsedHours * 2 - Math.round(parsedHours * 2)) > 0.001) {
      nextErrors.weeklyTargetHours = "Use incrementos de 0.5h (ex: 2.5, 3, 3.5).";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      name: cleanName,
      color,
      difficulty,
      weeklyTargetHours: Math.round(parsedHours * 2) / 2,
    });
  };

  return (
    <form
      id={SUBJECT_FORM_ID}
      noValidate
      onSubmit={handleSubmit}
      className="space-y-5"
    >
      {/* Subject Name */}
      <div className="space-y-1.5">
        <label
          htmlFor="subject-name-input"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Nome da matéria
        </label>
        <input
          id="subject-name-input"
          type="text"
          value={name}
          maxLength={70}
          placeholder="Ex: Cálculo II, Direito Constitucional"
          onChange={(event) => {
            setName(event.target.value);
            if (errors.name) {
              setErrors((prev) => ({ ...prev, name: undefined }));
            }
          }}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "subject-name-error" : undefined}
          className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm"
        />
        {errors.name && (
          <p
            id="subject-name-error"
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.name}</span>
          </p>
        )}
      </div>

      {/* Color Swatch Picker */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-[var(--text-primary)]">
            Cor de identificação
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: color }}
              aria-hidden="true"
            />
            {selectedColorMeta.label}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Cor da matéria"
          className="flex flex-wrap items-center gap-2.5"
        >
          {SUBJECT_COLORS.map((swatch) => {
            const isSelected = swatch.hex === color;
            return (
              <button
                key={swatch.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={swatch.label}
                onClick={() => setColor(swatch.hex)}
                className={[
                  "relative flex h-9 w-9 items-center justify-center rounded-full border transition-transform duration-150 hover:scale-105",
                  isSelected
                    ? "border-slate-950/35 ring-2 ring-slate-950/20 dark:border-white/50 dark:ring-white/25"
                    : "border-black/[0.08] dark:border-white/[0.12]",
                ].join(" ")}
                style={{ backgroundColor: swatch.hex }}
              >
                {isSelected && (
                  <Check
                    className="h-4 w-4 text-[#050507]"
                    strokeWidth={2.5}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Difficulty Selector */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-[var(--text-primary)]">
            Dificuldade no cronograma
          </span>
          <span className="tabular-nums text-xs text-[var(--text-secondary)]">
            Peso {DIFFICULTY_WEIGHTS[difficulty]} de 5
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Dificuldade da matéria"
          className="flex flex-wrap gap-2"
        >
          {SUBJECT_DIFFICULTY_ORDER.map((level) => {
            const isSelected = difficulty === level;
            const weight = DIFFICULTY_WEIGHTS[level];
            return (
              <button
                key={level}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setDifficulty(level)}
                className={[
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  isSelected
                    ? ELEVATED_SELECTED_CLASS
                    : "border-black/[0.08] bg-transparent text-[var(--text-secondary)] hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.09] dark:hover:bg-white/[0.06]",
                ].join(" ")}
              >
                <span>{DIFFICULTY_LABELS[level]}</span>
                <span className="tabular-nums text-[11px] opacity-70">
                  {weight}
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          Matérias mais difíceis recebem maior prioridade na distribuição semanal automática.
        </p>
      </div>

      {/* Weekly Target Hours */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="subject-weekly-hours-input"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Meta semanal (horas)
          </label>
          <span className="text-xs text-[var(--text-muted)]">
            Incrementos de 0.5h
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => adjustWeeklyHours(-0.5)}
            aria-label="Diminuir 0.5 hora da meta semanal"
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-medium ${NEUTRAL_BUTTON_CLASS}`}
          >
            -
          </button>
          <input
            id="subject-weekly-hours-input"
            type="number"
            inputMode="decimal"
            step="0.5"
            min="0.5"
            max="40"
            value={weeklyTargetHours}
            placeholder="3.5"
            onChange={(event) => {
              setWeeklyTargetHours(event.target.value);
              if (errors.weeklyTargetHours) {
                setErrors((prev) => ({ ...prev, weeklyTargetHours: undefined }));
              }
            }}
            aria-invalid={Boolean(errors.weeklyTargetHours)}
            aria-describedby={
              errors.weeklyTargetHours ? "subject-weekly-hours-error" : undefined
            }
            className="cs-input min-w-0 flex-1 rounded-xl px-3.5 py-2 text-center text-sm tabular-nums"
          />
          <button
            type="button"
            onClick={() => adjustWeeklyHours(0.5)}
            aria-label="Aumentar 0.5 hora na meta semanal"
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-medium ${NEUTRAL_BUTTON_CLASS}`}
          >
            +
          </button>
        </div>

        {errors.weeklyTargetHours && (
          <p
            id="subject-weekly-hours-error"
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.weeklyTargetHours}</span>
          </p>
        )}
      </div>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/* Exam Create / Edit Modal Form                                              */
/* -------------------------------------------------------------------------- */

interface ExamFormErrors {
  title?: string;
  date?: string;
  weight?: string;
}

interface ExamModalFormProps {
  initialExam: SubjectExam | null;
  todayKey: string;
  onSave: (payload: Omit<SubjectExam, "id">) => void;
}

function ExamModalForm({ initialExam, todayKey, onSave }: ExamModalFormProps) {
  const [title, setTitle] = useState(initialExam?.title ?? "");
  const [date, setDate] = useState(initialExam?.date ?? todayKey);
  const [kind, setKind] = useState<ExamKind>(initialExam?.kind ?? "prova");
  const [weight, setWeight] = useState(String(initialExam?.weight ?? 2));
  const [notes, setNotes] = useState(initialExam?.notes ?? "");
  const [errors, setErrors] = useState<ExamFormErrors>({});

  const isWithinNextSevenDays = useMemo(() => {
    if (!isValidDateKey(date)) return false;
    const delta = diffDaysBetweenKeys(todayKey, date);
    return delta >= 0 && delta <= 7;
  }, [date, todayKey]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    const cleanNotes = notes.trim();
    const parsedWeight = Number.parseFloat(weight.replace(",", "."));
    const nextErrors: ExamFormErrors = {};

    if (!cleanTitle) {
      nextErrors.title = "Informe o título da avaliação.";
    } else if (cleanTitle.length > 80) {
      nextErrors.title = "Use no máximo 80 caracteres.";
    }

    if (!date || !isValidDateKey(date)) {
      nextErrors.date = "Informe uma data válida.";
    }

    if (!Number.isFinite(parsedWeight) || parsedWeight < 0.5 || parsedWeight > 10) {
      nextErrors.weight = "Informe um peso entre 0.5 e 10.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      title: cleanTitle,
      date,
      kind,
      weight: Math.round(parsedWeight * 10) / 10,
      notes: cleanNotes ? cleanNotes : undefined,
    });
  };

  return (
    <form
      id={EXAM_FORM_ID}
      noValidate
      onSubmit={handleSubmit}
      className="space-y-4"
    >
      {/* Title */}
      <div className="space-y-1.5">
        <label
          htmlFor="exam-title-input"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Título da avaliação
        </label>
        <input
          id="exam-title-input"
          type="text"
          value={title}
          maxLength={90}
          placeholder="Ex: P1 de Integrais, Simulado Geral"
          onChange={(event) => {
            setTitle(event.target.value);
            if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
          }}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? "exam-title-error" : undefined}
          className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm"
        />
        {errors.title && (
          <p
            id="exam-title-error"
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.title}</span>
          </p>
        )}
      </div>

      {/* Kind Pills */}
      <div className="space-y-2">
        <span className="block text-sm font-medium text-[var(--text-primary)]">
          Tipo
        </span>
        <div
          role="radiogroup"
          aria-label="Tipo de avaliação"
          className="flex flex-wrap gap-2"
        >
          {EXAM_KINDS.map((option) => {
            const isSelected = kind === option;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setKind(option)}
                className={[
                  "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                  isSelected
                    ? ELEVATED_SELECTED_CLASS
                    : "border-black/[0.08] bg-transparent text-[var(--text-secondary)] hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.09] dark:hover:bg-white/[0.06]",
                ].join(" ")}
              >
                {EXAM_KIND_LABELS[option]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Date & Weight */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="exam-date-input"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Data
          </label>
          <input
            id="exam-date-input"
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
            }}
            aria-invalid={Boolean(errors.date)}
            aria-describedby={errors.date ? "exam-date-error" : undefined}
            className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm tabular-nums"
          />
          {errors.date && (
            <p
              id="exam-date-error"
              role="alert"
              className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.date}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="exam-weight-input"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Peso (0.5 a 10)
          </label>
          <input
            id="exam-weight-input"
            type="number"
            inputMode="decimal"
            step="0.5"
            min="0.5"
            max="10"
            value={weight}
            placeholder="2"
            onChange={(event) => {
              setWeight(event.target.value);
              if (errors.weight) {
                setErrors((prev) => ({ ...prev, weight: undefined }));
              }
            }}
            aria-invalid={Boolean(errors.weight)}
            aria-describedby={errors.weight ? "exam-weight-error" : undefined}
            className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm tabular-nums"
          />
          {errors.weight && (
            <p
              id="exam-weight-error"
              role="alert"
              className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.weight}</span>
            </p>
          )}
        </div>
      </div>

      {isWithinNextSevenDays && (
        <div className="cs-subcard flex items-start gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
          <CalendarClock
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
            aria-hidden="true"
          />
          <p>
            Avaliação nos próximos 7 dias: o cronograma automático adiciona{" "}
            <span className="font-semibold text-[var(--text-primary)]">+2</span>{" "}
            no peso de prioridade desta matéria.
          </p>
        </div>
      )}

      {/* Optional Notes */}
      <div className="space-y-1.5">
        <label
          htmlFor="exam-notes-input"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Observações (opcional)
        </label>
        <textarea
          id="exam-notes-input"
          rows={3}
          value={notes}
          maxLength={240}
          placeholder="Conteúdos cobrados, sala, formato da prova..."
          onChange={(event) => setNotes(event.target.value)}
          className="cs-input w-full resize-none rounded-xl px-3.5 py-2.5 text-sm"
        />
      </div>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/* Error Notebook Modal Form                                                  */
/* -------------------------------------------------------------------------- */

interface ErrorNoteFormErrors {
  topic?: string;
  mistake?: string;
  correction?: string;
}

interface ErrorNoteModalFormProps {
  suggestedTopics: string[];
  todayKey: string;
  onSave: (payload: Omit<ErrorNotebookEntry, "id" | "resolved">) => void;
}

function ErrorNoteModalForm({
  suggestedTopics,
  todayKey,
  onSave,
}: ErrorNoteModalFormProps) {
  const [topic, setTopic] = useState("");
  const [mistake, setMistake] = useState("");
  const [correction, setCorrection] = useState("");
  const [errors, setErrors] = useState<ErrorNoteFormErrors>({});

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanTopic = topic.trim();
    const cleanMistake = mistake.trim();
    const cleanCorrection = correction.trim();
    const nextErrors: ErrorNoteFormErrors = {};

    if (!cleanTopic) {
      nextErrors.topic = "Informe o tópico relacionado ao erro.";
    } else if (cleanTopic.length > 80) {
      nextErrors.topic = "Use no máximo 80 caracteres.";
    }

    if (!cleanMistake) {
      nextErrors.mistake = "Descreva o que você errou.";
    } else if (cleanMistake.length > 400) {
      nextErrors.mistake = "Use no máximo 400 caracteres.";
    }

    if (!cleanCorrection) {
      nextErrors.correction = "Registre como corrigir na próxima vez.";
    } else if (cleanCorrection.length > 400) {
      nextErrors.correction = "Use no máximo 400 caracteres.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      topic: cleanTopic,
      mistake: cleanMistake,
      correction: cleanCorrection,
      date: todayKey,
    });
  };

  return (
    <form
      id={ERROR_NOTE_FORM_ID}
      noValidate
      onSubmit={handleSubmit}
      className="space-y-4"
    >
      <div className="space-y-1.5">
        <label
          htmlFor="error-topic-input"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Tópico
        </label>
        <input
          id="error-topic-input"
          type="text"
          value={topic}
          maxLength={90}
          placeholder="Ex: Integração por partes, Princípios fundamentais"
          onChange={(event) => {
            setTopic(event.target.value);
            if (errors.topic) setErrors((prev) => ({ ...prev, topic: undefined }));
          }}
          aria-invalid={Boolean(errors.topic)}
          aria-describedby={errors.topic ? "error-topic-error" : undefined}
          className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm"
        />
        {suggestedTopics.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {suggestedTopics.slice(0, 5).map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => {
                  setTopic(suggestion);
                  if (errors.topic) {
                    setErrors((prev) => ({ ...prev, topic: undefined }));
                  }
                }}
                className="rounded-full border border-black/[0.08] bg-black/[0.03] px-2.5 py-1 text-xs text-[var(--text-secondary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--text-primary)] dark:border-white/[0.09] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
        {errors.topic && (
          <p
            id="error-topic-error"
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
          htmlFor="error-mistake-input"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          O que errei
        </label>
        <textarea
          id="error-mistake-input"
          rows={3}
          value={mistake}
          maxLength={420}
          placeholder="Descreva o deslize, conceito confundido ou pegadinha da questão."
          onChange={(event) => {
            setMistake(event.target.value);
            if (errors.mistake) {
              setErrors((prev) => ({ ...prev, mistake: undefined }));
            }
          }}
          aria-invalid={Boolean(errors.mistake)}
          aria-describedby={errors.mistake ? "error-mistake-error" : undefined}
          className="cs-input w-full resize-none rounded-xl px-3.5 py-2.5 text-sm"
        />
        {errors.mistake && (
          <p
            id="error-mistake-error"
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.mistake}</span>
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="error-correction-input"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Como corrigir
        </label>
        <textarea
          id="error-correction-input"
          rows={3}
          value={correction}
          maxLength={420}
          placeholder="Regra prática, passo a passo correto ou ponto de atenção para revisar."
          onChange={(event) => {
            setCorrection(event.target.value);
            if (errors.correction) {
              setErrors((prev) => ({ ...prev, correction: undefined }));
            }
          }}
          aria-invalid={Boolean(errors.correction)}
          aria-describedby={
            errors.correction ? "error-correction-error" : undefined
          }
          className="cs-input w-full resize-none rounded-xl px-3.5 py-2.5 text-sm"
        />
        {errors.correction && (
          <p
            id="error-correction-error"
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.correction}</span>
          </p>
        )}
      </div>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Subjects Module                                                       */
/* -------------------------------------------------------------------------- */

export function SubjectsModule() {
  const {
    state,
    todayKey,
    addSubject,
    updateSubject,
    deleteSubject,
    addTopic,
    toggleTopic,
    deleteTopic,
    addSubjectExam,
    updateSubjectExam,
    deleteSubjectExam,
    addErrorNote,
    toggleErrorNoteResolved,
    deleteErrorNote,
    launchFocusSession,
  } = useStudy();

  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(
    () => state.subjects[0]?.id ?? null
  );
  const [activeTab, setActiveTab] = useState<SubjectWorkspaceTab>("topics");

  // Topic quick-add & spaced review notice
  const [newTopicTitle, setNewTopicTitle] = useState("");
  const [topicError, setTopicError] = useState<string | null>(null);
  const [spacedNoticeTopic, setSpacedNoticeTopic] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);

  // Modals
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [deletingSubject, setDeletingSubject] = useState<Subject | null>(null);

  const [examModalOpen, setExamModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<SubjectExam | null>(null);

  const [errorModalOpen, setErrorModalOpen] = useState(false);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const activeSubject = useMemo(() => {
    if (state.subjects.length === 0) return null;
    return (
      state.subjects.find((subject) => subject.id === selectedSubjectId) ??
      state.subjects[0]
    );
  }, [state.subjects, selectedSubjectId]);

  const headerSummary = useMemo(() => {
    let completed = 0;
    let total = 0;
    for (const subject of state.subjects) {
      total += subject.topics.length;
      completed += subject.topics.filter((topic) => topic.completed).length;
    }
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {
      subjectCount: state.subjects.length,
      completed,
      total,
      percent,
    };
  }, [state.subjects]);

  const activeEffectiveWeight = useMemo(() => {
    if (!activeSubject) return null;
    return computeSubjectEffectiveWeight(activeSubject, todayKey);
  }, [activeSubject, todayKey]);

  const activeTopicStats = useMemo(() => {
    if (!activeSubject) return { completed: 0, total: 0, percent: 0 };
    const total = activeSubject.topics.length;
    const completed = activeSubject.topics.filter((t) => t.completed).length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { completed, total, percent };
  }, [activeSubject]);

  const sortedActiveExams = useMemo(() => {
    if (!activeSubject) return [];
    return [...activeSubject.exams].sort((a, b) => a.date.localeCompare(b.date));
  }, [activeSubject]);

  const activeErrorStats = useMemo(() => {
    if (!activeSubject) return { pending: 0, resolved: 0, total: 0 };
    const total = activeSubject.errorNotes.length;
    const resolved = activeSubject.errorNotes.filter((n) => n.resolved).length;
    return { pending: total - resolved, resolved, total };
  }, [activeSubject]);

  const clearSpacedNotice = () => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setSpacedNoticeTopic(null);
  };

  const handleSelectSubject = (subjectId: string) => {
    setSelectedSubjectId(subjectId);
    setNewTopicTitle("");
    setTopicError(null);
    clearSpacedNotice();
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      workspaceRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  };

  const openCreateSubjectModal = () => {
    setEditingSubject(null);
    setSubjectModalOpen(true);
  };

  const openEditSubjectModal = (subject: Subject) => {
    setEditingSubject(subject);
    setSubjectModalOpen(true);
  };

  const handleSaveSubject = (payload: {
    name: string;
    color: string;
    difficulty: SubjectDifficulty;
    weeklyTargetHours: number;
  }) => {
    if (editingSubject) {
      updateSubject(editingSubject.id, payload);
    } else {
      const createdId = addSubject(payload);
      setSelectedSubjectId(createdId);
      setActiveTab("topics");
    }
    setSubjectModalOpen(false);
    setEditingSubject(null);
  };

  const handleConfirmDeleteSubject = () => {
    if (!deletingSubject) return;
    deleteSubject(deletingSubject.id);
    if (selectedSubjectId === deletingSubject.id) {
      setSelectedSubjectId(null);
    }
    setDeletingSubject(null);
  };

  const handleAddTopicSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeSubject) return;
    const clean = newTopicTitle.trim();
    if (!clean) {
      setTopicError("Digite o nome do tópico para adicionar.");
      return;
    }
    if (clean.length > 100) {
      setTopicError("Use no máximo 100 caracteres.");
      return;
    }
    addTopic(activeSubject.id, clean);
    setNewTopicTitle("");
    setTopicError(null);
  };

  const handleToggleTopic = (subjectId: string, topicId: string, currentlyCompleted: boolean, topicTitle: string) => {
    toggleTopic(subjectId, topicId);
    if (!currentlyCompleted) {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      setSpacedNoticeTopic(topicTitle);
      noticeTimerRef.current = window.setTimeout(() => {
        setSpacedNoticeTopic(null);
        noticeTimerRef.current = null;
      }, 6000);
    }
  };

  const openCreateExamModal = () => {
    setEditingExam(null);
    setExamModalOpen(true);
  };

  const openEditExamModal = (exam: SubjectExam) => {
    setEditingExam(exam);
    setExamModalOpen(true);
  };

  const handleSaveExam = (payload: Omit<SubjectExam, "id">) => {
    if (!activeSubject) return;
    if (editingExam) {
      updateSubjectExam(activeSubject.id, editingExam.id, payload);
    } else {
      addSubjectExam(activeSubject.id, payload);
    }
    setExamModalOpen(false);
    setEditingExam(null);
  };

  const handleSaveErrorNote = (
    payload: Omit<ErrorNotebookEntry, "id" | "resolved">
  ) => {
    if (!activeSubject) return;
    addErrorNote(activeSubject.id, payload);
    setErrorModalOpen(false);
  };

  return (
    <section className="space-y-6" aria-label="Matérias">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Matérias
          </h1>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[var(--text-secondary)]">
            <span className="tabular-nums">
              {headerSummary.subjectCount}{" "}
              {headerSummary.subjectCount === 1 ? "matéria" : "matérias"} ·{" "}
              {headerSummary.completed} de {headerSummary.total} tópicos dominados
            </span>
            {headerSummary.total > 0 && (
              <span className="inline-flex items-center rounded-full border border-slate-900/[0.12] bg-slate-900/[0.06] px-2.5 py-0.5 text-xs font-medium tabular-nums text-[var(--text-primary)] dark:border-white/[0.12] dark:bg-white/[0.08]">
                {headerSummary.percent}%
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateSubjectModal}
          className={`inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-full px-4 py-2.5 text-sm font-semibold sm:self-auto ${PRIMARY_LIME_BUTTON_CLASS}`}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Nova matéria</span>
        </button>
      </div>

      {/* Empty State or 2-Panel Workspace */}
      {state.subjects.length === 0 || !activeSubject ? (
        <GlassCard className="flex flex-col items-center justify-center py-14 text-center">
          <div className="cs-subcard flex h-12 w-12 items-center justify-center rounded-2xl text-[var(--text-secondary)]">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-base font-semibold text-[var(--text-primary)]">
            Nenhuma matéria cadastrada
          </h2>
          <p className="mt-1 max-w-md text-sm text-[var(--text-secondary)]">
            Adicione suas disciplinas com nível de dificuldade e meta semanal para acompanhar tópicos, provas e caderno de erros.
          </p>
          <button
            type="button"
            onClick={openCreateSubjectModal}
            className={`mt-5 inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${ELEVATED_SELECTED_CLASS}`}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Criar primeira matéria</span>
          </button>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {/* Left Panel: Subject List */}
          <GlassCard
            padding="sm"
            className="space-y-3 lg:col-span-4"
            aria-label="Lista de matérias"
          >
            <div className="flex items-center justify-between px-1.5 pt-0.5">
              <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Suas matérias
              </h2>
              <span className="tabular-nums text-xs text-[var(--text-muted)]">
                {state.subjects.length}{" "}
                {state.subjects.length === 1 ? "ativa" : "ativas"}
              </span>
            </div>

            <ul className="space-y-2.5" aria-label="Disciplinas cadastradas">
              {state.subjects.map((subject) => {
                const isSelected = subject.id === activeSubject.id;
                const weightInfo = computeSubjectEffectiveWeight(
                  subject,
                  todayKey
                );
                const totalTopics = subject.topics.length;
                const completedTopics = subject.topics.filter(
                  (t) => t.completed
                ).length;
                const masteryPct =
                  totalTopics > 0
                    ? Math.round((completedTopics / totalTopics) * 100)
                    : 0;

                return (
                  <li key={subject.id}>
                    <div
                      className={[
                        "rounded-2xl border p-3.5 transition-colors duration-150",
                        isSelected
                          ? ELEVATED_SELECTED_CLASS
                          : "cs-subcard hover:border-black/[0.14] hover:bg-black/[0.04] dark:hover:border-white/[0.14] dark:hover:bg-white/[0.05]",
                      ].join(" ")}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleSelectSubject(subject.id)}
                          aria-current={isSelected ? "true" : undefined}
                          className="min-w-0 flex-1 text-left focus-visible:outline-none"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: subject.color }}
                              aria-hidden="true"
                            />
                            <span className="truncate font-display text-sm font-semibold text-[var(--text-primary)]">
                              {subject.name}
                            </span>
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => openEditSubjectModal(subject)}
                            aria-label={`Editar ${subject.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.08]"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingSubject(subject)}
                            aria-label={`Excluir ${subject.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSelectSubject(subject.id)}
                        className="mt-2.5 block w-full space-y-2.5 text-left focus-visible:outline-none"
                      >
                        {/* Pills row */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] bg-black/[0.03] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] dark:border-white/[0.10] dark:bg-white/[0.04]">
                            <span>{DIFFICULTY_LABELS[subject.difficulty]}</span>
                            <span className="opacity-60">·</span>
                            <span className="tabular-nums">
                              Peso {weightInfo.baseWeight}
                            </span>
                          </span>

                          {weightInfo.hasUpcomingExam && (
                            <span className="inline-flex items-center rounded-full border border-rose-500/25 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium tabular-nums text-rose-700 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-300">
                              +2 Prova
                            </span>
                          )}

                          <span className="ml-auto text-[11px] font-medium tabular-nums text-[var(--text-muted)]">
                            {formatWeeklyHours(subject.weeklyTargetHours)}
                          </span>
                        </div>

                        {/* Mastery bar */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="tabular-nums text-[var(--text-muted)]">
                              {completedTopics}/{totalTopics}{" "}
                              {totalTopics === 1 ? "tópico" : "tópicos"}
                            </span>
                            <span className="tabular-nums font-medium text-[var(--text-primary)]">
                              {masteryPct}%
                            </span>
                          </div>
                          <div
                            role="progressbar"
                            aria-valuenow={masteryPct}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={`Domínio em ${subject.name}`}
                            className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/[0.09]"
                          >
                            <motion.div
                              initial={false}
                              animate={{ width: `${masteryPct}%` }}
                              transition={{
                                duration: 0.3,
                                ease: [0.22, 1, 0.36, 1],
                              }}
                              className="h-full rounded-full"
                              style={{ backgroundColor: subject.color }}
                            />
                          </div>
                        </div>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </GlassCard>

          {/* Right Panel: Opened Subject Workspace */}
          <div ref={workspaceRef} className="scroll-mt-24 lg:col-span-8">
            <GlassCard className="space-y-6">
              {/* Opened Subject Header */}
              <div className="flex flex-col gap-4 border-b border-black/[0.06] pb-5 dark:border-white/[0.08] sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-2">
                  <div className="flex items-center gap-3">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full"
                      style={{ backgroundColor: activeSubject.color }}
                      aria-hidden="true"
                    />
                    <h2 className="truncate font-display text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                      {activeSubject.name}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-black/[0.03] px-2.5 py-1 font-medium text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.05]">
                      <span>{DIFFICULTY_LABELS[activeSubject.difficulty]}</span>
                      <span className="opacity-50">·</span>
                      <span className="tabular-nums">
                        Peso {activeEffectiveWeight?.baseWeight ?? 3}
                      </span>
                    </span>

                    {activeEffectiveWeight?.hasUpcomingExam && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/25 bg-rose-500/10 px-2.5 py-1 font-medium tabular-nums text-rose-700 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-300">
                        +2 Prova (Peso {activeEffectiveWeight.totalWeight})
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-black/[0.03] px-2.5 py-1 tabular-nums text-[var(--text-secondary)] dark:border-white/[0.10] dark:bg-white/[0.04]">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        Meta: {formatWeeklyHours(activeSubject.weeklyTargetHours)}
                      </span>
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      launchFocusSession({
                        subjectId: activeSubject.id,
                        type: "teoria",
                      })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${ELEVATED_SELECTED_CLASS}`}
                  >
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>Estudar agora</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditSubjectModal(activeSubject)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium ${NEUTRAL_BUTTON_CLASS}`}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Editar</span>
                  </button>
                </div>
              </div>

              {/* Internal Subject Tabs */}
              <div
                role="tablist"
                aria-label={`Seções de ${activeSubject.name}`}
                className="flex flex-wrap gap-2"
              >
                {(
                  [
                    {
                      id: "topics" as const,
                      label: "Tópicos / Módulos",
                      count: `${activeTopicStats.completed}/${activeTopicStats.total}`,
                      icon: ListChecks,
                    },
                    {
                      id: "exams" as const,
                      label: "Provas e Trabalhos",
                      count: String(sortedActiveExams.length),
                      icon: GraduationCap,
                    },
                    {
                      id: "errors" as const,
                      label: "Caderno de Erros",
                      count: String(activeErrorStats.total),
                      icon: FileWarning,
                    },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const isSelected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      id={`subject-tab-${tab.id}`}
                      aria-selected={isSelected}
                      aria-controls={`subject-panel-${tab.id}`}
                      onClick={() => setActiveTab(tab.id)}
                      className={[
                        "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm",
                        isSelected
                          ? ELEVATED_SELECTED_CLASS
                          : "border-transparent bg-transparent text-[var(--text-secondary)] hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.06]",
                      ].join(" ")}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{tab.label}</span>
                      <span className="tabular-nums rounded-full bg-black/[0.06] px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)] dark:bg-white/[0.08]">
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Tab 1: Tópicos / Módulos */}
              {activeTab === "topics" && (
                <div
                  role="tabpanel"
                  id="subject-panel-topics"
                  aria-labelledby="subject-tab-topics"
                  className="space-y-4"
                >
                  {/* Mastery Progress */}
                  <div className="cs-subcard rounded-2xl p-4">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-medium text-[var(--text-secondary)]">
                        Progresso de domínio ({activeTopicStats.completed} de{" "}
                        {activeTopicStats.total}{" "}
                        {activeTopicStats.total === 1 ? "tópico" : "tópicos"})
                      </span>
                      <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                        {activeTopicStats.percent}%
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-valuenow={activeTopicStats.percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Domínio total de ${activeSubject.name}`}
                      className="mt-2 h-2 w-full overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/[0.09]"
                    >
                      <motion.div
                        initial={false}
                        animate={{ width: `${activeTopicStats.percent}%` }}
                        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                        className="h-full rounded-full"
                        style={{ backgroundColor: activeSubject.color }}
                      />
                    </div>
                  </div>

                  {/* Quick-Add Topic Form */}
                  <form
                    noValidate
                    onSubmit={handleAddTopicSubmit}
                    className="space-y-1.5"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <label htmlFor="quick-add-topic-input" className="sr-only">
                        Novo tópico para {activeSubject.name}
                      </label>
                      <input
                        id="quick-add-topic-input"
                        type="text"
                        value={newTopicTitle}
                        maxLength={110}
                        placeholder="Adicionar novo tópico ou módulo..."
                        onChange={(event) => {
                          setNewTopicTitle(event.target.value);
                          if (topicError) setTopicError(null);
                        }}
                        aria-invalid={Boolean(topicError)}
                        aria-describedby={
                          topicError ? "quick-add-topic-error" : undefined
                        }
                        className="cs-input min-w-0 flex-1 rounded-xl px-3.5 py-2.5 text-sm"
                      />
                      <button
                        type="submit"
                        className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-medium transition-colors sm:text-sm ${ELEVATED_SELECTED_CLASS}`}
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>Adicionar</span>
                      </button>
                    </div>
                    {topicError && (
                      <p
                        id="quick-add-topic-error"
                        role="alert"
                        className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
                      >
                        <AlertCircle
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{topicError}</span>
                      </p>
                    )}
                  </form>

                  {/* Spaced Review Confirmation Notice */}
                  <AnimatePresence>
                    {spacedNoticeTopic && (
                      <motion.div
                        role="status"
                        aria-live="polite"
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18 }}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <CheckCircle2
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            Revisão espaçada agendada (1, 7 e 30 dias):{" "}
                            <strong className="font-semibold">
                              {spacedNoticeTopic}
                            </strong>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={clearSpacedNotice}
                          aria-label="Fechar aviso"
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-emerald-500/15"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Topic Checklist */}
                  {activeSubject.topics.length === 0 ? (
                    <div className="cs-subcard flex flex-col items-center justify-center rounded-2xl px-5 py-10 text-center">
                      <ListChecks
                        className="h-5 w-5 text-[var(--text-muted)]"
                        aria-hidden="true"
                      />
                      <p className="mt-2.5 text-sm font-medium text-[var(--text-primary)]">
                        Nenhum tópico cadastrado ainda
                      </p>
                      <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
                        Adicione os capítulos ou módulos acima. Ao marcar um tópico como dominado, uma revisão espaçada (1, 7 e 30 dias) é agendada automaticamente.
                      </p>
                    </div>
                  ) : (
                    <ul
                      className="space-y-2"
                      aria-label={`Tópicos de ${activeSubject.name}`}
                    >
                      <AnimatePresence initial={false}>
                        {activeSubject.topics.map((topic) => (
                          <motion.li
                            key={topic.id}
                            layout
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.16 }}
                            className="cs-subcard group flex items-center justify-between gap-3 rounded-2xl px-3.5 py-3 transition-colors hover:border-black/[0.14] dark:hover:border-white/[0.14]"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleTopic(
                                  activeSubject.id,
                                  topic.id,
                                  topic.completed,
                                  topic.title
                                )
                              }
                              aria-pressed={topic.completed}
                              className="flex min-w-0 flex-1 items-center gap-3 text-left"
                            >
                              <span
                                className={[
                                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                                  topic.completed
                                    ? "border-transparent text-[#050507]"
                                    : "border-black/[0.20] bg-transparent dark:border-white/[0.22]",
                                ].join(" ")}
                                style={
                                  topic.completed
                                    ? { backgroundColor: activeSubject.color }
                                    : undefined
                                }
                                aria-hidden="true"
                              >
                                {topic.completed && (
                                  <Check className="h-3.5 w-3.5" strokeWidth={2.75} />
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <span
                                  className={[
                                    "block truncate text-sm transition-colors",
                                    topic.completed
                                      ? "text-[var(--text-muted)] line-through"
                                      : "text-[var(--text-primary)]",
                                  ].join(" ")}
                                >
                                  {topic.title}
                                </span>
                                {topic.completed && topic.completedAt && (
                                  <span className="mt-0.5 block text-[11px] tabular-nums text-[var(--text-muted)]">
                                    Dominado em {formatShortPtBrDate(topic.completedAt)}
                                  </span>
                                )}
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                deleteTopic(activeSubject.id, topic.id)
                              }
                              aria-label={`Remover tópico ${topic.title}`}
                              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </motion.li>
                        ))}
                      </AnimatePresence>
                    </ul>
                  )}
                </div>
              )}

              {/* Tab 2: Provas e Trabalhos */}
              {activeTab === "exams" && (
                <div
                  role="tabpanel"
                  id="subject-panel-exams"
                  aria-labelledby="subject-tab-exams"
                  className="space-y-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-[var(--text-secondary)]">
                      Avaliações dentro de 7 dias adicionam{" "}
                      <span className="font-semibold text-[var(--text-primary)]">
                        +2
                      </span>{" "}
                      de prioridade automática no cronograma semanal.
                    </p>
                    <button
                      type="button"
                      onClick={openCreateExamModal}
                      className={`inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-full border px-3.5 py-2 text-xs font-medium transition-colors sm:self-auto ${ELEVATED_SELECTED_CLASS}`}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Nova avaliação</span>
                    </button>
                  </div>

                  {sortedActiveExams.length === 0 ? (
                    <div className="cs-subcard flex flex-col items-center justify-center rounded-2xl px-5 py-10 text-center">
                      <GraduationCap
                        className="h-5 w-5 text-[var(--text-muted)]"
                        aria-hidden="true"
                      />
                      <p className="mt-2.5 text-sm font-medium text-[var(--text-primary)]">
                        Nenhuma avaliação agendada
                      </p>
                      <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
                        Cadastre provas, trabalhos ou simulados para acompanhar a contagem regressiva e priorizar os estudos na semana certa.
                      </p>
                    </div>
                  ) : (
                    <ul
                      className="space-y-2.5"
                      aria-label={`Avaliações de ${activeSubject.name}`}
                    >
                      {sortedActiveExams.map((exam) => {
                        const daysDiff = diffDaysBetweenKeys(todayKey, exam.date);
                        const isUpcomingBoost = daysDiff >= 0 && daysDiff <= 7;
                        const isPast = daysDiff < 0;

                        return (
                          <li
                            key={exam.id}
                            className="cs-subcard rounded-2xl p-4 transition-colors hover:border-black/[0.14] dark:hover:border-white/[0.14]"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 space-y-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${EXAM_KIND_BADGE_STYLES[exam.kind]}`}
                                  >
                                    {EXAM_KIND_LABELS[exam.kind]}
                                  </span>

                                  <span
                                    className={[
                                      "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium tabular-nums",
                                      isUpcomingBoost
                                        ? "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-300"
                                        : "border-black/[0.08] bg-black/[0.03] text-[var(--text-secondary)] dark:border-white/[0.10] dark:bg-white/[0.04]",
                                    ].join(" ")}
                                  >
                                    {formatExamCountdown(daysDiff)}
                                  </span>

                                  {isUpcomingBoost && (
                                    <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                                      +2 no cronograma
                                    </span>
                                  )}
                                </div>

                                <h3
                                  className={[
                                    "font-display text-sm font-semibold",
                                    isPast
                                      ? "text-[var(--text-muted)]"
                                      : "text-[var(--text-primary)]",
                                  ].join(" ")}
                                >
                                  {exam.title}
                                </h3>

                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                                  <span className="tabular-nums">
                                    {formatShortPtBrDate(exam.date)}
                                  </span>
                                  <span className="opacity-50">·</span>
                                  <span className="tabular-nums">
                                    Peso {formatDecimalNumber(exam.weight)}
                                  </span>
                                </div>

                                {exam.notes && (
                                  <p className="pt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                                    {exam.notes}
                                  </p>
                                )}
                              </div>

                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditExamModal(exam)}
                                  aria-label={`Editar avaliação ${exam.title}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07]"
                                >
                                  <Pencil
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    deleteSubjectExam(activeSubject.id, exam.id)
                                  }
                                  aria-label={`Excluir avaliação ${exam.title}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                                >
                                  <Trash2
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </button>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}

              {/* Tab 3: Caderno de Erros */}
              {activeTab === "errors" && (
                <div
                  role="tabpanel"
                  id="subject-panel-errors"
                  aria-labelledby="subject-tab-errors"
                  className="space-y-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                      {activeErrorStats.pending}{" "}
                      {activeErrorStats.pending === 1
                        ? "erro em revisão"
                        : "erros em revisão"}{" "}
                      · {activeErrorStats.resolved}{" "}
                      {activeErrorStats.resolved === 1
                        ? "dominado"
                        : "dominados"}
                    </p>
                    <button
                      type="button"
                      onClick={() => setErrorModalOpen(true)}
                      className={`inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-full border px-3.5 py-2 text-xs font-medium transition-colors sm:self-auto ${ELEVATED_SELECTED_CLASS}`}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Registrar erro</span>
                    </button>
                  </div>

                  {activeSubject.errorNotes.length === 0 ? (
                    <div className="cs-subcard flex flex-col items-center justify-center rounded-2xl px-5 py-10 text-center">
                      <FileWarning
                        className="h-5 w-5 text-[var(--text-muted)]"
                        aria-hidden="true"
                      />
                      <p className="mt-2.5 text-sm font-medium text-[var(--text-primary)]">
                        Caderno de erros vazio
                      </p>
                      <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
                        Registre questões difíceis e como corrigi-las para transformar erros recorrentes em pontos garantidos.
                      </p>
                    </div>
                  ) : (
                    <ul
                      className="space-y-3"
                      aria-label={`Caderno de erros de ${activeSubject.name}`}
                    >
                      {activeSubject.errorNotes.map((note) => (
                        <li
                          key={note.id}
                          className={[
                            "cs-subcard rounded-2xl p-4 transition-opacity",
                            note.resolved ? "opacity-75" : "",
                          ].join(" ")}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-black/[0.03] px-2.5 py-0.5 text-xs font-medium text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.05]">
                                {note.topic}
                              </span>
                              <span className="tabular-nums text-xs text-[var(--text-muted)]">
                                {formatShortPtBrDate(note.date)}
                              </span>
                              {note.resolved && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300">
                                  <Check className="h-3 w-3" aria-hidden="true" />
                                  <span>Dominado</span>
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  toggleErrorNoteResolved(
                                    activeSubject.id,
                                    note.id
                                  )
                                }
                                aria-pressed={note.resolved}
                                className={[
                                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                                  note.resolved
                                    ? ELEVATED_SELECTED_CLASS
                                    : NEUTRAL_BUTTON_CLASS,
                                ].join(" ")}
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>
                                  {note.resolved ? "Dominado" : "Marcar dominado"}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  deleteErrorNote(activeSubject.id, note.id)
                                }
                                aria-label={`Excluir registro de erro sobre ${note.topic}`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                              >
                                <Trash2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </div>

                          <div className="mt-3 grid grid-cols-1 gap-3 border-t border-black/[0.06] pt-3 dark:border-white/[0.07] sm:grid-cols-2">
                            <div className="space-y-1">
                              <p className="text-xs font-medium text-[var(--text-muted)]">
                                O que errei
                              </p>
                              <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                                {note.mistake}
                              </p>
                            </div>

                            <div className="space-y-1">
                              <p className="text-xs font-medium text-[var(--text-muted)]">
                                Como corrigir
                              </p>
                              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                                {note.correction}
                              </p>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </GlassCard>
          </div>
        </div>
      )}

      {/* Create / Edit Subject Modal */}
      <GlassModal
        open={subjectModalOpen}
        onClose={() => {
          setSubjectModalOpen(false);
          setEditingSubject(null);
        }}
        title={editingSubject ? "Editar matéria" : "Nova matéria"}
        description={
          editingSubject
            ? "Ajuste nome, cor, dificuldade e meta semanal desta disciplina."
            : "Configure a disciplina para integrar tópicos, revisões e cronograma."
        }
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setSubjectModalOpen(false);
                setEditingSubject(null);
              }}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form={SUBJECT_FORM_ID}
              className={`rounded-full px-5 py-2 text-sm font-semibold ${PRIMARY_LIME_BUTTON_CLASS}`}
            >
              {editingSubject ? "Salvar alterações" : "Criar matéria"}
            </button>
          </div>
        }
      >
        <SubjectModalForm
          key={editingSubject?.id ?? "new-subject"}
          initialSubject={editingSubject}
          onSave={handleSaveSubject}
        />
      </GlassModal>

      {/* Delete Subject Confirmation Modal */}
      <GlassModal
        open={Boolean(deletingSubject)}
        onClose={() => setDeletingSubject(null)}
        title="Excluir matéria"
        description="Esta ação remove a disciplina e todos os registros vinculados a ela."
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setDeletingSubject(null)}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirmDeleteSubject}
              className="rounded-full bg-rose-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Excluir matéria
            </button>
          </div>
        }
      >
        {deletingSubject && (
          <div className="space-y-3 text-sm text-[var(--text-secondary)]">
            <div className="cs-subcard flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5">
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: deletingSubject.color }}
                aria-hidden="true"
              />
              <span className="font-semibold text-[var(--text-primary)]">
                {deletingSubject.name}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              Os tópicos, provas, anotações do caderno de erros, blocos semanais e revisões espaçadas desta matéria serão removidos permanentemente.
            </p>
          </div>
        )}
      </GlassModal>

      {/* Create / Edit Exam Modal */}
      <GlassModal
        open={examModalOpen && Boolean(activeSubject)}
        onClose={() => {
          setExamModalOpen(false);
          setEditingExam(null);
        }}
        title={editingExam ? "Editar avaliação" : "Nova avaliação"}
        description={
          activeSubject
            ? `Agende uma prova, trabalho ou simulado em ${activeSubject.name}.`
            : undefined
        }
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setExamModalOpen(false);
                setEditingExam(null);
              }}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form={EXAM_FORM_ID}
              className={`rounded-full px-5 py-2 text-sm font-semibold ${PRIMARY_LIME_BUTTON_CLASS}`}
            >
              {editingExam ? "Salvar avaliação" : "Adicionar avaliação"}
            </button>
          </div>
        }
      >
        <ExamModalForm
          key={editingExam?.id ?? "new-exam"}
          initialExam={editingExam}
          todayKey={todayKey}
          onSave={handleSaveExam}
        />
      </GlassModal>

      {/* Register Error Note Modal */}
      <GlassModal
        open={errorModalOpen && Boolean(activeSubject)}
        onClose={() => setErrorModalOpen(false)}
        title="Registrar erro"
        description={
          activeSubject
            ? `Adicione um ponto de melhoria no caderno de erros de ${activeSubject.name}.`
            : undefined
        }
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setErrorModalOpen(false)}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form={ERROR_NOTE_FORM_ID}
              className={`rounded-full px-5 py-2 text-sm font-semibold ${PRIMARY_LIME_BUTTON_CLASS}`}
            >
              Salvar registro
            </button>
          </div>
        }
      >
        <ErrorNoteModalForm
          key={activeSubject ? `new-err-${activeSubject.id}-${errorModalOpen}` : "closed"}
          suggestedTopics={
            activeSubject ? activeSubject.topics.map((t) => t.title) : []
          }
          todayKey={todayKey}
          onSave={handleSaveErrorNote}
        />
      </GlassModal>
    </section>
  );
}
