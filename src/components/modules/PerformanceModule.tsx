"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Plus,
  Scale,
  Target,
  Trash2,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import {
  MONTH_FULL,
  WEEKDAY_SHORT,
  formatMinutesAsHours,
  formatShortPtBrDate,
  getMondayWeekdayIndex,
  getWeekDateKeys,
  parseDateKey,
  toDateKey,
} from "@/lib/date-utils";
import type { Subject } from "@/lib/storage";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassModal } from "@/components/ui/GlassModal";
import { GlassSelect, type GlassSelectOption } from "@/components/ui/GlassSelect";
import {
  SubjectRadarChart,
  type SubjectRadarDatum,
} from "@/components/ui/SubjectRadarChart";

const QUESTION_FORM_ID = "performance-question-log-form";

type RadarMode = "hours" | "mastery";

const ELEVATED_SELECTED_CLASS =
  "bg-slate-900/[0.08] text-slate-950 border-slate-900/[0.14] dark:bg-white/[0.12] dark:text-white dark:border-white/[0.15]";

const PRIMARY_LIME_BUTTON_CLASS =
  "bg-[#B8FF00] text-[#09090B] shadow-none transition-colors hover:bg-[#c5ff29] disabled:bg-slate-900/[0.08] disabled:text-slate-400 disabled:hover:bg-slate-900/[0.08] dark:disabled:bg-white/[0.08] dark:disabled:text-zinc-500 dark:disabled:hover:bg-white/[0.08] disabled:cursor-not-allowed";

const INTENSITY_CLASSES = [
  "bg-black/[0.05] text-[var(--text-muted)] dark:bg-white/[0.05]",
  "bg-[#65A30D]/20 text-[var(--text-primary)] dark:bg-[#B8FF00]/20",
  "bg-[#65A30D]/40 text-[var(--text-primary)] dark:bg-[#B8FF00]/40",
  "bg-[#65A30D]/70 text-white dark:bg-[#B8FF00]/70 dark:text-[#09090B]",
  "bg-[#65A30D] font-semibold text-white dark:bg-[#B8FF00] dark:text-[#09090B]",
] as const;

const LEGEND_SWATCH_CLASSES = [
  "bg-black/[0.05] dark:bg-white/[0.05]",
  "bg-[#65A30D]/20 dark:bg-[#B8FF00]/20",
  "bg-[#65A30D]/40 dark:bg-[#B8FF00]/40",
  "bg-[#65A30D]/70 dark:bg-[#B8FF00]/70",
  "bg-[#65A30D] dark:bg-[#B8FF00]",
] as const;

function getIntensityLevel(minutes: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0;
  if (minutes < 30) return 1;
  if (minutes < 60) return 2;
  if (minutes < 120) return 3;
  return 4;
}

function createShortSubjectLabel(name: string): string {
  const clean = name.trim();
  if (clean.length <= 12) return clean;
  const words = clean.split(/\s+/);
  if (words.length >= 2 && words[0].length <= 10) {
    const secondPart = words[1].slice(0, 3);
    const candidate = `${words[0]} ${secondPart}.`;
    if (candidate.length <= 14) return candidate;
  }
  return `${clean.slice(0, 11)}.`;
}

interface QuestionFormErrors {
  subjectId?: string;
  correct?: string;
  total?: string;
  date?: string;
}

