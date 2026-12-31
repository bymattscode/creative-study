"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  RotateCcw,
  X,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { formatMinutesAsHours } from "@/lib/date-utils";
import {
  STUDY_BLOCK_TYPE_LABELS,
  type FocusLaunchTarget,
  type StudyBlockType,
  type Subject,
} from "@/lib/storage";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassSelect, type GlassSelectOption } from "@/components/ui/GlassSelect";

type TimerMode = "focus" | "shortBreak" | "longBreak" | "free";

interface CompletionFeedback {
  durationMin: number;
  subjectId: string;
  subjectName: string;
  topic: string;
  reviewScheduled: boolean;
}

const STUDY_TYPES: StudyBlockType[] = ["teoria", "questoes", "revisao"];

const RING_SIZE = 272;
const RING_STROKE = 4.5;
const RING_RADIUS = (RING_SIZE - RING_STROKE * 2) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const ELEVATED_PILL_SELECTED =
  "bg-slate-900/[0.08] text-slate-950 border-slate-900/[0.14] dark:bg-white/[0.12] dark:text-white dark:border-white/[0.15]";
const ELEVATED_PILL_IDLE =
  "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/[0.03] dark:hover:bg-white/[0.04]";

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatSessionTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  return `${String(parsed.getHours()).padStart(2, "0")}:${String(parsed.getMinutes()).padStart(2, "0")}`;
}

