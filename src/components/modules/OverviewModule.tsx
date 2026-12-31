"use client";

import React, { useMemo, useSyncExternalStore } from "react";
import {
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Flame,
  Layers,
  Play,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import {
  diffDaysBetweenKeys,
  formatLongPtBrDate,
  formatMinutesAsHours,
  formatShortPtBrDate,
  getTimeOfDayGreeting,
  parseDateKey,
  WEEKDAY_FULL,
} from "@/lib/date-utils";
import {
  CALENDAR_EVENT_KIND_LABELS,
  STUDY_BLOCK_TYPE_LABELS,
  type CalendarEventKind,
  type Subject,
} from "@/lib/storage";
import { GlassCard } from "@/components/ui/GlassCard";

const emptySubscribe = () => () => {};

const EVENT_KIND_STYLES: Record<CalendarEventKind, string> = {
  prova:
    "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-300",
  entrega:
    "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300",
  simulado:
    "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:border-violet-400/25 dark:bg-violet-400/10 dark:text-violet-300",
};

function formatDaysRemaining(days: number): string {
  if (days <= 0) return "Hoje";
  if (days === 1) return "Amanhã";
  return `Em ${days} dias`;
}

function formatCompactCountdown(days: number): string {
  if (days <= 0) return "Hoje";
  if (days === 1) return "Amanhã";
  return `${days}d`;
}

export function OverviewModule() {
  const {
    state,
    todayKey,
    todayWeekday,
    setActiveModule,
    launchFocusSession,
    toggleStudyBlock,
    streakStats,
    weeklyNetMinutes,
    pendingReviewsCount,
  } = useStudy();

  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const greeting = isClient ? getTimeOfDayGreeting() : "Olá";

  const longDateLabel = useMemo(
    () => formatLongPtBrDate(parseDateKey(todayKey)),
    [todayKey]
  );

  const subjectById = useMemo(() => {
    const map = new Map<string, Subject>();
    for (const subject of state.subjects) {
      map.set(subject.id, subject);
    }
    return map;
  }, [state.subjects]);

  const weeklyGoalMinutes = useMemo(() => {
    const totalHours = state.profile.dailyGoalHours.reduce(
      (sum, hours) => sum + (Number.isFinite(hours) ? Math.max(0, hours) : 0),
      0
    );
    return Math.round(totalHours * 60);
  }, [state.profile.dailyGoalHours]);

  const weeklyGoalProgress = useMemo(() => {
    if (weeklyGoalMinutes <= 0) return 0;
    return Math.min(100, Math.round((weeklyNetMinutes / weeklyGoalMinutes) * 100));
  }, [weeklyNetMinutes, weeklyGoalMinutes]);

  const todayBlocks = useMemo(() => {
    return state.studyBlocks.filter((block) => block.dayOfWeek === todayWeekday);
  }, [state.studyBlocks, todayWeekday]);

  const completedToday = useMemo(
    () => todayBlocks.filter((block) => block.completed).length,
    [todayBlocks]
  );

  const totalToday = todayBlocks.length;

  const remainingTodayMinutes = useMemo(
    () =>
      todayBlocks.reduce(
        (sum, block) => (block.completed ? sum : sum + block.durationMin),
        0
      ),
    [todayBlocks]
  );

  const totalTodayMinutes = useMemo(
    () => todayBlocks.reduce((sum, block) => sum + block.durationMin, 0),
    [todayBlocks]
  );

  const upcomingEvents = useMemo(() => {
    return [...state.calendarEvents]
      .filter((event) => event.date >= todayKey)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [state.calendarEvents, todayKey]);

  const nextExamEvent = useMemo(() => {
    const nextProva = upcomingEvents.find((event) => event.kind === "prova");
    return nextProva ?? upcomingEvents[0] ?? null;
  }, [upcomingEvents]);

  const nextExamDays = useMemo(() => {
    if (!nextExamEvent) return null;
    return diffDaysBetweenKeys(todayKey, nextExamEvent.date);
  }, [nextExamEvent, todayKey]);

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
            <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-black/[0.03] px-2.5 py-0.5 text-xs font-medium text-[var(--text-primary)] dark:border-white/[0.09] dark:bg-white/[0.04]">
              <Flame
                className="h-3.5 w-3.5 shrink-0 text-[var(--accent-lime-text)]"
                aria-hidden="true"
              />
              <span className="tabular-nums">{streakLabel}</span>
            </span>
          </div>

          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            {greeting}, {state.profile.name}
          </h1>
        </div>

        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => setActiveModule("studio")}
            className="inline-flex items-center gap-2 rounded-full bg-[#BEF264] px-5 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>Iniciar foco</span>
          </button>
        </div>
      </section>

      {/* 4 Frosted-Glass KPI Cards */}
      <section
        aria-label="Resumo diário e semanal"
        className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4"
      >
        {/* 1. Horas líquidas (semana) */}
        <GlassCard padding="sm" className="flex flex-col justify-between gap-3 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Horas líquidas (semana)
            </span>
            <Clock
              className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </div>

          <div>
            <p className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums sm:text-[26px]">
              {formatMinutesAsHours(weeklyNetMinutes)}
            </p>
            <div className="mt-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Meta: {formatMinutesAsHours(weeklyGoalMinutes)}</span>
                <span className="tabular-nums font-medium text-[var(--text-secondary)]">
                  {weeklyGoalProgress}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.07]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${weeklyGoalProgress}%`,
                    backgroundColor: "var(--accent-lime-fill)",
                  }}
                />
              </div>
            </div>
          </div>
        </GlassCard>

        {/* 2. Blocos de hoje */}
        <GlassCard padding="sm" className="flex flex-col justify-between gap-3 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Blocos de hoje
            </span>
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </div>

          <div>
            <p className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums sm:text-[26px]">
              {completedToday}
              <span className="text-lg font-normal text-[var(--text-muted)]">
                /{totalToday}
              </span>
            </p>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              {totalToday === 0
                ? "Nenhum bloco planejado"
                : completedToday === totalToday
                  ? "Todos concluídos hoje"
                  : `${formatMinutesAsHours(remainingTodayMinutes)} restantes`}
            </p>
          </div>
        </GlassCard>

        {/* 3. Próxima prova */}
        <button
          type="button"
          onClick={() => setActiveModule("schedule")}
          className="group block w-full text-left focus-visible:outline-none"
        >
          <GlassCard
            interactive
            padding="sm"
            className="flex h-full flex-col justify-between gap-3 sm:p-5 group-focus-visible:ring-2 group-focus-visible:ring-[var(--focus-ring)]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {nextExamEvent?.kind === "prova" || !nextExamEvent
                  ? "Próxima prova"
                  : `Próximo (${CALENDAR_EVENT_KIND_LABELS[nextExamEvent.kind]})`}
              </span>
              <CalendarClock
                className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
                aria-hidden="true"
              />
            </div>

            <div className="min-w-0">
              <p className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums sm:text-[26px]">
                {nextExamDays !== null
                  ? formatDaysRemaining(nextExamDays)
                  : "Sem agenda"}
              </p>
              <p className="mt-2 truncate text-xs text-[var(--text-muted)]">
                {nextExamEvent
                  ? `${nextExamEvent.title} · ${formatShortPtBrDate(nextExamEvent.date)}`
                  : "Adicione datas no cronograma"}
              </p>
            </div>
          </GlassCard>
        </button>

        {/* 4. Revisões pendentes */}
        <button
          type="button"
          onClick={() => setActiveModule("reviews")}
          className="group block w-full text-left focus-visible:outline-none"
        >
          <GlassCard
            interactive
            padding="sm"
            className="flex h-full flex-col justify-between gap-3 sm:p-5 group-focus-visible:ring-2 group-focus-visible:ring-[var(--focus-ring)]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Revisões pendentes
              </span>
              <div className="flex items-center gap-1 text-[var(--text-muted)]">
                <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                <ArrowUpRight
                  className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div>
              <p className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums sm:text-[26px]">
                {pendingReviewsCount}
              </p>
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                {pendingReviewsCount === 0
                  ? "Fila de revisões em dia"
                  : pendingReviewsCount === 1
                    ? "1 tópico pronto para revisar"
                    : `${pendingReviewsCount} tópicos prontos para revisar`}
              </p>
            </div>
          </GlassCard>
        </button>
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Estudar hoje */}
        <section className="lg:col-span-7">
          <GlassCard className="h-full">
            <div className="flex items-center justify-between gap-3 pb-4">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  Estudar hoje
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {WEEKDAY_FULL[todayWeekday]}
                  {totalToday > 0
                    ? ` · ${totalToday} ${totalToday === 1 ? "bloco" : "blocos"} · ${formatMinutesAsHours(totalTodayMinutes)}`
                    : " · Nenhum bloco planejado"}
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
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-black/[0.10] px-5 py-10 text-center dark:border-white/[0.10]">
                <CalendarDays
                  className="h-8 w-8 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">
                  Nenhum bloco planejado para hoje
                </p>
                <p className="mt-1 max-w-xs text-xs text-[var(--text-secondary)]">
                  Adicione blocos no seu plano semanal para iniciar sessões de foco com um clique.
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
              <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                {todayBlocks.map((block) => {
                  const subject = subjectById.get(block.subjectId);
                  const subjectColor = subject?.color ?? "#8B5CF6";
                  const subjectName = subject?.name ?? "Matéria removida";

                  return (
                    <li
                      key={block.id}
                      className="flex flex-col gap-3 py-3.5 first:pt-1 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <button
                          type="button"
                          onClick={() => toggleStudyBlock(block.id)}
                          aria-pressed={block.completed}
                          aria-label={
                            block.completed
                              ? `Desmarcar bloco de ${subjectName}`
                              : `Concluir bloco de ${subjectName}`
                          }
                          className={[
                            "mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                            block.completed
                              ? "border-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]"
                              : "border-black/[0.18] bg-transparent hover:border-black/[0.35] dark:border-white/[0.20] dark:hover:border-white/[0.40]",
                          ].join(" ")}
                        >
                          {block.completed && (
                            <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: subjectColor }}
                              aria-hidden="true"
                            />
                            <span
                              className={[
                                "truncate text-sm font-medium transition-opacity",
                                block.completed
                                  ? "text-[var(--text-muted)] line-through"
                                  : "text-[var(--text-primary)]",
                              ].join(" ")}
                            >
                              {subjectName}
                            </span>
                            <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-black/[0.03] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] dark:border-white/[0.09] dark:bg-white/[0.05]">
                              {STUDY_BLOCK_TYPE_LABELS[block.type]}
                            </span>
                            <span className="text-xs text-[var(--text-muted)] tabular-nums">
                              {block.durationMin} min
                            </span>
                          </div>

                          {block.topic && (
                            <p
                              className={[
                                "mt-1 truncate text-xs",
                                block.completed
                                  ? "text-[var(--text-muted)] line-through opacity-75"
                                  : "text-[var(--text-secondary)]",
                              ].join(" ")}
                            >
                              {block.topic}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center justify-end pl-8 sm:pl-0">
                        <button
                          type="button"
                          onClick={() =>
                            launchFocusSession({
                              subjectId: block.subjectId,
                              type: block.type,
                              topic: block.topic,
                              durationMin: block.durationMin,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.09] bg-black/[0.03] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-black/[0.16] hover:bg-black/[0.07] dark:border-white/[0.10] dark:bg-white/[0.05] dark:hover:border-white/[0.18] dark:hover:bg-white/[0.10]"
                        >
                          <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                          <span>Focar</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </GlassCard>
        </section>

        {/* Right: Progresso nas matérias + Próximas provas */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          {/* Progresso nas matérias */}
          <GlassCard>
            <div className="flex items-center justify-between gap-3 pb-4">
              <h2 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                Progresso nas matérias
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

            {state.subjects.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-black/[0.10] px-4 py-7 text-center dark:border-white/[0.10]">
                <BookOpen
                  className="h-6 w-6 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <p className="mt-2.5 text-sm font-medium text-[var(--text-primary)]">
                  Nenhuma matéria cadastrada
                </p>
                <button
                  type="button"
                  onClick={() => setActiveModule("subjects")}
                  className="mt-3 inline-flex items-center gap-1 rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-3.5 py-1.5 text-xs font-medium text-slate-950 transition-colors hover:bg-slate-900/[0.12] dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white dark:hover:bg-white/[0.16]"
                >
                  <span>Adicionar matérias</span>
                </button>
              </div>
            ) : (
              <ul className="space-y-3.5">
                {state.subjects.map((subject) => {
                  const totalTopics = subject.topics.length;
                  const masteredTopics = subject.topics.filter(
                    (topic) => topic.completed
                  ).length;
                  const pct =
                    totalTopics > 0
                      ? Math.round((masteredTopics / totalTopics) * 100)
                      : 0;

                  return (
                    <li key={subject.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: subject.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate font-medium text-[var(--text-primary)]">
                            {subject.name}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 text-xs tabular-nums">
                          <span className="text-[var(--text-muted)]">
                            {masteredTopics}/{totalTopics}
                          </span>
                          <span className="w-9 text-right font-medium text-[var(--text-secondary)]">
                            {pct}%
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.07]">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: subject.color,
                          }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </GlassCard>

          {/* Próximas provas */}
          <GlassCard>
            <div className="flex items-center justify-between gap-3 pb-4">
              <h2 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                Próximas provas
              </h2>
              <button
                type="button"
                onClick={() => setActiveModule("schedule")}
                className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07]"
              >
                <span>Cronograma</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {upcomingEvents.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-black/[0.10] px-4 py-7 text-center dark:border-white/[0.10]">
                <CalendarClock
                  className="h-6 w-6 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <p className="mt-2.5 text-sm font-medium text-[var(--text-primary)]">
                  Nenhum evento próximo
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Cadastre provas, entregas e simulados no calendário.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                {upcomingEvents.slice(0, 5).map((event) => {
                  const daysLeft = diffDaysBetweenKeys(todayKey, event.date);
                  const subject = event.subjectId
                    ? subjectById.get(event.subjectId)
                    : undefined;

                  return (
                    <li
                      key={event.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0.5 last:pb-0"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                            {event.title}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                          <span className="tabular-nums">
                            {formatShortPtBrDate(event.date)}
                          </span>
                          {subject && (
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: subject.color }}
                                aria-hidden="true"
                              />
                              <span className="truncate">{subject.name}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${EVENT_KIND_STYLES[event.kind]}`}
                        >
                          {CALENDAR_EVENT_KIND_LABELS[event.kind]}
                        </span>
                        <span className="text-[11px] font-medium text-[var(--text-secondary)] tabular-nums">
                          {formatCompactCountdown(daysLeft)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