function QuestionLogModalForm({ onClose }: { onClose: () => void }) {
  const { state, todayKey, addQuestionLog } = useStudy();

  const [subjectId, setSubjectId] = useState<string>(
    () => state.subjects[0]?.id ?? ""
  );
  const [correctInput, setCorrectInput] = useState<string>("");
  const [totalInput, setTotalInput] = useState<string>("");
  const [topic, setTopic] = useState<string>("");
  const [date, setDate] = useState<string>(todayKey);
  const [errors, setErrors] = useState<QuestionFormErrors>({});

  const subjectOptions: GlassSelectOption[] = useMemo(
    () =>
      state.subjects.map((subject) => ({
        value: subject.id,
        label: subject.name,
        colorHex: subject.color,
      })),
    [state.subjects]
  );

  const previewRate = useMemo(() => {
    if (correctInput.trim() === "" || totalInput.trim() === "") return null;
    const correct = Number(correctInput);
    const total = Number(totalInput);
    if (
      !Number.isInteger(correct) ||
      !Number.isInteger(total) ||
      correct < 0 ||
      total < 1 ||
      correct > total
    ) {
      return null;
    }
    return Math.round((correct / total) * 100);
  }, [correctInput, totalInput]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: QuestionFormErrors = {};

    if (!subjectId) {
      nextErrors.subjectId = "Selecione uma matéria para vincular o registro.";
    }

    const correctTrimmed = correctInput.trim();
    const totalTrimmed = totalInput.trim();
    const parsedCorrect = Number(correctTrimmed);
    const parsedTotal = Number(totalTrimmed);

    const isCorrectValid =
      correctTrimmed !== "" &&
      /^\d+$/.test(correctTrimmed) &&
      Number.isInteger(parsedCorrect) &&
      parsedCorrect >= 0;

    const isTotalValid =
      totalTrimmed !== "" &&
      /^\d+$/.test(totalTrimmed) &&
      Number.isInteger(parsedTotal) &&
      parsedTotal >= 1;

    if (!isCorrectValid) {
      nextErrors.correct = "Informe um número inteiro igual ou maior que 0.";
    }

    if (!isTotalValid) {
      nextErrors.total = "Informe um total inteiro de pelo menos 1 questão.";
    }

    if (isCorrectValid && isTotalValid && parsedCorrect > parsedTotal) {
      nextErrors.correct =
        "O número de acertos não pode ser maior que o total de questões.";
    }

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      nextErrors.date = "Informe uma data válida.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    addQuestionLog({
      subjectId,
      correct: parsedCorrect,
      total: parsedTotal,
      date,
      topic: topic.trim() || undefined,
    });

    onClose();
  };

  return (
    <form
      id={QUESTION_FORM_ID}
      noValidate
      onSubmit={handleSubmit}
      className="space-y-4"
    >
      {/* Subject */}
      <div className="space-y-1.5">
        <label
          htmlFor="qlog-subject"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Matéria
        </label>
        <GlassSelect
          id="qlog-subject"
          value={subjectId}
          onChange={(val) => {
            setSubjectId(val);
            if (errors.subjectId) {
              setErrors((prev) => ({ ...prev, subjectId: undefined }));
            }
          }}
          options={subjectOptions}
          placeholder="Selecione a matéria"
          disabled={subjectOptions.length === 0}
        />
        {subjectOptions.length === 0 && (
          <p className="text-xs text-[var(--text-muted)]">
            Cadastre pelo menos uma matéria em Matérias antes de registrar
            questões.
          </p>
        )}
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

      {/* Correct / Total */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="qlog-correct"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Acertos
          </label>
          <input
            id="qlog-correct"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={correctInput}
            onChange={(e) => {
              setCorrectInput(e.target.value);
              if (errors.correct) {
                setErrors((prev) => ({ ...prev, correct: undefined }));
              }
            }}
            placeholder="Ex.: 18"
            className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm tabular-nums"
          />
          {errors.correct && (
            <p
              role="alert"
              className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.correct}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="qlog-total"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Total de questões
          </label>
          <input
            id="qlog-total"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={totalInput}
            onChange={(e) => {
              setTotalInput(e.target.value);
              if (errors.total || errors.correct) {
                setErrors((prev) => ({
                  ...prev,
                  total: undefined,
                  correct: undefined,
                }));
              }
            }}
            placeholder="Ex.: 20"
            className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm tabular-nums"
          />
          {errors.total && (
            <p
              role="alert"
              className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.total}</span>
            </p>
          )}
        </div>
      </div>

      {previewRate !== null && (
        <div className="cs-subcard flex items-center justify-between rounded-xl px-3.5 py-2 text-xs">
          <span className="text-[var(--text-secondary)]">
            Aproveitamento desta bateria
          </span>
          <span className="tabular-nums font-semibold text-[var(--text-primary)]">
            {previewRate}%
          </span>
        </div>
      )}

      {/* Optional Topic / Mock Exam Title */}
      <div className="space-y-1.5">
        <label
          htmlFor="qlog-topic"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Tópico ou simulado{" "}
          <span className="font-normal text-[var(--text-muted)]">
            (opcional)
          </span>
        </label>
        <input
          id="qlog-topic"
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Ex.: Lista de Eletromagnetismo ou Simulado Geral"
          className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm"
        />
      </div>

      {/* Date */}
      <div className="space-y-1.5">
        <label
          htmlFor="qlog-date"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Data
        </label>
        <input
          id="qlog-date"
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            if (errors.date) {
              setErrors((prev) => ({ ...prev, date: undefined }));
            }
          }}
          className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm tabular-nums"
        />
        {errors.date && (
          <p
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.date}</span>
          </p>
        )}
      </div>
    </form>
  );
}

