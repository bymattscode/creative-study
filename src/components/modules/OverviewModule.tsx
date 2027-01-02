"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronRight,
  Flame,
  Pin,
  Play,
  RefreshCw,
  Trophy,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { useAuth } from "@/context/AuthContext";
import {
  diffDaysBetweenKeys,
  formatLongPtBrDate,
  formatMinutesAsHours,
  formatShortPtBrDate,
  getFullYearHeatmapData,
  getTimeOfDayGreeting,
  parseDateKey,
  WEEKDAY_FULL,
  type HeatmapCell,
} from "@/lib/date-utils";
import {
  EXAM_KIND_LABELS,
  STUDY_BLOCK_TYPE_LABELS,
  type ExamKind,
  type Subject,
  type SubjectExam,
} from "@/lib/storage";
import { GlassCard } from "@/components/ui/GlassCard";
import { ProgressRing } from "@/components/ui/ProgressRing";

const emptySubscribe = () => () => {};

const HEATMAP_WEEKDAYS = ["Seg", "", "Qua", "", "Sex", "", "Dom"] as const;

const HEATMAP_LEVEL_CLASSES = [
  "bg-slate-200/80 dark:bg-white/[0.05]",
  "bg-lime-200 dark:bg-[#B8FF00]/25",
  "bg-lime-300 dark:bg-[#B8FF00]/50",
  "bg-lime-500 dark:bg-[#B8FF00]/75",
  "bg-[#65A30D] dark:bg-[#B8FF00]",
] as const;

const EXAM_KIND_STYLES: Record<ExamKind, string> = {
  prova:
    "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-300",
  trabalho:
    "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300",
  simulado:
    "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:border-violet-400/25 dark:bg-violet-400/10 dark:text-violet-300",
};

function getIntensityLevel(minutes: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0;
  if (minutes < 45) return 1;
  if (minutes < 90) return 2;
  if (minutes < 150) return 3;
  return 4;
}

function formatExamCountdown(days: number): string {
  if (days <= 0) return "Hoje";
  if (days === 1) return "Amanhã";
  return `Em ${days} dias`;
}

function formatReviewCountdown(days: number): string {
  if (days < 0) return "Atrasada";
  if (days === 0) return "Hoje";
  return `Em ${days}d`;
}

interface AggregatedExam extends SubjectExam {
  subject: Subject;
  daysLeft: number;
}