export function StudioModule() {
  const {
    state,
    focusTarget,
    clearFocusTarget,
    logStudySession,
    addReview,
    todayKey,
  } = useStudy();

  const { focusMin, shortBreakMin, longBreakMin } = state.profile.pomodoro;

  const [mode, setMode] = useState<TimerMode>("focus");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    () => state.subjects[0]?.id ?? ""
  );
  const [studyType, setStudyType] = useState<StudyBlockType>("teoria");
  const [topic, setTopic] = useState<string>("");

  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerFinished, setTimerFinished] = useState(false);
  const [hasAutoLogged, setHasAutoLogged] = useState(false);
  const [breakFinishedNotice, setBreakFinishedNotice] = useState(false);
  const [completionFeedback, setCompletionFeedback] =
    useState<CompletionFeedback | null>(null);

  // Sync incoming focusTarget from other modules without triggering effect-cascade
  const [appliedTarget, setAppliedTarget] = useState<FocusLaunchTarget | null>(
    null
  );
  if (focusTarget && focusTarget !== appliedTarget) {
    setAppliedTarget(focusTarget);
    setMode("focus");
    setSelectedSubjectId(focusTarget.subjectId);
    setStudyType(focusTarget.type);
    setTopic(focusTarget.topic ?? "");
    setIsRunning(false);
    setElapsedSeconds(0);
    setTimerFinished(false);
    setHasAutoLogged(false);
    setBreakFinishedNotice(false);
    setCompletionFeedback(null);
  }

  useEffect(() => {
    if (focusTarget) {
      clearFocusTarget();
    }
  }, [focusTarget, clearFocusTarget]);

  const effectiveSubjectId = useMemo(() => {
    if (
      selectedSubjectId &&
      state.subjects.some((s) => s.id === selectedSubjectId)
    ) {
      return selectedSubjectId;
    }
    return state.subjects[0]?.id ?? "";
  }, [selectedSubjectId, state.subjects]);

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    for (const subject of state.subjects) {
      map.set(subject.id, subject);
    }
    return map;
  }, [state.subjects]);

  const activeSubject = subjectMap.get(effectiveSubjectId) ?? null;

  const subjectOptions: GlassSelectOption[] = useMemo(
    () =>
      state.subjects.map((subject) => ({
        value: subject.id,
        label: subject.name,
        colorHex: subject.color,
      })),
    [state.subjects]
  );

  const modeDurationSeconds = useMemo(() => {
    if (mode === "focus") return Math.max(1, focusMin) * 60;
    if (mode === "shortBreak") return Math.max(1, shortBreakMin) * 60;
    if (mode === "longBreak") return Math.max(1, longBreakMin) * 60;
    return 0;
  }, [mode, focusMin, shortBreakMin, longBreakMin]);

  const isBreakMode = mode === "shortBreak" || mode === "longBreak";

  // Wall-clock reference so background browser tabs stay accurate
  const startedAtMsRef = useRef<number>(0);

  const recordSessionAndNotify = useCallback(
    (durationMin: number) => {
      if (!effectiveSubjectId || !activeSubject) return;
      const cleanTopic = topic.trim();
      const safeDuration = Math.max(1, Math.round(durationMin));

      logStudySession({
        subjectId: effectiveSubjectId,
        type: studyType,
        durationMin: safeDuration,
        topic: cleanTopic || undefined,
      });

      setCompletionFeedback({
        durationMin: safeDuration,
        subjectId: effectiveSubjectId,
        subjectName: activeSubject.name,
        topic: cleanTopic || activeSubject.name,
        reviewScheduled: false,
      });
    },
    [effectiveSubjectId, activeSubject, topic, logStudySession, studyType]
  );

  const recordSessionRef = useRef(recordSessionAndNotify);
  useEffect(() => {
    recordSessionRef.current = recordSessionAndNotify;
  }, [recordSessionAndNotify]);

  useEffect(() => {
    if (!isRunning) return;

    startedAtMsRef.current = Date.now() - elapsedSeconds * 1000;

    const intervalId = window.setInterval(() => {
      const nextElapsed = Math.max(
        0,
        Math.floor((Date.now() - startedAtMsRef.current) / 1000)
      );

      if (mode === "free") {
        setElapsedSeconds(nextElapsed);
        return;
      }

      if (nextElapsed >= modeDurationSeconds) {
        window.clearInterval(intervalId);
        setElapsedSeconds(modeDurationSeconds);
        setIsRunning(false);
        setTimerFinished(true);

        if (mode === "focus") {
          setHasAutoLogged(true);
          recordSessionRef.current(Math.max(1, focusMin));
        } else {
          setBreakFinishedNotice(true);
        }
        return;
      }

      setElapsedSeconds(nextElapsed);
    }, 250);

    return () => {
      window.clearInterval(intervalId);
    };
    // Intentionally start/stop interval only when isRunning, mode, or target duration changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, mode, modeDurationSeconds, focusMin]);

  const handleSelectMode = (nextMode: TimerMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setIsRunning(false);
    setElapsedSeconds(0);
    setTimerFinished(false);
    setHasAutoLogged(false);
    setBreakFinishedNotice(false);
  };

  const handleToggleStartPause = () => {
    if (isRunning) {
      setIsRunning(false);
      return;
    }

    if (timerFinished) {
      setElapsedSeconds(0);
      setTimerFinished(false);
      setHasAutoLogged(false);
      setBreakFinishedNotice(false);
    }

    setCompletionFeedback(null);
    setBreakFinishedNotice(false);
    setIsRunning(true);
  };

  const handleReset = () => {
    setIsRunning(false);
    setElapsedSeconds(0);
    setTimerFinished(false);
    setHasAutoLogged(false);
    setBreakFinishedNotice(false);
  };

  const canCompleteSession =
    !isBreakMode &&
    Boolean(effectiveSubjectId) &&
    !hasAutoLogged &&
    (elapsedSeconds > 0 || (mode === "focus" && timerFinished));

  const handleCompleteSession = () => {
    if (!canCompleteSession) return;

    const durationMin =
      mode === "focus" && (timerFinished || elapsedSeconds >= modeDurationSeconds)
        ? Math.max(1, focusMin)
        : Math.max(1, Math.round(elapsedSeconds / 60));

    recordSessionAndNotify(durationMin);
    setIsRunning(false);
    setElapsedSeconds(0);
    setTimerFinished(false);
    setHasAutoLogged(false);
  };

  const handleScheduleSpacedReview = () => {
    if (!completionFeedback || completionFeedback.reviewScheduled) return;
    addReview({
      subjectId: completionFeedback.subjectId,
      topic: completionFeedback.topic,
    });
    setCompletionFeedback((prev) =>
      prev ? { ...prev, reviewScheduled: true } : null
    );
  };

  const displaySeconds =
    mode === "free"
      ? elapsedSeconds
      : Math.max(0, modeDurationSeconds - elapsedSeconds);

  const progressRatio = useMemo(() => {
    if (mode === "free") {
      if (elapsedSeconds === 0) return 0;
      const cyclePos = (elapsedSeconds % 60) / 60;
      return cyclePos === 0 ? 1 : cyclePos;
    }
    if (modeDurationSeconds <= 0) return 0;
    return Math.min(1, Math.max(0, elapsedSeconds / modeDurationSeconds));
  }, [mode, elapsedSeconds, modeDurationSeconds]);

  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progressRatio);

  const modeLabel = useMemo(() => {
    if (mode === "focus") return "Foco";
    if (mode === "shortBreak") return "Pausa Curta";
    if (mode === "longBreak") return "Pausa Longa";
    return "Cronômetro livre";
  }, [mode]);

  const todaySessions = useMemo(
    () =>
      state.studySessions
        .filter((s) => s.date === todayKey)
        .slice()
        .sort((a, b) => b.completedAt.localeCompare(a.completedAt)),
    [state.studySessions, todayKey]
  );

  const todayTotalMinutes = useMemo(
    () => todaySessions.reduce((acc, s) => acc + s.durationMin, 0),
    [todaySessions]
  );

  const modePills: { id: TimerMode; label: string }[] = [
    { id: "focus", label: `Foco ${focusMin}m` },
    { id: "shortBreak", label: `Pausa Curta ${shortBreakMin}m` },
    { id: "longBreak", label: `Pausa Longa ${longBreakMin}m` },
    { id: "free", label: "Livre" },
  ];

  const isResetDisabled = !isRunning && elapsedSeconds === 0 && !timerFinished;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Estúdio
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Ciclos cronometrados com registro automático nas horas líquidas.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 self-start rounded-full border border-black/[0.08] bg-black/[0.025] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] dark:border-white/[0.08] dark:bg-white/[0.03] sm:self-auto">
          <Clock className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
          <span>Hoje:</span>
          <span className="tabular-nums font-semibold text-[var(--text-primary)]">
            {formatMinutesAsHours(todayTotalMinutes)}
          </span>
          <span className="text-[var(--text-muted)]">·</span>
          <span className="tabular-nums">
            {todaySessions.length}{" "}
            {todaySessions.length === 1 ? "sessão" : "sessões"}
          </span>
        </div>
      </div>

      {/* Main Studio Card */}
      <GlassCard padding="lg" className="space-y-7">
        {/* Top Mode Selector */}
        <div className="flex justify-center">
          <div
            role="tablist"
            aria-label="Modo do cronômetro"
            className="inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-black/[0.08] bg-black/[0.025] p-1 dark:border-white/[0.08] dark:bg-white/[0.03]"
          >
            {modePills.map((pill) => {
              const selected = mode === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => handleSelectMode(pill.id)}
                  className={[
                    "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm",
                    selected ? ELEVATED_PILL_SELECTED : ELEVATED_PILL_IDLE,
                  ].join(" ")}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Session Configuration Row (no nested heavy boxes) */}
        <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label htmlFor="studio-subject-select" className="sr-only">
              Matéria da sessão
            </label>
            <GlassSelect
              id="studio-subject-select"
              aria-label="Matéria da sessão"
              value={effectiveSubjectId}
              onChange={setSelectedSubjectId}
              options={subjectOptions}
              placeholder="Nenhuma matéria cadastrada"
              disabled={subjectOptions.length === 0}
            />
          </div>

          <div className="md:col-span-4">
            <div
              role="radiogroup"
              aria-label="Tipo de estudo"
              className="grid grid-cols-3 gap-1 rounded-full border border-black/[0.08] bg-black/[0.025] p-1 dark:border-white/[0.08] dark:bg-white/[0.03]"
            >
              {STUDY_TYPES.map((typeKey) => {
                const selected = studyType === typeKey;
                return (
                  <button
                    key={typeKey}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setStudyType(typeKey)}
                    className={[
                      "rounded-full border px-2.5 py-1.5 text-xs font-medium transition-colors",
                      selected ? ELEVATED_PILL_SELECTED : ELEVATED_PILL_IDLE,
                    ].join(" ")}
                  >
                    {STUDY_BLOCK_TYPE_LABELS[typeKey]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="studio-topic-input" className="sr-only">
              Tópico opcional
            </label>
            <input
              id="studio-topic-input"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Tópico opcional (ex.: Derivadas parciais)"
              className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        {/* Central Precision Circular Timer */}
        <div className="flex flex-col items-center justify-center py-2">
          <div
            className="relative flex items-center justify-center"
            style={{ width: RING_SIZE, height: RING_SIZE }}
          >
            <svg
              width={RING_SIZE}
              height={RING_SIZE}
              viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
              className="-rotate-90"
              aria-hidden="true"
            >
              {/* Subtle inner precision hairline */}
              <circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_RADIUS - 12}
                fill="none"
                strokeWidth={1}
                className="stroke-black/[0.05] dark:stroke-white/[0.05]"
              />
              {/* Main background track */}
              <circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_RADIUS}
                fill="none"
                strokeWidth={RING_STROKE}
                className="stroke-black/[0.08] dark:stroke-white/[0.08]"
              />
              {/* Active progress arc (zero glow) */}
              <circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_RADIUS}
                fill="none"
                stroke="var(--accent-lime-fill)"
                strokeWidth={RING_STROKE}
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
                className="transition-[stroke-dashoffset] duration-300 ease-out"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
                <span
                  className={[
                    "h-1.5 w-1.5 rounded-full transition-colors",
                    isRunning
                      ? "animate-pulse bg-[var(--accent-lime-fill)]"
                      : "bg-slate-400/50 dark:bg-white/25",
                  ].join(" ")}
                  aria-hidden="true"
                />
                <span>{modeLabel}</span>
              </div>

              <div
                aria-live="off"
                className="tabular-nums font-display text-5xl font-semibold tracking-tight text-[var(--text-primary)] leading-none sm:text-[54px]"
              >
                {formatClock(displaySeconds)}
              </div>

              <div className="mt-3 flex max-w-[196px] items-center justify-center gap-1.5 text-xs text-[var(--text-secondary)]">
                {activeSubject ? (
                  <>
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: activeSubject.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium text-[var(--text-primary)]">
                      {activeSubject.name}
                    </span>
                    <span className="text-[var(--text-muted)]">·</span>
                    <span className="shrink-0">
                      {STUDY_BLOCK_TYPE_LABELS[studyType]}
                    </span>
                  </>
                ) : (
                  <span className="text-[var(--text-muted)]">
                    Cadastre uma matéria para registrar
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Timer Controls */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleToggleStartPause}
              className="inline-flex min-w-[136px] items-center justify-center gap-2 rounded-full bg-[#BEF264] px-6 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a]"
            >
              {isRunning ? (
                <>
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Iniciar</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleReset}
              disabled={isResetDisabled}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-black/[0.10] px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Resetar</span>
            </button>

            <button
              type="button"
              onClick={handleCompleteSession}
              disabled={!canCompleteSession}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-black/[0.10] px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Concluir sessão</span>
            </button>
          </div>
        </div>

        {/* Inline Completion Feedback Bar */}
        <AnimatePresence>
          {completionFeedback && (
            <motion.div
              key="session-completed-bar"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              role="status"
              className="flex flex-col gap-3 rounded-2xl border border-black/[0.08] bg-black/[0.025] px-4 py-3.5 dark:border-white/[0.08] dark:bg-white/[0.03] sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-[var(--accent-lime-text)]"
                  aria-hidden="true"
                />
                <div className="min-w-0 text-sm">
                  <span className="font-medium text-[var(--text-primary)]">
                    +{completionFeedback.durationMin} min salvos nas horas líquidas
                  </span>
                  <span className="ml-2 text-xs text-[var(--text-muted)]">
                    {completionFeedback.subjectName}
                    {completionFeedback.topic !== completionFeedback.subjectName
                      ? ` · ${completionFeedback.topic}`
                      : ""}
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleScheduleSpacedReview}
                  disabled={completionFeedback.reviewScheduled}
                  className={[
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                    completionFeedback.reviewScheduled
                      ? "cursor-default border-black/[0.08] bg-black/[0.04] text-[var(--accent-lime-text)] dark:border-white/[0.10] dark:bg-white/[0.06]"
                      : "border-black/[0.12] bg-white/70 text-[var(--text-primary)] hover:bg-black/[0.04] dark:border-white/[0.14] dark:bg-white/[0.08] dark:hover:bg-white/[0.12]",
                  ].join(" ")}
                >
                  {completionFeedback.reviewScheduled ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Revisão agendada</span>
                    </>
                  ) : (
                    <>
                      <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Agendar revisão espaçada</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setCompletionFeedback(null)}
                  aria-label="Dispensar aviso"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          )}

          {breakFinishedNotice && !completionFeedback && (
            <motion.div
              key="break-finished-bar"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              role="status"
              className="flex flex-col gap-3 rounded-2xl border border-black/[0.08] bg-black/[0.025] px-4 py-3 dark:border-white/[0.08] dark:bg-white/[0.03] sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="text-sm text-[var(--text-primary)]">
                Pausa concluída. Pronto para iniciar o próximo bloco de foco.
              </span>
              <button
                type="button"
                onClick={() => handleSelectMode("focus")}
                className="self-start rounded-full border border-black/[0.12] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-black/[0.04] dark:border-white/[0.14] dark:hover:bg-white/[0.08] sm:self-auto"
              >
                Voltar para Foco {focusMin}m
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </GlassCard>

      {/* Bottom Compact Card: Today's Recorded Sessions */}
      <GlassCard padding="md" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
              Sessões de hoje
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Histórico das sessões concluídas nesta data.
            </p>
          </div>
          <span className="tabular-nums text-sm font-semibold text-[var(--text-primary)]">
            {formatMinutesAsHours(todayTotalMinutes)}
          </span>
        </div>

        {todaySessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-black/[0.09] px-4 py-8 text-center dark:border-white/[0.09]">
            <Clock
              className="mb-2 h-5 w-5 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Nenhuma sessão registrada hoje
            </p>
            <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
              Inicie o cronômetro acima e conclua um ciclo para acumular horas líquidas.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
            {todaySessions.map((session) => {
              const subject = subjectMap.get(session.subjectId);
              const timeStr = formatSessionTime(session.completedAt);
              return (
                <li
                  key={session.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: subject?.color ?? "#A3E635",
                      }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {subject?.name ?? "Matéria removida"}
                        </span>
                        <span className="rounded-full border border-black/[0.08] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] dark:border-white/[0.08]">
                          {STUDY_BLOCK_TYPE_LABELS[session.type]}
                        </span>
                      </div>
                      {session.topic && (
                        <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                          {session.topic}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    {timeStr && (
                      <span className="tabular-nums text-xs text-[var(--text-muted)]">
                        {timeStr}
                      </span>
                    )}
                    <span className="tabular-nums text-sm font-semibold text-[var(--text-primary)]">
                      {formatMinutesAsHours(session.durationMin)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </GlassCard>
    </div>
  );
}
