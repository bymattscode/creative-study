"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  CalendarCheck2,
  Clock,
  Flame,
  Plus,
  Target,
  Trash2,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import {
  formatMinutesAsHours,
  formatShortPtBrDate,
  getFullYearHeatmapData,
  parseDateKey,
  type HeatmapCell,
} from "@/lib/date-utils";
import type { Subject } from "@/lib/storage";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassModal } from "@/components/ui/GlassModal";
import { GlassSelect, type GlassSelectOption } from "@/components/ui/GlassSelect";

const QUESTION_FORM_ID = "performance-question-log-form";

const HEATMAP_WEEKDAYS = ["Seg", "", "Qua", "", "Sex", "", "Dom"] as const;

const HEATMAP_LEVEL_CLASSES = [
  "bg-slate-200/80 dark:bg-white/[0.05]",
  "bg-lime-200 dark:bg-[#BEF264]/25",
  "bg-lime-300 dark:bg-[#BEF264]/50",
  "bg-lime-500 dark:bg-[#BEF264]/75",
  "bg-[#65A30D] dark:bg-[#BEF264]",
] as const;

function getIntensityLevel(minutes: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0;
  if (minutes < 45) return 1;
  if (minutes < 90) return 2;
  if (minutes < 150) return 3;
  return 4;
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
            Cadastre pelo menos uma matéria em Matérias antes de registrar questões.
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
        <div className="flex items-center justify-between rounded-xl border border-black/[0.07] bg-black/[0.025] px-3.5 py-2 text-xs dark:border-white/[0.07] dark:bg-white/[0.03]">
          <span className="text-[var(--text-secondary)]">
            Aproveitamento desta bateria
          </span>
          <span className="tabular-nums font-semibold text-[var(--text-primary)]">
            {previewRate}%
          </span>
        </div>
      )}

      {/* Optional Topic */}
      <div className="space-y-1.5">
        <label
          htmlFor="qlog-topic"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Tópico{" "}
          <span className="font-normal text-[var(--text-muted)]">(opcional)</span>
        </label>
        <input
          id="qlog-topic"
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Ex.: Lista de Eletromagnetismo ou Simulado ENEM"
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
  const [activeCell, setActiveCell] = useState<HeatmapCell | null>(null);

  const heatmap = useMemo(
    () => getFullYearHeatmapData(parseDateKey(todayKey)),
    [todayKey]
  );

  const yearTotalMinutes = useMemo(() => {
    let sum = 0;
    for (const week of heatmap.weeks) {
      for (const cell of week) {
        if (!cell.isFuture) {
          sum += minutesByDate[cell.dateKey] ?? 0;
        }
      }
    }
    return sum;
  }, [heatmap.weeks, minutesByDate]);

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    for (const subject of state.subjects) {
      map.set(subject.id, subject);
    }
    return map;
  }, [state.subjects]);

  // Distribution of net minutes by subject (sorted descending)
  const subjectDistribution = useMemo(() => {
    const minsBySubject = new Map<string, number>();
    for (const session of state.studySessions) {
      minsBySubject.set(
        session.subjectId,
        (minsBySubject.get(session.subjectId) ?? 0) + session.durationMin
      );
    }

    const rows: {
      subjectId: string;
      name: string;
      color: string;
      minutes: number;
      share: number;
    }[] = [];

    const seen = new Set<string>();
    for (const subject of state.subjects) {
      seen.add(subject.id);
      const minutes = minsBySubject.get(subject.id) ?? 0;
      rows.push({
        subjectId: subject.id,
        name: subject.name,
        color: subject.color,
        minutes,
        share:
          totalNetMinutes > 0
            ? Math.round((minutes / totalNetMinutes) * 100)
            : 0,
      });
    }

    for (const [subId, minutes] of minsBySubject.entries()) {
      if (seen.has(subId)) continue;
      rows.push({
        subjectId: subId,
        name: "Outras matérias",
        color: "#94A3B8",
        minutes,
        share:
          totalNetMinutes > 0
            ? Math.round((minutes / totalNetMinutes) * 100)
            : 0,
      });
    }

    return rows.sort((a, b) => b.minutes - a.minutes);
  }, [state.studySessions, state.subjects, totalNetMinutes]);

  // Accuracy aggregated per subject (collapsing deleted subjects into a single bucket)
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
          rate: stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0,
        };
      })
      .sort((a, b) => b.total - a.total || b.rate - a.rate);
  }, [state.questionLogs, subjectMap]);

  const recentQuestionLogs = useMemo(
    () =>
      state.questionLogs
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 8),
    [state.questionLogs]
  );

  const activeCellMinutes = activeCell
    ? (minutesByDate[activeCell.dateKey] ?? 0)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Desempenho
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Consistência anual, horas líquidas por disciplina e taxa de acerto.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsQuestionModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 self-start rounded-full bg-[#BEF264] px-4 py-2 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a] sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Registrar questões</span>
        </button>
      </div>

      {/* 4 Frosted-Glass KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <GlassCard padding="md" className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Sequência atual
            </span>
            <Flame
              className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </div>
          <div>
            <p className="tabular-nums font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {streakStats.currentStreak}{" "}
              <span className="text-base font-medium text-[var(--text-secondary)]">
                {streakStats.currentStreak === 1 ? "dia" : "dias"}
              </span>
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Recorde {streakStats.bestStreak}d
            </p>
          </div>
        </GlassCard>

        <GlassCard padding="md" className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Horas líquidas acumuladas
            </span>
            <Clock
              className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </div>
          <div>
            <p className="tabular-nums font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {formatMinutesAsHours(totalNetMinutes)}
            </p>
            <p className="mt-1 tabular-nums text-xs text-[var(--text-muted)]">
              {state.studySessions.length}{" "}
              {state.studySessions.length === 1 ? "sessão" : "sessões"}
            </p>
          </div>
        </GlassCard>

        <GlassCard padding="md" className="flex flex-col justify-between gap-3">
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
            <p className="tabular-nums font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {questionAccuracy.rate}%
            </p>
            <p className="mt-1 tabular-nums text-xs text-[var(--text-muted)]">
              {questionAccuracy.correct}/{questionAccuracy.total} questões
            </p>
          </div>
        </GlassCard>

        <GlassCard padding="md" className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Dias ativos no ano
            </span>
            <CalendarCheck2
              className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </div>
          <div>
            <p className="tabular-nums font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {streakStats.activeDays}{" "}
              <span className="text-base font-medium text-[var(--text-secondary)]">
                {streakStats.activeDays === 1 ? "dia" : "dias"}
              </span>
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Nos últimos 365 dias
            </p>
          </div>
        </GlassCard>
      </div>

      {/* Annual Consistency Heatmap (365 days, 53 weeks x 7 days) */}
      <GlassCard padding="md" className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
              Mapa de Consistência Anual
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              365 dias de atividade líquida · Total no período:{" "}
              <span className="tabular-nums font-medium text-[var(--text-primary)]">
                {formatMinutesAsHours(yearTotalMinutes)}
              </span>
            </p>
          </div>

          {/* Interactive Hover/Focus Readout */}
          <div
            aria-live="polite"
            className="flex min-h-[28px] items-center gap-2 text-xs text-[var(--text-secondary)]"
          >
            {activeCell ? (
              <>
                <span className="font-medium text-[var(--text-primary)]">
                  {activeCell.formattedDate}
                </span>
                <span className="text-[var(--text-muted)]">·</span>
                <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                  {activeCell.isFuture
                    ? "Data futura"
                    : activeCellMinutes > 0
                      ? formatMinutesAsHours(activeCellMinutes)
                      : "Sem registro"}
                </span>
              </>
            ) : (
              <span className="text-[var(--text-muted)]">
                Passe o cursor ou selecione um dia para inspecionar
              </span>
            )}
          </div>
        </div>

        {/* CRITICAL: Fits 100% width on lg+ with zero horizontal scroll or clipping */}
        <div
          className="max-lg:overflow-x-auto max-lg:pb-1 lg:overflow-visible"
          onMouseLeave={() => setActiveCell(null)}
        >
          <div className="w-full max-lg:min-w-[720px] lg:min-w-0 space-y-1.5">
            {/* Month Labels Row */}
            <div className="grid grid-cols-[26px_minmax(0,1fr)] gap-2">
              <div aria-hidden="true" />
              <div
                className="grid gap-[3px]"
                style={{ gridTemplateColumns: "repeat(53, minmax(0, 1fr))" }}
              >
                {heatmap.weeks.map((_, weekIdx) => {
                  const label = heatmap.monthMarkers.get(weekIdx);
                  return (
                    <div
                      key={weekIdx}
                      className="h-3.5 overflow-visible text-[10px] leading-none text-[var(--text-muted)] whitespace-nowrap"
                    >
                      {label ?? ""}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 53-Week x 7-Day Matrix */}
            <div className="grid grid-cols-[26px_minmax(0,1fr)] gap-2">
              <div className="grid grid-rows-7 gap-[3px]">
                {HEATMAP_WEEKDAYS.map((dayLabel, idx) => (
                  <span
                    key={idx}
                    className="flex items-center text-[10px] leading-none text-[var(--text-muted)]"
                  >
                    {dayLabel}
                  </span>
                ))}
              </div>

              <div
                role="group"
                aria-label="Mapa de consistência dos últimos 365 dias"
                className="grid gap-[3px]"
                style={{ gridTemplateColumns: "repeat(53, minmax(0, 1fr))" }}
              >
                {heatmap.weeks.map((week, weekIdx) => (
                  <div key={weekIdx} className="flex flex-col gap-[3px]">
                    {week.map((cell) => {
                      const mins = cell.isFuture
                        ? 0
                        : (minutesByDate[cell.dateKey] ?? 0);
                      const level = getIntensityLevel(mins);
                      const isToday = cell.dateKey === todayKey;
                      const isSelected = activeCell?.dateKey === cell.dateKey;

                      const ariaLabel = cell.isFuture
                        ? `${cell.formattedDate}: data futura`
                        : mins > 0
                          ? `${cell.formattedDate}: ${formatMinutesAsHours(mins)}`
                          : `${cell.formattedDate}: Sem registro`;

                      return (
                        <button
                          key={cell.dateKey}
                          type="button"
                          aria-label={ariaLabel}
                          onMouseEnter={() => setActiveCell(cell)}
                          onFocus={() => setActiveCell(cell)}
                          onClick={() => setActiveCell(cell)}
                          className={[
                            "aspect-square w-full rounded-[3px] transition-colors",
                            cell.isFuture
                              ? "cursor-default bg-slate-200/40 opacity-50 dark:bg-white/[0.02]"
                              : `${HEATMAP_LEVEL_CLASSES[level]} hover:ring-1 hover:ring-slate-900/35 dark:hover:ring-white/55`,
                            isToday
                              ? "ring-1 ring-slate-900/45 dark:ring-white/55"
                              : "",
                            isSelected && !cell.isFuture
                              ? "ring-1 ring-slate-950/60 dark:ring-white/80"
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Legend Row */}
        <div className="flex items-center justify-end gap-2 pt-1 text-[11px] text-[var(--text-muted)]">
          <span>Menos</span>
          <div className="flex items-center gap-1" aria-hidden="true">
            {HEATMAP_LEVEL_CLASSES.map((cls, idx) => (
              <span
                key={idx}
                className={`h-2.5 w-2.5 rounded-[2px] ${cls}`}
              />
            ))}
          </div>
          <span>Mais</span>
        </div>
      </GlassCard>

      {/* 2-Column Analytics Section */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Left: Distribution by Subject */}
        <GlassCard padding="md" className="flex flex-col space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
                Distribuição por matéria
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Horas líquidas acumuladas e participação no total.
              </p>
            </div>
            <BarChart3
              className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </div>

          {totalNetMinutes === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-black/[0.09] px-4 py-10 text-center dark:border-white/[0.09]">
              <Clock
                className="mb-2 h-5 w-5 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Nenhuma hora líquida registrada ainda
              </p>
              <p className="mt-1 max-w-xs text-xs text-[var(--text-secondary)]">
                Conclua sessões no Estúdio ou marque blocos no Cronograma para visualizar a distribuição.
              </p>
            </div>
          ) : (
            <ul className="space-y-3.5">
              {subjectDistribution.map((row) => (
                <li key={row.subjectId} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: row.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-[var(--text-primary)]">
                        {row.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 tabular-nums">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {formatMinutesAsHours(row.minutes)}
                      </span>
                      <span className="w-9 text-right text-xs text-[var(--text-muted)]">
                        {row.share}%
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.07]">
                    <div
                      className="h-full rounded-full transition-[width] duration-500 ease-out"
                      style={{
                        width: `${row.minutes > 0 ? Math.max(3, row.share) : 0}%`,
                        backgroundColor: row.color,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>

        {/* Right: Question Accuracy by Subject + Recent Logs */}
        <GlassCard padding="md" className="flex flex-col space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
                Acerto em questões por matéria
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Aproveitamento consolidado e registros recentes.
              </p>
            </div>
            <Target
              className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </div>

          {state.questionLogs.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-black/[0.09] px-4 py-10 text-center dark:border-white/[0.09]">
              <Target
                className="mb-2 h-5 w-5 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Nenhuma bateria de questões registrada
              </p>
              <p className="mt-1 max-w-xs text-xs text-[var(--text-secondary)]">
                Salve seus acertos para acompanhar sua evolução e identificar disciplinas prioritárias.
              </p>
              <button
                type="button"
                onClick={() => setIsQuestionModalOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-black/[0.12] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-black/[0.04] dark:border-white/[0.14] dark:hover:bg-white/[0.08]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Registrar primeira bateria</span>
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Per-subject accuracy bars */}
              <ul className="space-y-3.5">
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
                <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                  {recentQuestionLogs.map((log) => {
                    const subject = subjectMap.get(log.subjectId);
                    const rate =
                      log.total > 0
                        ? Math.round((log.correct / log.total) * 100)
                        : 0;
                    return (
                      <li
                        key={log.id}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0.5 last:pb-0.5"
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
                            aria-label={`Excluir registro de questões de ${subject?.name ?? "matéria"}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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

      {/* Quick Question Log Modal */}
      <GlassModal
        open={isQuestionModalOpen}
        onClose={() => setIsQuestionModalOpen(false)}
        title="Registrar questões"
        description="Salve o resultado da bateria para atualizar sua taxa de acerto."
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
              className="rounded-full bg-[#BEF264] px-5 py-2 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Salvar registro
            </button>
          </div>
        }
      >
        <QuestionLogModalForm onClose={() => setIsQuestionModalOpen(false)} />
      </GlassModal>
    </div>
  );
}