export function OverviewModule() {
  const { authDisplayName } = useAuth();
  const {
    state,
    isSandbox,
    todayKey,
    todayWeekday,
    setActiveModule,
    launchFocusSession,
    toggleStudyBlock,
    completeReview,
    minutesByDate,
    streakStats,
    weeklyNetMinutes,
    weeklyGoalMinutes,
  } = useStudy();

  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [activeCell, setActiveCell] = useState<HeatmapCell | null>(null);

  const greeting = isClient ? getTimeOfDayGreeting() : "Olá";

  const referenceDate = useMemo(() => parseDateKey(todayKey), [todayKey]);

  const longDateLabel = useMemo(
    () => formatLongPtBrDate(referenceDate),
    [referenceDate]
  );

  const subjectById = useMemo(() => {
    const map = new Map<string, Subject>();
    for (const subject of state.subjects) {
      map.set(subject.id, subject);
    }
    return map;
  }, [state.subjects]);

  // Today's study blocks: scheduled for today OR pinned for today, sorted pinned/pending first
  const todayBlocks = useMemo(() => {
    const filtered = state.studyBlocks.filter(
      (block) => block.dayOfWeek === todayWeekday || Boolean(block.pinnedForToday)
    );

    return filtered
      .map((block, index) => ({ block, index }))
      .sort((a, b) => {
        if (a.block.completed !== b.block.completed) {
          return a.block.completed ? 1 : -1;
        }
        const pinA = a.block.pinnedForToday ? 1 : 0;
        const pinB = b.block.pinnedForToday ? 1 : 0;
        if (pinA !== pinB) return pinB - pinA;

        const overdueA = a.block.overdue ? 1 : 0;
        const overdueB = b.block.overdue ? 1 : 0;
        if (overdueA !== overdueB) return overdueB - overdueA;

        return a.index - b.index;
      })
      .map((entry) => entry.block);
  }, [state.studyBlocks, todayWeekday]);

  const completedTodayCount = useMemo(
    () => todayBlocks.filter((block) => block.completed).length,
    [todayBlocks]
  );

  const remainingTodayMinutes = useMemo(
    () =>
      todayBlocks.reduce(
        (sum, block) => (block.completed ? sum : sum + block.durationMin),
        0
      ),
    [todayBlocks]
  );

  // Weekly progress metrics
  const totalWeeklyBlocks = state.studyBlocks.length;
  const completedWeeklyBlocks = useMemo(
    () => state.studyBlocks.filter((block) => block.completed).length,
    [state.studyBlocks]
  );

  const weeklyBlocksPercent = useMemo(() => {
    if (totalWeeklyBlocks === 0) return 0;
    return Math.round((completedWeeklyBlocks / totalWeeklyBlocks) * 100);
  }, [completedWeeklyBlocks, totalWeeklyBlocks]);

  const weeklyHoursPercent = useMemo(() => {
    if (weeklyGoalMinutes <= 0) return 0;
    return Math.min(100, Math.round((weeklyNetMinutes / weeklyGoalMinutes) * 100));
  }, [weeklyNetMinutes, weeklyGoalMinutes]);

  // Upcoming exams aggregated from all subjects
  const upcomingExams = useMemo<AggregatedExam[]>(() => {
    return state.subjects
      .flatMap((subject) =>
        subject.exams
          .filter((exam) => exam.date >= todayKey)
          .map((exam) => ({
            ...exam,
            subject,
            daysLeft: diffDaysBetweenKeys(todayKey, exam.date),
          }))
      )
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [state.subjects, todayKey]);

  // Spaced reviews sorted chronologically by dueDate
  const sortedReviews = useMemo(() => {
    return [...state.reviews]
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .map((review) => ({
        review,
        subject: subjectById.get(review.subjectId),
        daysUntil: diffDaysBetweenKeys(todayKey, review.dueDate),
        stepDays: review.intervals[review.intervalIndex] ?? 7,
      }));
  }, [state.reviews, subjectById, todayKey]);

  const dueReviewsCount = useMemo(
    () => sortedReviews.filter((item) => item.daysUntil <= 0).length,
    [sortedReviews]
  );

  // 365-day annual consistency heatmap
  const heatmap = useMemo(
    () => getFullYearHeatmapData(referenceDate),
    [referenceDate]
  );

  const yearTotalMinutes = useMemo(() => {
    let total = 0;
    for (const week of heatmap.weeks) {
      for (const cell of week) {
        if (!cell.isFuture) {
          total += minutesByDate[cell.dateKey] ?? 0;
        }
      }
    }
    return total;
  }, [heatmap.weeks, minutesByDate]);

  const activeCellMinutes = activeCell
    ? activeCell.isFuture
      ? 0
      : (minutesByDate[activeCell.dateKey] ?? 0)
    : 0;

  const streakLabel =
    streakStats.currentStreak === 1
      ? "1 dia de sequência"
      : `${streakStats.currentStreak} dias de sequência`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-[var(--text-secondary)]">
              {longDateLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-slate-900/[0.04] px-2.5 py-0.5 text-xs font-medium text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.05]">
              <Flame
                className="h-3.5 w-3.5 shrink-0 text-[var(--accent-lime-text)]"
                aria-hidden="true"
              />
              <span className="tabular-nums">{streakLabel}</span>
            </span>
          </div>

          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            {greeting}, {(!isSandbox && authDisplayName) || state.profile.name}
          </h1>
        </div>

        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => setActiveModule("studio")}
            className="inline-flex items-center gap-2 rounded-full bg-[#B8FF00] px-5 py-2.5 text-sm font-semibold text-[#09090B] shadow-none transition-colors hover:bg-[#c5ff29] active:scale-[0.99] disabled:bg-slate-900/[0.08] disabled:text-slate-400 disabled:hover:bg-slate-900/[0.08] dark:disabled:bg-white/[0.08] dark:disabled:text-zinc-500 dark:disabled:hover:bg-white/[0.08] disabled:cursor-not-allowed"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>Iniciar foco</span>
          </button>
        </div>
      </section>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: O que estudar hoje */}
        <section className="lg:col-span-7">
          <GlassCard className="flex h-full flex-col">
            <div className="flex items-start justify-between gap-3 pb-4">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  O que estudar hoje
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {WEEKDAY_FULL[todayWeekday]}
                  {todayBlocks.length > 0
                    ? ` · ${completedTodayCount}/${todayBlocks.length} concluídos${
                        remainingTodayMinutes > 0
                          ? ` · ${formatMinutesAsHours(remainingTodayMinutes)} restantes`
                          : " · Tudo concluído"
                      }`
                    : " · Nenhum bloco planejado para hoje"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActiveModule("schedule")}
                className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07]"
              >
                <span>Cronograma</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {todayBlocks.length === 0 ? (
              <div className="cs-subcard flex flex-1 flex-col items-center justify-center rounded-2xl px-5 py-12 text-center">
                <CalendarDays
                  className="h-8 w-8 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">
                  Nenhum bloco agendado para hoje
                </p>
                <p className="mt-1 max-w-xs text-xs text-[var(--text-secondary)]">
                  Organize seu plano semanal ou gere blocos automaticamente no cronograma.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveModule("schedule")}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-4 py-2 text-xs font-medium text-slate-950 transition-colors hover:bg-slate-900/[0.12] dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white dark:hover:bg-white/[0.16]"
                >
                  <span>Abrir cronograma</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {todayBlocks.map((block) => {
                  const subject = subjectById.get(block.subjectId);
                  const subjectColor = subject?.color ?? "#8B5CF6";
                  const subjectName = subject?.name ?? "Matéria removida";

                  return (
                    <li
                      key={block.id}
                      className="cs-subcard flex flex-col gap-3 rounded-2xl p-3.5 transition-colors hover:border-slate-900/[0.14] dark:hover:border-white/[0.14] sm:flex-row sm:items-center sm:justify-between sm:px-4"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span
                          className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: subjectColor }}
                          aria-hidden="true"
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <span
                              className={[
                                "truncate text-sm font-medium",
                                block.completed
                                  ? "text-[var(--text-muted)] line-through"
                                  : "text-[var(--text-primary)]",
                              ].join(" ")}
                            >
                              {subjectName}
                            </span>

                            <span className="inline-flex items-center rounded-full border border-[#E4E6EF] bg-slate-900/[0.04] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] dark:border-white/[0.09] dark:bg-white/[0.05]">
                              {STUDY_BLOCK_TYPE_LABELS[block.type]}
                            </span>

                            <span className="tabular-nums text-xs text-[var(--text-muted)]">
                              {block.durationMin} min
                            </span>

                            {block.pinnedForToday && !block.completed && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-2 py-0.5 text-[11px] font-medium text-slate-950 dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white">
                                <Pin className="h-2.5 w-2.5" aria-hidden="true" />
                                <span>Hoje</span>
                              </span>
                            )}

                            {block.overdue && !block.completed && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/25 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-600 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-400">
                                <AlertCircle className="h-2.5 w-2.5" aria-hidden="true" />
                                <span>Atrasado</span>
                              </span>
                            )}

                            {block.isSpacedReview && (
                              <span className="inline-flex items-center rounded-full border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 text-[11px] font-medium text-violet-700 dark:border-violet-400/25 dark:bg-violet-400/10 dark:text-violet-300">
                                Rev. 1/7/30d
                              </span>
                            )}
                          </div>

                          {block.topic && (
                            <p
                              className={[
                                "mt-1 truncate text-xs",
                                block.completed
                                  ? "text-[var(--text-muted)] line-through"
                                  : "text-[var(--text-secondary)]",
                              ].join(" ")}
                            >
                              {block.topic}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center justify-end gap-2 pl-5 sm:pl-0">
                        <button
                          type="button"
                          onClick={() => toggleStudyBlock(block.id)}
                          aria-pressed={block.completed}
                          aria-label={
                            block.completed
                              ? `Desmarcar conclusão de ${subjectName}`
                              : `Concluir bloco de ${subjectName}`
                          }
                          className={[
                            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                            block.completed
                              ? "border-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]"
                              : "border-[#E4E6EF] bg-transparent text-[var(--text-secondary)] hover:border-slate-900/[0.16] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:border-white/[0.20]",
                          ].join(" ")}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{block.completed ? "Concluído" : "Concluir"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            launchFocusSession({
                              subjectId: block.subjectId,
                              type: block.type,
                              topic: block.topic,
                              durationMin: block.durationMin,
                              blockId: block.id,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-3.5 py-1.5 text-xs font-medium text-slate-950 transition-colors hover:bg-slate-900/[0.13] dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white dark:hover:bg-white/[0.18]"
                        >
                          <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                          <span>Estudar agora</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </GlassCard>
        </section>

        {/* Right Column: Progresso da semana + Próximas provas & revisões */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          {/* Card: Progresso da semana */}
          <GlassCard>
            <div className="flex items-center justify-between gap-3 pb-4">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  Progresso da semana
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Resumo de blocos e horas líquidas
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule("performance")}
                className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07]"
              >
                <span>Desempenho</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
              <ProgressRing
                value={weeklyBlocksPercent}
                size={104}
                strokeWidth={8}
                label={`${weeklyBlocksPercent}%`}
                sublabel="blocos"
              />

              <div className="w-full min-w-0 flex-1 space-y-3">
                <div className="cs-subcard rounded-2xl px-3.5 py-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs text-[var(--text-secondary)]">
                      Horas estudadas
                    </span>
                    <span className="tabular-nums text-xs font-medium text-[var(--text-muted)]">
                      {weeklyHoursPercent}% da meta
                    </span>
                  </div>
                  <p className="mt-1 font-display text-base font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
                    {formatMinutesAsHours(weeklyNetMinutes)}{" "}
                    <span className="text-xs font-normal text-[var(--text-muted)]">
                      / {formatMinutesAsHours(weeklyGoalMinutes)}
                    </span>
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${weeklyHoursPercent}%`,
                        backgroundColor: "var(--accent-lime-fill)",
                      }}
                    />
                  </div>
                </div>

                <div className="cs-subcard flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs">
                  <span className="text-[var(--text-secondary)]">
                    Blocos concluídos
                  </span>
                  <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                    {completedWeeklyBlocks} de {totalWeeklyBlocks}
                  </span>
                </div>
              </div>
            </div>
          </GlassCard>

          {/* Card: Próximas provas & revisões */}
          <GlassCard className="flex flex-1 flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                Próximas provas &amp; revisões
              </h2>
              <button
                type="button"
                onClick={() => setActiveModule("subjects")}
                className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07]"
              >
                <span>Matérias</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Top List: Upcoming Exams / Trabalhos / Simulados */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Avaliações próximas</span>
                </span>
                <span className="tabular-nums text-[var(--text-muted)]">
                  {upcomingExams.length}
                </span>
              </div>

              {upcomingExams.length === 0 ? (
                <div className="cs-subcard flex items-center gap-3 rounded-2xl px-3.5 py-3 text-xs text-[var(--text-secondary)]">
                  <BookOpen
                    className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <span>Nenhuma prova ou entrega futura cadastrada.</span>
                </div>
              ) : (
                <ul className="space-y-2">
                  {upcomingExams.slice(0, 4).map((exam) => {
                    const isUrgent = exam.daysLeft <= 7;
                    return (
                      <li
                        key={exam.id}
                        className="cs-subcard flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: exam.subject.color }}
                              aria-hidden="true"
                            />
                            <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                              {exam.title}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 pl-4 text-xs text-[var(--text-muted)]">
                            <span className="truncate">{exam.subject.name}</span>
                            <span>·</span>
                            <span className="tabular-nums">
                              {formatShortPtBrDate(exam.date)}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full border px-1.5 py-0 text-[10px] font-medium ${EXAM_KIND_STYLES[exam.kind]}`}
                            >
                              {EXAM_KIND_LABELS[exam.kind]}
                            </span>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className="inline-flex items-center rounded-full border border-[#E4E6EF] bg-slate-900/[0.04] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] tabular-nums dark:border-white/[0.10] dark:bg-white/[0.05]">
                            Peso {exam.weight}
                          </span>
                          <span
                            className={[
                              "tabular-nums text-[11px] font-medium",
                              isUrgent
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-[var(--text-secondary)]",
                            ].join(" ")}
                          >
                            {formatExamCountdown(exam.daysLeft)}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Divider */}
            <div className="h-px bg-[#E4E6EF] dark:bg-white/[0.08]" />

            {/* Bottom List: Spaced Reviews 1/7/30d */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Revisões espaçadas (1/7/30d)</span>
                </span>
                <span className="tabular-nums text-[var(--text-muted)]">
                  {dueReviewsCount > 0
                    ? `${dueReviewsCount} pendente${dueReviewsCount === 1 ? "" : "s"}`
                    : `${sortedReviews.length} na fila`}
                </span>
              </div>

              {sortedReviews.length === 0 ? (
                <div className="cs-subcard flex items-center gap-3 rounded-2xl px-3.5 py-3 text-xs text-[var(--text-secondary)]">
                  <Check
                    className="h-4 w-4 shrink-0 text-[var(--accent-lime-text)]"
                    aria-hidden="true"
                  />
                  <span>Nenhuma revisão espaçada pendente no momento.</span>
                </div>
              ) : (
                <ul className="space-y-2">
                  {sortedReviews.slice(0, 4).map(({ review, subject, daysUntil, stepDays }) => {
                    const isOverdue = daysUntil < 0;
                    const isDueToday = daysUntil === 0;
                    const statusClass = isOverdue
                      ? "border-rose-500/25 bg-rose-500/10 text-rose-600 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-400"
                      : isDueToday
                        ? "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300"
                        : "border-[#E4E6EF] bg-slate-900/[0.04] text-[var(--text-secondary)] dark:border-white/[0.10] dark:bg-white/[0.05]";

                    return (
                      <li
                        key={review.id}
                        className="cs-subcard flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: subject?.color ?? "#8B5CF6" }}
                              aria-hidden="true"
                            />
                            <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                              {review.topic}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 pl-4 text-xs text-[var(--text-muted)]">
                            <span className="truncate">
                              {subject?.name ?? "Matéria"}
                            </span>
                            <span>·</span>
                            <span className="tabular-nums">Ciclo {stepDays}d</span>
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0 text-[10px] font-medium tabular-nums ${statusClass}`}
                            >
                              {formatReviewCountdown(daysUntil)}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => completeReview(review.id)}
                          aria-label={`Concluir revisão de ${review.topic}`}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-900/[0.12] bg-slate-900/[0.06] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-slate-900/[0.12] dark:border-white/[0.12] dark:bg-white/[0.08] dark:hover:bg-white/[0.14]"
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Concluir</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </GlassCard>
        </div>
      </div>

      {/* Full-Width 365-Day Heatmap de constância */}
      <GlassCard padding="md" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Heatmap de constância
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Últimos 365 dias · Total acumulado:{" "}
              <span className="tabular-nums font-medium text-[var(--text-primary)]">
                {formatMinutesAsHours(yearTotalMinutes)}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-slate-900/[0.04] px-3 py-1 text-xs font-medium text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.05]">
              <Flame
                className="h-3.5 w-3.5 text-[var(--accent-lime-text)]"
                aria-hidden="true"
              />
              <span className="tabular-nums">
                Sequência: {streakStats.currentStreak}d
              </span>
            </span>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-slate-900/[0.04] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] dark:border-white/[0.10] dark:bg-white/[0.05]">
              <Trophy className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              <span className="tabular-nums">Recorde: {streakStats.bestStreak}d</span>
            </span>
          </div>
        </div>

        {/* 53-week x 7-day matrix: fits 100% desktop width with ZERO horizontal scroll */}
        <div
          className="max-lg:overflow-x-auto max-lg:pb-1 lg:overflow-visible"
          onMouseLeave={() => setActiveCell(null)}
        >
          <div className="w-full space-y-1.5 max-lg:min-w-[720px] lg:min-w-0">
            {/* Month Labels */}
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
                      className="h-3.5 overflow-visible whitespace-nowrap text-[10px] leading-none text-[var(--text-muted)]"
                    >
                      {label ?? ""}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Matrix Grid */}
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
                aria-label="Heatmap de constância dos últimos 365 dias"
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
                              ? "ring-1 ring-slate-950/65 dark:ring-white/80"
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

        {/* Interactive Readout + Legend */}
        <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <div
            aria-live="polite"
            className="flex min-h-[20px] items-center gap-2 text-xs text-[var(--text-secondary)]"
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
                      ? `${formatMinutesAsHours(activeCellMinutes)} estudados`
                      : "Sem registro"}
                </span>
              </>
            ) : (
              <span className="text-[var(--text-muted)]">
                Passe o cursor ou clique em um dia para ver o tempo estudado
              </span>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 text-[11px] text-[var(--text-muted)]">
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
        </div>
      </GlassCard>
    </div>
  );
}
