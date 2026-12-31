"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  Flame,
  Plus,
  Scale,
  Target,
  Trash2,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import {
  formatMinutesAsHours,
  formatShortPtBrDate,
  getWeekDateKeys,
  parseDateKey,
} from "@/lib/date-utils";
import type { Subject } from "@/lib/storage";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassModal } from "@/components/ui/GlassModal";
import { GlassSelect, type GlassSelectOption } from "@/components/ui/GlassSelect";

const QUESTION_FORM_ID = "performance-question-log-form";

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
    streakStats,
    totalNetMinutes,
    questionAccuracy,
    deleteQuestionLog,
  } = useStudy();

  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState(false);

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    for (const subject of state.subjects) {
      map.set(subject.id, subject);
    }
    return map;
  }, [state.subjects]);

  // Weekly block completion KPI
  const weeklyBlockStats = useMemo(() => {
    const totalBlocks = state.studyBlocks.length;
    const completedBlocks = state.studyBlocks.filter((b) => b.completed).length;
    const rate =
      totalBlocks > 0 ? Math.round((completedBlocks / totalBlocks) * 100) : 0;
    return { totalBlocks, completedBlocks, rate };
  }, [state.studyBlocks]);

  // Current week Planned vs Actual per subject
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
      const fromBlocks = plannedBySubject.get(subject.id) ?? 0;
      const plannedMin =
        fromBlocks > 0
          ? fromBlocks
          : Math.round(subject.weeklyTargetHours * 60);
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
        usedTargetFallback: fromBlocks === 0,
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

  // Cumulative all-time distribution by subject (sorted descending)
  const subjectDistribution = useMemo(() => {
    const minsBySubject = new Map<string, number>();
    let deletedMins = 0;

    for (const session of state.studySessions) {
      if (subjectMap.has(session.subjectId)) {
        minsBySubject.set(
          session.subjectId,
          (minsBySubject.get(session.subjectId) ?? 0) + session.durationMin
        );
      } else {
        deletedMins += session.durationMin;
      }
    }

    const rows: {
      subjectId: string;
      name: string;
      color: string;
      minutes: number;
      share: number;
    }[] = state.subjects.map((subject) => {
      const minutes = minsBySubject.get(subject.id) ?? 0;
      return {
        subjectId: subject.id,
        name: subject.name,
        color: subject.color,
        minutes,
        share:
          totalNetMinutes > 0
            ? Math.round((minutes / totalNetMinutes) * 100)
            : 0,
      };
    });

    if (deletedMins > 0) {
      rows.push({
        subjectId: "__deleted__",
        name: "Matéria removida",
        color: "#94A3B8",
        minutes: deletedMins,
        share:
          totalNetMinutes > 0
            ? Math.round((deletedMins / totalNetMinutes) * 100)
            : 0,
      });
    }

    return rows.sort((a, b) => b.minutes - a.minutes);
  }, [state.studySessions, state.subjects, subjectMap, totalNetMinutes]);

  // Per-subject question accuracy (collapsing deleted subjects into one bucket)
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
        .slice(0, 8),
    [state.questionLogs]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Desempenho
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Planejado vs. realizado na semana, horas focadas e aproveitamento em
            questões.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsQuestionModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 self-start rounded-full bg-[#BEF264] px-4 py-2 text-sm font-semibold text-[#050507] shadow-none transition-colors hover:bg-[#D9F99D] sm:self-auto"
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
              Horas focadas (total)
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
              Taxa de conclusão semanal
            </span>
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </div>
          <div>
            <p className="tabular-nums font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {weeklyBlockStats.rate}%
            </p>
            <p className="mt-1 tabular-nums text-xs text-[var(--text-muted)]">
              {weeklyBlockStats.completedBlocks}/{weeklyBlockStats.totalBlocks}{" "}
              blocos da semana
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
              Ofensiva atual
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
            <p className="mt-1 tabular-nums text-xs text-[var(--text-muted)]">
              Recorde {streakStats.bestStreak}d
            </p>
          </div>
        </GlassCard>
      </div>

      {/* Main Analytics Card: Planejado vs. Realizado por matéria */}
      <GlassCard padding="md" className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
              Planejado vs. Realizado por matéria
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Comparativo semanal entre carga planejada e sessões registradas
              nesta semana.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-3 text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-4 rounded-full bg-slate-900/20 dark:bg-white/20"
                  aria-hidden="true"
                />
                <span>Planejado</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-4 rounded-full bg-[var(--accent-lime-fill)]"
                  aria-hidden="true"
                />
                <span>Realizado</span>
              </span>
            </div>

            {plannedVsActual.rows.length > 0 && (
              <div className="cs-subcard inline-flex items-center gap-1.5 rounded-full px-3 py-1 tabular-nums">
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
        </div>

        {plannedVsActual.rows.length === 0 ? (
          <div className="cs-subcard flex flex-col items-center justify-center rounded-2xl border-dashed px-4 py-10 text-center">
            <Scale
              className="mb-2 h-5 w-5 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Nenhuma matéria cadastrada ainda
            </p>
            <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
              Cadastre suas disciplinas em Matérias e gere o cronograma para
              acompanhar o equilíbrio semanal.
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {plannedVsActual.rows.map((row) => {
              const plannedWidth =
                row.plannedMin > 0
                  ? Math.max(4, (row.plannedMin / plannedVsActual.maxMinutes) * 100)
                  : 0;
              const actualWidth =
                row.actualMin > 0
                  ? Math.max(4, (row.actualMin / plannedVsActual.maxMinutes) * 100)
                  : 0;
              const reachedGoal = row.attainment >= 100;

              return (
                <li
                  key={row.subjectId}
                  className="cs-subcard space-y-2.5 rounded-2xl px-4 py-3.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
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
                        <span className="font-semibold text-[var(--text-primary)]">
                          {formatMinutesAsHours(row.actualMin)}
                        </span>{" "}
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

                  {/* Dual horizontal comparison bars */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2.5">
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

                    <div className="flex items-center gap-2.5">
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

      {/* 2-Column Secondary Analytics */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Left: Distribuição acumulada por matéria */}
        <GlassCard padding="md" className="flex flex-col space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
                Distribuição acumulada por matéria
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Total histórico de horas líquidas e participação por disciplina.
              </p>
            </div>
            <BarChart3
              className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </div>

          {totalNetMinutes === 0 ? (
            <div className="cs-subcard flex flex-1 flex-col items-center justify-center rounded-2xl border-dashed px-4 py-10 text-center">
              <Clock
                className="mb-2 h-5 w-5 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Nenhuma hora líquida registrada ainda
              </p>
              <p className="mt-1 max-w-xs text-xs text-[var(--text-secondary)]">
                Conclua sessões no Estúdio ou marque blocos no Cronograma para
                visualizar a distribuição acumulada.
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

        {/* Right: Simulados e questões por matéria */}
        <GlassCard padding="md" className="flex flex-col space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
                Simulados e questões por matéria
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Aproveitamento consolidado e histórico recente de baterias.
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
                Salve seus acertos para acompanhar sua evolução e identificar
                disciplinas prioritárias.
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

      {/* Quick Question / Mock Exam Logger Modal */}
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
              className="rounded-full bg-[#BEF264] px-5 py-2 text-sm font-semibold text-[#050507] shadow-none transition-colors hover:bg-[#D9F99D] disabled:cursor-not-allowed disabled:opacity-40"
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