export function PerformanceModule() {
  const {
    state,
    todayKey,
    minutesByDate,
    streakStats,
    totalNetMinutes,
    questionAccuracy,
    deleteQuestionLog,
  } = useStudy();

  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState(false);
  const [radarMode, setRadarMode] = useState<RadarMode>("hours");

  // Monthly Consistency calendar state
  const currentMonthAnchor = useMemo(() => {
    const todayDate = parseDateKey(todayKey);
    return {
      year: todayDate.getFullYear(),
      month: todayDate.getMonth(),
    };
  }, [todayKey]);

  const [viewedMonth, setViewedMonth] = useState<{
    year: number;
    month: number;
  }>(() => currentMonthAnchor);

  const [hoveredDayKey, setHoveredDayKey] = useState<string | null>(null);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  const isViewingCurrentMonth =
    viewedMonth.year === currentMonthAnchor.year &&
    viewedMonth.month === currentMonthAnchor.month;

  const handlePrevMonth = () => {
    setHoveredDayKey(null);
    setSelectedDayKey(null);
    setViewedMonth((prev) => {
      if (prev.month === 0) {
        return { year: prev.year - 1, month: 11 };
      }
      return { year: prev.year, month: prev.month - 1 };
    });
  };

  const handleNextMonth = () => {
    if (isViewingCurrentMonth) return;
    setHoveredDayKey(null);
    setSelectedDayKey(null);
    setViewedMonth((prev) => {
      if (prev.month === 11) {
        return { year: prev.year + 1, month: 0 };
      }
      return { year: prev.year, month: prev.month + 1 };
    });
  };

  const handleJumpCurrentMonth = () => {
    setHoveredDayKey(null);
    setSelectedDayKey(null);
    setViewedMonth(currentMonthAnchor);
  };

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    for (const subject of state.subjects) {
      map.set(subject.id, subject);
    }
    return map;
  }, [state.subjects]);

  // 1. Weekly block completion KPI
  const weeklyBlockStats = useMemo(() => {
    const totalBlocks = state.studyBlocks.length;
    const completedBlocks = state.studyBlocks.filter((b) => b.completed).length;
    const rate =
      totalBlocks > 0 ? Math.round((completedBlocks / totalBlocks) * 100) : 0;
    return { totalBlocks, completedBlocks, rate };
  }, [state.studyBlocks]);

  // 2A. Radar Chart Data (Hours studied vs Mastery / Question accuracy)
  const radarData: SubjectRadarDatum[] = useMemo(() => {
    if (state.subjects.length === 0) return [];

    if (radarMode === "hours") {
      const minutesBySubject = new Map<string, number>();
      for (const session of state.studySessions) {
        minutesBySubject.set(
          session.subjectId,
          (minutesBySubject.get(session.subjectId) ?? 0) + session.durationMin
        );
      }

      const rawMinutes = state.subjects.map(
        (subject) => minutesBySubject.get(subject.id) ?? 0
      );
      const maxMinutes = Math.max(0, ...rawMinutes);

      return state.subjects.map((subject, idx) => {
        const mins = rawMinutes[idx];
        const normalized =
          maxMinutes > 0 ? Math.round((mins / maxMinutes) * 100) : 0;
        return {
          id: subject.id,
          label: subject.name,
          shortLabel: createShortSubjectLabel(subject.name),
          value: normalized,
          displayValue: mins > 0 ? formatMinutesAsHours(mins) : "0h",
          color: subject.color,
        };
      });
    }

    // Mastery / Accuracy mode (0..100%)
    const qStats = new Map<string, { correct: number; total: number }>();
    for (const log of state.questionLogs) {
      const cur = qStats.get(log.subjectId) ?? { correct: 0, total: 0 };
      qStats.set(log.subjectId, {
        correct: cur.correct + log.correct,
        total: cur.total + log.total,
      });
    }

    return state.subjects.map((subject) => {
      const totalTopics = subject.topics.length;
      const completedTopics = subject.topics.filter((t) => t.completed).length;
      const topicMastery =
        totalTopics > 0 ? (completedTopics / totalTopics) * 100 : null;

      const q = qStats.get(subject.id);
      const questionRate =
        q && q.total > 0 ? (q.correct / q.total) * 100 : null;

      let blended = 0;
      if (topicMastery !== null && questionRate !== null) {
        blended = Math.round((topicMastery + questionRate) / 2);
      } else if (questionRate !== null) {
        blended = Math.round(questionRate);
      } else if (topicMastery !== null) {
        blended = Math.round(topicMastery);
      }

      return {
        id: subject.id,
        label: subject.name,
        shortLabel: createShortSubjectLabel(subject.name),
        value: blended,
        displayValue: `${blended}%`,
        color: subject.color,
      };
    });
  }, [radarMode, state.subjects, state.studySessions, state.questionLogs]);

  // 2B. Monthly Consistency Calendar Data
  const monthlyCalendar = useMemo(() => {
    const firstDay = new Date(viewedMonth.year, viewedMonth.month, 1, 12);
    const leadingEmptySlots = getMondayWeekdayIndex(firstDay);
    const daysInMonth = new Date(
      viewedMonth.year,
      viewedMonth.month + 1,
      0
    ).getDate();

    const days: {
      day: number;
      dateKey: string;
      minutes: number;
      level: 0 | 1 | 2 | 3 | 4;
      isToday: boolean;
      isFuture: boolean;
      formattedLabel: string;
    }[] = [];

    let activeDaysCount = 0;
    let totalMinutes = 0;

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewedMonth.year, viewedMonth.month, day, 12);
      const dateKey = toDateKey(d);
      const minutes = minutesByDate[dateKey] ?? 0;
      if (minutes > 0 && dateKey <= todayKey) {
        activeDaysCount += 1;
        totalMinutes += minutes;
      }
      days.push({
        day,
        dateKey,
        minutes,
        level: getIntensityLevel(minutes),
        isToday: dateKey === todayKey,
        isFuture: dateKey > todayKey,
        formattedLabel: `${day} de ${MONTH_FULL[viewedMonth.month].toLowerCase()}`,
      });
    }

    return {
      leadingEmptySlots,
      days,
      activeDaysCount,
      totalMinutes,
      monthTitle: `${MONTH_FULL[viewedMonth.month]} ${viewedMonth.year}`,
    };
  }, [viewedMonth, minutesByDate, todayKey]);

  const activeCalendarDay = useMemo(() => {
    const targetKey = hoveredDayKey ?? selectedDayKey;
    if (!targetKey) return null;
    return (
      monthlyCalendar.days.find((cell) => cell.dateKey === targetKey) ?? null
    );
  }, [hoveredDayKey, selectedDayKey, monthlyCalendar.days]);

  // 3A. Current week Planned vs Actual per subject (strictly from weekly studyBlocks vs studySessions)
  const plannedVsActual = useMemo(() => {
    const weekSet = new Set(getWeekDateKeys(parseDateKey(todayKey)));

    const plannedBySubject = new Map<string, number>();
    for (const block of state.studyBlocks) {
      plannedBySubject.set(
        block.subjectId,
        (plannedBySubject.get(block.subjectId) ?? 0) + block.durationMin
      );
    }

    const actualBySubject = new Map<string, number>();
    for (const session of state.studySessions) {
      if (!weekSet.has(session.date)) continue;
      actualBySubject.set(
        session.subjectId,
        (actualBySubject.get(session.subjectId) ?? 0) + session.durationMin
      );
    }

    const rows = state.subjects.map((subject) => {
      const plannedMin = plannedBySubject.get(subject.id) ?? 0;
      const actualMin = actualBySubject.get(subject.id) ?? 0;
      const attainment =
        plannedMin > 0
          ? Math.round((actualMin / plannedMin) * 100)
          : actualMin > 0
            ? 100
            : 0;

      return {
        subjectId: subject.id,
        name: subject.name,
        color: subject.color,
        plannedMin,
        actualMin,
        attainment,
      };
    });

    rows.sort(
      (a, b) => b.plannedMin - a.plannedMin || b.actualMin - a.actualMin
    );

    const maxMinutes = Math.max(
      60,
      ...rows.map((r) => Math.max(r.plannedMin, r.actualMin))
    );
    const totalPlanned = rows.reduce((sum, r) => sum + r.plannedMin, 0);
    const totalActual = rows.reduce((sum, r) => sum + r.actualMin, 0);
    const totalAttainment =
      totalPlanned > 0 ? Math.round((totalActual / totalPlanned) * 100) : 0;

    return {
      rows,
      maxMinutes,
      totalPlanned,
      totalActual,
      totalAttainment,
    };
  }, [state.subjects, state.studyBlocks, state.studySessions, todayKey]);

  // 3B. Per-subject question accuracy (collapsing deleted subjects into one bucket)
  const subjectAccuracy = useMemo(() => {
    const agg = new Map<string, { correct: number; total: number }>();
    for (const log of state.questionLogs) {
      const bucketId = subjectMap.has(log.subjectId)
        ? log.subjectId
        : "__deleted__";
      const current = agg.get(bucketId) ?? { correct: 0, total: 0 };
      agg.set(bucketId, {
        correct: current.correct + log.correct,
        total: current.total + log.total,
      });
    }

    return Array.from(agg.entries())
      .map(([subjectId, stats]) => {
        const subject = subjectMap.get(subjectId);
        return {
          subjectId,
          name: subject?.name ?? "Matéria removida",
          color: subject?.color ?? "#94A3B8",
          correct: stats.correct,
          total: stats.total,
          rate:
            stats.total > 0
              ? Math.round((stats.correct / stats.total) * 100)
              : 0,
        };
      })
      .sort((a, b) => b.total - a.total || b.rate - a.rate);
  }, [state.questionLogs, subjectMap]);

  const recentQuestionLogs = useMemo(
    () =>
      state.questionLogs
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 6),
    [state.questionLogs]
  );

  return (
    <section className="space-y-6" aria-label="Desempenho">
      {/* Block 1: Header + 4 Compact KPI Cards */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Desempenho
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Equilíbrio entre matérias, constância mensal e aproveitamento em
            questões.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsQuestionModalOpen(true)}
          className={`inline-flex items-center justify-center gap-2 self-start rounded-full px-4 py-2.5 text-sm font-semibold sm:self-auto ${PRIMARY_LIME_BUTTON_CLASS}`}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Registrar questões</span>
        </button>
      </div>

      {/* 4 Compact Frosted-Glass KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <GlassCard padding="sm" className="flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Horas focadas (total)
            </span>
            <Clock
              className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </div>
          <div>
            <p className="tabular-nums font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {formatMinutesAsHours(totalNetMinutes)}
            </p>
            <p className="mt-0.5 tabular-nums text-xs text-[var(--text-muted)]">
              {state.studySessions.length}{" "}
              {state.studySessions.length === 1 ? "sessão" : "sessões"}
            </p>
          </div>
        </GlassCard>

        <GlassCard padding="sm" className="flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Taxa de conclusão
            </span>
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </div>
          <div>
            <p className="tabular-nums font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {weeklyBlockStats.rate}%
            </p>
            <p className="mt-0.5 tabular-nums text-xs text-[var(--text-muted)]">
              {weeklyBlockStats.completedBlocks}/{weeklyBlockStats.totalBlocks}{" "}
              blocos da semana
            </p>
          </div>
        </GlassCard>

        <GlassCard padding="sm" className="flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Taxa de acerto
            </span>
            <Target
              className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </div>
          <div>
            <p className="tabular-nums font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {questionAccuracy.rate}%
            </p>
            <p className="mt-0.5 tabular-nums text-xs text-[var(--text-muted)]">
              {questionAccuracy.correct}/{questionAccuracy.total} questões
            </p>
          </div>
        </GlassCard>

        <GlassCard padding="sm" className="flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Ofensiva atual
            </span>
            <Flame
              className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </div>
          <div>
            <p className="tabular-nums font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {streakStats.currentStreak}{" "}
              <span className="text-sm font-medium text-[var(--text-secondary)]">
                {streakStats.currentStreak === 1 ? "dia" : "dias"}
              </span>
            </p>
            <p className="mt-0.5 tabular-nums text-xs text-[var(--text-muted)]">
              Recorde {streakStats.bestStreak}d
            </p>
          </div>
        </GlassCard>
      </div>

      {/* Block 2: Visual Insights Grid (Radar Chart + Monthly Consistency) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Gráfico Radar de Matérias */}
        <GlassCard
          padding="md"
          className="flex flex-col space-y-4 lg:col-span-6"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
                Equilíbrio por matéria
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {radarMode === "hours"
                  ? "Proporção relativa de horas estudadas em cada disciplina."
                  : "Índice combinado de tópicos dominados e acertos em questões."}
              </p>
            </div>

            <div
              role="group"
              aria-label="Modo do gráfico radar"
              className="inline-flex shrink-0 items-center gap-1 self-start rounded-full border border-black/[0.08] bg-black/[0.03] p-1 dark:border-white/[0.08] dark:bg-white/[0.03]"
            >
              <button
                type="button"
                aria-pressed={radarMode === "hours"}
                onClick={() => setRadarMode("hours")}
                className={[
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  radarMode === "hours"
                    ? ELEVATED_SELECTED_CLASS
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                ].join(" ")}
              >
                Horas estudadas
              </button>
              <button
                type="button"
                aria-pressed={radarMode === "mastery"}
                onClick={() => setRadarMode("mastery")}
                className={[
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  radarMode === "mastery"
                    ? ELEVATED_SELECTED_CLASS
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                ].join(" ")}
              >
                Domínio / Acertos
              </button>
            </div>
          </div>

          <SubjectRadarChart
            data={radarData}
            emptyLabel="Cadastre suas disciplinas em Matérias para acompanhar o equilíbrio no radar."
          />
        </GlassCard>

        {/* Right: Constância Mensal (com filtro de meses anteriores) */}
        <GlassCard
          padding="md"
          className="flex flex-col justify-between space-y-4 lg:col-span-6"
        >
          <div className="space-y-3.5">
            {/* Header + Month Selector */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
                  Constância mensal
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Intensidade diária de estudo por mês.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {!isViewingCurrentMonth && (
                  <button
                    type="button"
                    onClick={handleJumpCurrentMonth}
                    className="rounded-full border border-black/[0.10] bg-black/[0.03] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-black/[0.06] dark:border-white/[0.10] dark:bg-white/[0.05] dark:hover:bg-white/[0.10]"
                  >
                    Mês atual
                  </button>
                )}

                <div className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] bg-black/[0.03] p-1 dark:border-white/[0.08] dark:bg-white/[0.03]">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    aria-label="Mês anterior"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.08]"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <span className="min-w-[116px] px-1.5 text-center text-xs font-semibold text-[var(--text-primary)]">
                    {monthlyCalendar.monthTitle}
                  </span>

                  <button
                    type="button"
                    onClick={handleNextMonth}
                    disabled={isViewingCurrentMonth}
                    aria-label="Próximo mês"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/[0.08]"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* Summary Metrics Strip */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="cs-subcard inline-flex items-center gap-1.5 rounded-full px-3 py-1 tabular-nums text-[var(--text-secondary)]">
                <strong className="font-semibold text-[var(--text-primary)]">
                  {monthlyCalendar.activeDaysCount}
                </strong>
                <span>
                  {monthlyCalendar.activeDaysCount === 1
                    ? "dia ativo no mês"
                    : "dias ativos no mês"}
                </span>
              </span>

              <span className="cs-subcard inline-flex items-center gap-1.5 rounded-full px-3 py-1 tabular-nums text-[var(--text-secondary)]">
                <strong className="font-semibold text-[var(--text-primary)]">
                  {formatMinutesAsHours(monthlyCalendar.totalMinutes)}
                </strong>
                <span>estudados no mês</span>
              </span>
            </div>

            {/* 7-Column Mon..Sun Monthly Calendar Grid */}
            <div className="space-y-2">
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {WEEKDAY_SHORT.map((dayLabel) => (
                  <span
                    key={dayLabel}
                    className="text-[11px] font-medium text-[var(--text-muted)]"
                  >
                    {dayLabel}
                  </span>
                ))}
              </div>

              <div
                role="group"
                aria-label={`Calendário de constância de ${monthlyCalendar.monthTitle}`}
                className="grid grid-cols-7 gap-1.5"
              >
                {Array.from({ length: monthlyCalendar.leadingEmptySlots }).map(
                  (_, idx) => (
                    <div
                      key={`empty-${idx}`}
                      aria-hidden="true"
                      className="h-9 sm:h-10"
                    />
                  )
                )}

                {monthlyCalendar.days.map((cell) => {
                  const isActive =
                    hoveredDayKey === cell.dateKey ||
                    selectedDayKey === cell.dateKey;

                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onMouseEnter={() => setHoveredDayKey(cell.dateKey)}
                      onMouseLeave={() => setHoveredDayKey(null)}
                      onFocus={() => setHoveredDayKey(cell.dateKey)}
                      onBlur={() => setHoveredDayKey(null)}
                      onClick={() =>
                        setSelectedDayKey((prev) =>
                          prev === cell.dateKey ? null : cell.dateKey
                        )
                      }
                      aria-pressed={selectedDayKey === cell.dateKey}
                      aria-label={`${cell.formattedLabel}: ${
                        cell.minutes > 0
                          ? formatMinutesAsHours(cell.minutes)
                          : "sem registros"
                      }`}
                      className={[
                        "flex h-9 items-center justify-center rounded-xl text-xs tabular-nums transition-all duration-150 sm:h-10",
                        INTENSITY_CLASSES[cell.level],
                        cell.isFuture ? "opacity-35" : "",
                        cell.isToday
                          ? "ring-1 ring-slate-900/40 dark:ring-white/45"
                          : "",
                        isActive
                          ? "scale-[1.04] ring-2 ring-slate-900/35 dark:ring-white/50"
                          : "hover:opacity-90",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Readout + Legend Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] pt-3 text-xs dark:border-white/[0.07]">
            <p className="tabular-nums text-[var(--text-secondary)]">
              {activeCalendarDay ? (
                <>
                  <span className="font-medium text-[var(--text-primary)]">
                    {activeCalendarDay.formattedLabel}:
                  </span>{" "}
                  {activeCalendarDay.minutes > 0 ? (
                    <span className="font-semibold text-[var(--accent-lime-text)]">
                      {formatMinutesAsHours(activeCalendarDay.minutes)}
                    </span>
                  ) : (
                    <span>sem registros</span>
                  )}
                </>
              ) : (
                <span>Passe o mouse ou toque em um dia para detalhar</span>
              )}
            </p>

            <div
              className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]"
              aria-label="Legenda de intensidade"
            >
              <span>Menos</span>
              <div className="flex items-center gap-1">
                {LEGEND_SWATCH_CLASSES.map((cls, idx) => (
                  <span
                    key={idx}
                    aria-hidden="true"
                    className={`h-3 w-3 rounded-[4px] ${cls}`}
                  />
                ))}
              </div>
              <span>Mais</span>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Block 3: Bottom Summary Grid (Planned vs Actual + Question Logs) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Planejado vs. Realizado (semana) */}
        <GlassCard
          padding="md"
          className="flex flex-col space-y-4 lg:col-span-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
                Planejado vs. Realizado (semana)
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Blocos da grade semanal comparados às sessões registradas nesta
                semana.
              </p>
            </div>

            {plannedVsActual.rows.length > 0 && (
              <div className="cs-subcard inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs tabular-nums">
                <span className="font-semibold text-[var(--text-primary)]">
                  {formatMinutesAsHours(plannedVsActual.totalActual)}
                </span>
                <span className="text-[var(--text-muted)]">/</span>
                <span className="text-[var(--text-secondary)]">
                  {formatMinutesAsHours(plannedVsActual.totalPlanned)}
                </span>
                <span className="text-[var(--text-muted)]">·</span>
                <span className="font-semibold text-[var(--accent-lime-text)]">
                  {plannedVsActual.totalAttainment}%
                </span>
              </div>
            )}
          </div>

          {plannedVsActual.rows.length === 0 ? (
            <div className="cs-subcard flex flex-1 flex-col items-center justify-center rounded-2xl border-dashed px-4 py-10 text-center">
              <Scale
                className="mb-2 h-5 w-5 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Nenhuma matéria cadastrada ainda
              </p>
              <p className="mt-1 max-w-xs text-xs text-[var(--text-secondary)]">
                Cadastre suas disciplinas em Matérias e gere o cronograma para
                comparar planejado e realizado.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {plannedVsActual.rows.map((row) => {
                const plannedWidth =
                  row.plannedMin > 0
                    ? Math.max(
                        4,
                        (row.plannedMin / plannedVsActual.maxMinutes) * 100
                      )
                    : 0;
                const actualWidth =
                  row.actualMin > 0
                    ? Math.max(
                        4,
                        (row.actualMin / plannedVsActual.maxMinutes) * 100
                      )
                    : 0;
                const reachedGoal = row.plannedMin > 0 && row.attainment >= 100;

                return (
                  <li
                    key={row.subjectId}
                    className="cs-subcard space-y-2 rounded-2xl px-3.5 py-3"
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: row.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {row.name}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 tabular-nums">
                        <span className="text-xs text-[var(--text-secondary)]">
                          <strong className="font-semibold text-[var(--text-primary)]">
                            {formatMinutesAsHours(row.actualMin)}
                          </strong>{" "}
                          / {formatMinutesAsHours(row.plannedMin)}
                        </span>
                        <span
                          className={[
                            "rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                            reachedGoal
                              ? "border-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]"
                              : "border-black/[0.08] text-[var(--text-secondary)] dark:border-white/[0.09]",
                          ].join(" ")}
                        >
                          {row.attainment}%
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="w-16 shrink-0 text-[11px] text-[var(--text-muted)]">
                          Planejado
                        </span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/[0.05] dark:bg-white/[0.06]">
                          <div
                            className="h-full rounded-full bg-slate-900/20 transition-[width] duration-500 ease-out dark:bg-white/20"
                            style={{ width: `${plannedWidth}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="w-16 shrink-0 text-[11px] text-[var(--text-muted)]">
                          Realizado
                        </span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/[0.05] dark:bg-white/[0.06]">
                          <div
                            className="h-full rounded-full transition-[width] duration-500 ease-out"
                            style={{
                              width: `${actualWidth}%`,
                              backgroundColor: row.color,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </GlassCard>

        {/* Right: Questões e simulados */}
        <GlassCard
          padding="md"
          className="flex flex-col space-y-4 lg:col-span-6"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
                Questões e simulados
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Taxa de acerto por disciplina e registros recentes.
              </p>
            </div>
            <Target
              className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </div>

          {state.questionLogs.length === 0 ? (
            <div className="cs-subcard flex flex-1 flex-col items-center justify-center rounded-2xl border-dashed px-4 py-10 text-center">
              <Target
                className="mb-2 h-5 w-5 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Nenhuma bateria de questões registrada
              </p>
              <p className="mt-1 max-w-xs text-xs text-[var(--text-secondary)]">
                Salve seus acertos para acompanhar a evolução e alimentar o
                radar de domínio.
              </p>
              <button
                type="button"
                onClick={() => setIsQuestionModalOpen(true)}
                className={`mt-4 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${ELEVATED_SELECTED_CLASS}`}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Registrar primeira bateria</span>
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Per-subject accuracy bars */}
              <ul className="space-y-3">
                {subjectAccuracy.map((item) => (
                  <li key={item.subjectId} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate font-medium text-[var(--text-primary)]">
                          {item.name}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5 tabular-nums">
                        <span className="text-xs text-[var(--text-muted)]">
                          {item.correct}/{item.total}
                        </span>
                        <span className="w-10 text-right font-semibold text-[var(--text-primary)]">
                          {item.rate}%
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.07]">
                      <div
                        className="h-full rounded-full transition-[width] duration-500 ease-out"
                        style={{
                          width: `${item.rate}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>

              {/* Recent question log entries */}
              <div className="border-t border-black/[0.07] pt-4 dark:border-white/[0.07]">
                <h3 className="mb-2.5 text-xs font-medium text-[var(--text-secondary)]">
                  Registros recentes
                </h3>
                <ul className="space-y-2">
                  {recentQuestionLogs.map((log) => {
                    const subject = subjectMap.get(log.subjectId);
                    const rate =
                      log.total > 0
                        ? Math.round((log.correct / log.total) * 100)
                        : 0;
                    return (
                      <li
                        key={log.id}
                        className="cs-subcard flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{
                              backgroundColor: subject?.color ?? "#94A3B8",
                            }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                              {subject?.name ?? "Matéria removida"}
                              {log.topic ? (
                                <span className="font-normal text-[var(--text-secondary)]">
                                  {" "}
                                  · {log.topic}
                                </span>
                              ) : null}
                            </p>
                            <p className="text-xs text-[var(--text-muted)]">
                              {formatShortPtBrDate(log.date)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5">
                          <div className="text-right tabular-nums">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">
                              {rate}%
                            </span>
                            <span className="ml-1.5 text-xs text-[var(--text-muted)]">
                              ({log.correct}/{log.total})
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => deleteQuestionLog(log.id)}
                            aria-label={`Excluir registro de questões de ${subject?.name ?? "matéria removida"}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                          >
                            <Trash2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}
        </GlassCard>
      </div>

      {/* Block 4: Quick Question Log Modal */}
      <GlassModal
        open={isQuestionModalOpen}
        onClose={() => setIsQuestionModalOpen(false)}
        title="Registrar questões"
        description="Salve o resultado da bateria ou simulado para atualizar sua taxa de acerto."
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setIsQuestionModalOpen(false)}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form={QUESTION_FORM_ID}
              disabled={state.subjects.length === 0}
              className={`rounded-full px-5 py-2 text-sm font-semibold ${PRIMARY_LIME_BUTTON_CLASS}`}
            >
              Salvar registro
            </button>
          </div>
        }
      >
        <QuestionLogModalForm onClose={() => setIsQuestionModalOpen(false)} />
      </GlassModal>
    </section>
  );
}
