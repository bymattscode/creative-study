"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarCheck2,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  CloudRain,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Waves,
  X,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import {
  AMBIENT_SOUND_LABELS,
  AmbientAudioEngine,
  type AmbientSoundMode,
} from "@/lib/ambient-audio";
import { formatMinutesAsHours } from "@/lib/date-utils";
import {
  STUDY_BLOCK_TYPE_LABELS,
  type FocusLaunchTarget,
  type StudyBlock,
  type StudyBlockType,
  type Subject,
} from "@/lib/storage";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassSelect, type GlassSelectOption } from "@/components/ui/GlassSelect";

type TimerPreset = "pomodoro" | "deep" | "custom";
type TimerPhase = "focus" | "break";

interface CompletionFeedback {
  durationMin: number;
  subjectId: string;
  subjectName: string;
  topic: string;
  pendingBlockId: string | null;
  pendingBlockLabel: string | null;
  blockCompleted: boolean;
  reviewScheduled: boolean;
}

const STUDY_TYPES: StudyBlockType[] = ["teoria", "questoes", "revisao"];
const AMBIENT_MODES: AmbientSoundMode[] = ["silence", "brown", "rain"];

const DEEP_STUDY_FOCUS_MIN = 50;
const DEEP_STUDY_BREAK_MIN = 10;

const RING_SIZE = 272;
const RING_STROKE = 4.5;
const RING_RADIUS = (RING_SIZE - RING_STROKE * 2) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const ELEVATED_PILL_SELECTED =
  "bg-slate-900/[0.08] text-slate-950 border-slate-900/[0.14] dark:bg-white/[0.12] dark:text-white dark:border-white/[0.15]";
const ELEVATED_PILL_IDLE =
  "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/[0.03] dark:hover:bg-white/[0.04]";

function clampInt(raw: string, fallback: number, min: number, max: number): number {
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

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
    markStudyBlockCompleted,
    addReview,
    todayKey,
    todayWeekday,
  } = useStudy();

  const pomodoroFocusMin = Math.max(1, state.profile.pomodoro.focusMin || 25);
  const pomodoroBreakMin = Math.max(1, state.profile.pomodoro.shortBreakMin || 5);

  const [preset, setPreset] = useState<TimerPreset>("pomodoro");
  const [phase, setPhase] = useState<TimerPhase>("focus");
  const [customFocusInput, setCustomFocusInput] = useState<string>("40");
  const [customBreakInput, setCustomBreakInput] = useState<string>("10");

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    () => state.subjects[0]?.id ?? ""
  );
  const [studyType, setStudyType] = useState<StudyBlockType>("teoria");
  const [topic, setTopic] = useState<string>("");
  const [linkedBlockId, setLinkedBlockId] = useState<string | null>(null);

  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerFinished, setTimerFinished] = useState(false);
  const [hasAutoLogged, setHasAutoLogged] = useState(false);
  const [breakFinishedNotice, setBreakFinishedNotice] = useState(false);
  const [completionFeedback, setCompletionFeedback] =
    useState<CompletionFeedback | null>(null);

  // Ambient sound state + lazy Web Audio engine
  const [ambientMode, setAmbientMode] = useState<AmbientSoundMode>("silence");
  const [ambientVolume, setAmbientVolume] = useState<number>(28);
  const audioEngineRef = useRef<AmbientAudioEngine | null>(null);

  const getAudioEngine = useCallback((): AmbientAudioEngine => {
    if (!audioEngineRef.current) {
      audioEngineRef.current = new AmbientAudioEngine();
    }
    return audioEngineRef.current;
  }, []);

  useEffect(() => {
    return () => {
      audioEngineRef.current?.dispose();
      audioEngineRef.current = null;
    };
  }, []);

  const handleSelectAmbientMode = (nextMode: AmbientSoundMode) => {
    setAmbientMode(nextMode);
    const engine = getAudioEngine();
    engine.setVolume(ambientVolume / 100);
    engine.setMode(nextMode);
  };

  const handleAmbientVolumeChange = (nextVolume: number) => {
    const safe = Math.max(5, Math.min(100, Math.round(nextVolume)));
    setAmbientVolume(safe);
    if (ambientMode !== "silence") {
      getAudioEngine().setVolume(safe / 100);
    }
  };

  // Sync incoming focusTarget from other modules without triggering effect-cascade
  const [appliedTarget, setAppliedTarget] = useState<FocusLaunchTarget | null>(
    null
  );
  if (focusTarget && focusTarget !== appliedTarget) {
    setAppliedTarget(focusTarget);
    setSelectedSubjectId(focusTarget.subjectId);
    setStudyType(focusTarget.type);
    setTopic(focusTarget.topic ?? "");
    setLinkedBlockId(focusTarget.blockId ?? null);
    setPhase("focus");

    if (focusTarget.durationMin && focusTarget.durationMin > 0) {
      const targetMin = Math.max(1, Math.min(180, Math.round(focusTarget.durationMin)));
      if (targetMin === DEEP_STUDY_FOCUS_MIN) {
        setPreset("deep");
      } else if (targetMin === pomodoroFocusMin) {
        setPreset("pomodoro");
      } else {
        setPreset("custom");
        setCustomFocusInput(String(targetMin));
      }
    } else {
      setPreset("pomodoro");
    }

    setIsRunning(false);
    setElapsedSeconds(0);
    setTimerFinished(false);
    setHasAutoLogged(false);
    setBreakFinishedNotice(false);
    setCompletionFeedback(null);
  }

  const elapsedSecondsRef = useRef<number>(0);
  useEffect(() => {
    elapsedSecondsRef.current = elapsedSeconds;
  }, [elapsedSeconds]);

  useEffect(() => {
    if (focusTarget) {
      elapsedSecondsRef.current = 0;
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

  const customFocusMin = useMemo(
    () => clampInt(customFocusInput, 40, 1, 180),
    [customFocusInput]
  );
  const customBreakMin = useMemo(
    () => clampInt(customBreakInput, 10, 1, 60),
    [customBreakInput]
  );

  const activeFocusMin = useMemo(() => {
    if (preset === "pomodoro") return pomodoroFocusMin;
    if (preset === "deep") return DEEP_STUDY_FOCUS_MIN;
    return customFocusMin;
  }, [preset, pomodoroFocusMin, customFocusMin]);

  const activeBreakMin = useMemo(() => {
    if (preset === "pomodoro") return pomodoroBreakMin;
    if (preset === "deep") return DEEP_STUDY_BREAK_MIN;
    return customBreakMin;
  }, [preset, pomodoroBreakMin, customBreakMin]);

  const targetDurationSeconds = useMemo(
    () => (phase === "focus" ? activeFocusMin : activeBreakMin) * 60,
    [phase, activeFocusMin, activeBreakMin]
  );

  const activeLinkedBlock = useMemo(() => {
    if (!linkedBlockId) return null;
    const found = state.studyBlocks.find((b) => b.id === linkedBlockId);
    if (!found || found.completed) return null;
    return found;
  }, [linkedBlockId, state.studyBlocks]);

  const findMatchingPendingBlock = useCallback((): StudyBlock | null => {
    if (linkedBlockId) {
      const explicit = state.studyBlocks.find(
        (b) => b.id === linkedBlockId && !b.completed
      );
      if (explicit) return explicit;
    }

    if (!effectiveSubjectId) return null;

    const todayPending = state.studyBlocks.filter(
      (b) =>
        !b.completed &&
        b.subjectId === effectiveSubjectId &&
        (b.dayOfWeek === todayWeekday || b.pinnedForToday)
    );

    if (todayPending.length === 0) return null;
    const sameType = todayPending.find((b) => b.type === studyType);
    return sameType ?? todayPending[0];
  }, [
    linkedBlockId,
    state.studyBlocks,
    effectiveSubjectId,
    todayWeekday,
    studyType,
  ]);

  // Wall-clock reference so background tabs stay accurate and typing never resets interval
  const startedAtMsRef = useRef<number>(0);

  const recordSessionAndNotify = useCallback(
    (durationMin: number) => {
      if (!effectiveSubjectId || !activeSubject) return;
      const cleanTopic = topic.trim();
      const safeDuration = Math.max(1, Math.round(durationMin));
      const matchedBlock = findMatchingPendingBlock();

      logStudySession({
        subjectId: effectiveSubjectId,
        type: studyType,
        durationMin: safeDuration,
        topic: cleanTopic || undefined,
        blockId: matchedBlock?.id,
      });

      const blockLabel = matchedBlock
        ? `${STUDY_BLOCK_TYPE_LABELS[matchedBlock.type]} · ${formatMinutesAsHours(matchedBlock.durationMin)}${matchedBlock.topic ? ` · ${matchedBlock.topic}` : ""}`
        : null;

      setCompletionFeedback({
        durationMin: safeDuration,
        subjectId: effectiveSubjectId,
        subjectName: activeSubject.name,
        topic: cleanTopic || activeSubject.name,
        pendingBlockId: matchedBlock?.id ?? null,
        pendingBlockLabel: blockLabel,
        blockCompleted: false,
        reviewScheduled: false,
      });
    },
    [
      effectiveSubjectId,
      activeSubject,
      topic,
      findMatchingPendingBlock,
      logStudySession,
      studyType,
    ]
  );

  const recordSessionRef = useRef(recordSessionAndNotify);
  useEffect(() => {
    recordSessionRef.current = recordSessionAndNotify;
  }, [recordSessionAndNotify]);

  useEffect(() => {
    if (!isRunning) return;

    startedAtMsRef.current = Date.now() - elapsedSecondsRef.current * 1000;

    const intervalId = window.setInterval(() => {
      const nextElapsed = Math.max(
        0,
        Math.floor((Date.now() - startedAtMsRef.current) / 1000)
      );

      if (nextElapsed >= targetDurationSeconds) {
        window.clearInterval(intervalId);
        elapsedSecondsRef.current = targetDurationSeconds;
        setElapsedSeconds(targetDurationSeconds);
        setIsRunning(false);
        setTimerFinished(true);

        if (phase === "focus") {
          setHasAutoLogged(true);
          recordSessionRef.current(activeFocusMin);
        } else {
          setBreakFinishedNotice(true);
        }
        return;
      }

      elapsedSecondsRef.current = nextElapsed;
      setElapsedSeconds(nextElapsed);
    }, 250);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isRunning, phase, targetDurationSeconds, activeFocusMin]);

  const resetTimerState = () => {
    elapsedSecondsRef.current = 0;
    setIsRunning(false);
    setElapsedSeconds(0);
    setTimerFinished(false);
    setHasAutoLogged(false);
    setBreakFinishedNotice(false);
  };

  const handleSelectPreset = (nextPreset: TimerPreset) => {
    if (nextPreset === preset) return;
    setPreset(nextPreset);
    resetTimerState();
  };

  const handleSelectPhase = (nextPhase: TimerPhase) => {
    if (nextPhase === phase) return;
    setPhase(nextPhase);
    resetTimerState();
  };

  const handleCustomFocusChange = (value: string) => {
    if (value !== "" && !/^\d{0,3}$/.test(value)) return;
    setCustomFocusInput(value);
    if (!isRunning) {
      resetTimerState();
    }
  };

  const handleCustomBreakChange = (value: string) => {
    if (value !== "" && !/^\d{0,2}$/.test(value)) return;
    setCustomBreakInput(value);
    if (!isRunning) {
      resetTimerState();
    }
  };

  const handleToggleStartPause = () => {
    if (isRunning) {
      setIsRunning(false);
      return;
    }

    if (timerFinished) {
      elapsedSecondsRef.current = 0;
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
    resetTimerState();
  };

  const canCompleteSession =
    phase === "focus" &&
    Boolean(effectiveSubjectId) &&
    !hasAutoLogged &&
    (elapsedSeconds > 0 || timerFinished);

  const handleCompleteSession = () => {
    if (!canCompleteSession) return;

    const durationMin =
      timerFinished || elapsedSeconds >= targetDurationSeconds
        ? activeFocusMin
        : Math.max(1, Math.round(elapsedSeconds / 60));

    recordSessionAndNotify(durationMin);
    resetTimerState();
  };

  const handleMarkLinkedBlockCompleted = () => {
    if (
      !completionFeedback ||
      !completionFeedback.pendingBlockId ||
      completionFeedback.blockCompleted
    ) {
      return;
    }
    markStudyBlockCompleted(completionFeedback.pendingBlockId);
    if (linkedBlockId === completionFeedback.pendingBlockId) {
      setLinkedBlockId(null);
    }
    setCompletionFeedback((prev) =>
      prev ? { ...prev, blockCompleted: true } : null
    );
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

  const displaySeconds = Math.max(0, targetDurationSeconds - elapsedSeconds);
  const progressRatio =
    targetDurationSeconds > 0
      ? Math.min(1, Math.max(0, elapsedSeconds / targetDurationSeconds))
      : 0;
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progressRatio);

  const presetPills: { id: TimerPreset; label: string }[] = [
    {
      id: "pomodoro",
      label: `Pomodoro ${pomodoroFocusMin}/${pomodoroBreakMin}`,
    },
    { id: "deep", label: "Deep Study 50/10" },
    { id: "custom", label: "Personalizado" },
  ];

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

  const isResetDisabled = !isRunning && elapsedSeconds === 0 && !timerFinished;

  // Check if the pending block inside completionFeedback was already completed elsewhere
  const feedbackBlockStillPending = useMemo(() => {
    if (!completionFeedback?.pendingBlockId) return false;
    if (completionFeedback.blockCompleted) return false;
    const block = state.studyBlocks.find(
      (b) => b.id === completionFeedback.pendingBlockId
    );
    return Boolean(block && !block.completed);
  }, [completionFeedback, state.studyBlocks]);

  const primaryActionLabel = isRunning
    ? "Pausar"
    : phase === "focus"
      ? "Iniciar foco"
      : "Iniciar pausa";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Estúdio
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Ciclos de foco cronometrados com som ambiente e registro automático.
          </p>
        </div>

        <div className="cs-subcard inline-flex items-center gap-2 self-start rounded-full px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] sm:self-auto">
          <Clock
            className="h-3.5 w-3.5 text-[var(--text-muted)]"
            aria-hidden="true"
          />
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
      <GlassCard padding="lg" className="space-y-6">
        {/* Preset + Phase Controls */}
        <div className="flex flex-col items-center justify-between gap-3 md:flex-row">
          <div
            role="tablist"
            aria-label="Modo de ciclo"
            className="cs-subcard inline-flex flex-wrap items-center justify-center gap-1 rounded-full p-1"
          >
            {presetPills.map((pill) => {
              const selected = preset === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => handleSelectPreset(pill.id)}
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

          <div
            role="tablist"
            aria-label="Fase do cronômetro"
            className="cs-subcard inline-flex items-center gap-1 rounded-full p-1"
          >
            {(
              [
                { id: "focus", label: "Foco", min: activeFocusMin },
                { id: "break", label: "Pausa", min: activeBreakMin },
              ] as const
            ).map((item) => {
              const selected = phase === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => handleSelectPhase(item.id)}
                  className={[
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm",
                    selected ? ELEVATED_PILL_SELECTED : ELEVATED_PILL_IDLE,
                  ].join(" ")}
                >
                  <span>{item.label}</span>
                  <span className="tabular-nums text-[11px] opacity-70">
                    {item.min}m
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Inline Custom Duration Bar */}
        <AnimatePresence initial={false}>
          {preset === "custom" && (
            <motion.div
              key="custom-duration-bar"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="cs-subcard flex flex-wrap items-center justify-center gap-4 rounded-2xl px-4 py-3 sm:justify-between"
            >
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Duração personalizada do ciclo
              </span>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="studio-custom-focus"
                    className="text-xs text-[var(--text-secondary)]"
                  >
                    Foco (min)
                  </label>
                  <input
                    id="studio-custom-focus"
                    type="text"
                    inputMode="numeric"
                    disabled={isRunning}
                    value={customFocusInput}
                    onChange={(e) => handleCustomFocusChange(e.target.value)}
                    onBlur={() => setCustomFocusInput(String(customFocusMin))}
                    className="cs-input w-20 rounded-xl px-3 py-1.5 text-center text-sm font-medium tabular-nums disabled:cursor-not-allowed disabled:opacity-40"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label
                    htmlFor="studio-custom-break"
                    className="text-xs text-[var(--text-secondary)]"
                  >
                    Pausa (min)
                  </label>
                  <input
                    id="studio-custom-break"
                    type="text"
                    inputMode="numeric"
                    disabled={isRunning}
                    value={customBreakInput}
                    onChange={(e) => handleCustomBreakChange(e.target.value)}
                    onBlur={() => setCustomBreakInput(String(customBreakMin))}
                    className="cs-input w-20 rounded-xl px-3 py-1.5 text-center text-sm font-medium tabular-nums disabled:cursor-not-allowed disabled:opacity-40"
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Session Context Selectors */}
        <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label htmlFor="studio-subject-select" className="sr-only">
              Matéria da sessão
            </label>
            <GlassSelect
              id="studio-subject-select"
              aria-label="Matéria da sessão"
              value={effectiveSubjectId}
              onChange={(nextId) => {
                setSelectedSubjectId(nextId);
                if (activeLinkedBlock && activeLinkedBlock.subjectId !== nextId) {
                  setLinkedBlockId(null);
                }
              }}
              options={subjectOptions}
              placeholder="Nenhuma matéria cadastrada"
              disabled={subjectOptions.length === 0}
            />
          </div>

          <div className="md:col-span-4">
            <div
              role="radiogroup"
              aria-label="Tipo de estudo"
              className="cs-subcard grid grid-cols-3 gap-1 rounded-full p-1"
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

        {/* Linked Schedule Block Indicator (when launched from schedule) */}
        {activeLinkedBlock && (
          <div className="cs-subcard flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-xs">
            <div className="flex min-w-0 items-center gap-2 text-[var(--text-secondary)]">
              <CalendarCheck2
                className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <span className="truncate">
                Bloco vinculado do cronograma:{" "}
                <span className="font-medium text-[var(--text-primary)]">
                  {STUDY_BLOCK_TYPE_LABELS[activeLinkedBlock.type]} ·{" "}
                  {formatMinutesAsHours(activeLinkedBlock.durationMin)}
                  {activeLinkedBlock.topic ? ` · ${activeLinkedBlock.topic}` : ""}
                </span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLinkedBlockId(null)}
              aria-label="Desvincular bloco do cronograma"
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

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
              {/* Active progress arc (flat, zero neon glow) */}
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
                <span>{phase === "focus" ? "Foco" : "Pausa"}</span>
              </div>

              <div
                aria-live="off"
                className="tabular-nums font-display text-5xl font-semibold leading-none tracking-tight text-[var(--text-primary)] sm:text-[54px]"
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

          {/* Primary & Secondary Timer Controls */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleToggleStartPause}
              className="inline-flex min-w-[148px] items-center justify-center gap-2 rounded-full bg-[#BEF264] px-6 py-2.5 text-sm font-semibold text-[#050507] shadow-none transition-colors hover:bg-[#D9F99D]"
            >
              {isRunning ? (
                <>
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  <span>{primaryActionLabel}</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>{primaryActionLabel}</span>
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

        {/* Discreet Ambient Sound Bar */}
        <div className="cs-subcard flex flex-col gap-3 rounded-2xl px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Som ambiente
            </span>
            <div
              role="radiogroup"
              aria-label="Som ambiente"
              className="inline-flex flex-wrap items-center gap-1"
            >
              {AMBIENT_MODES.map((soundKey) => {
                const selected = ambientMode === soundKey;
                return (
                  <button
                    key={soundKey}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => handleSelectAmbientMode(soundKey)}
                    className={[
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      selected ? ELEVATED_PILL_SELECTED : ELEVATED_PILL_IDLE,
                    ].join(" ")}
                  >
                    {soundKey === "silence" && (
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {soundKey === "brown" && (
                      <Waves className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {soundKey === "rain" && (
                      <CloudRain className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{AMBIENT_SOUND_LABELS[soundKey]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {ambientMode !== "silence" && (
            <div className="flex items-center gap-2.5 sm:min-w-[168px]">
              <Volume2
                className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="range"
                min={5}
                max={100}
                step={1}
                value={ambientVolume}
                onChange={(e) =>
                  handleAmbientVolumeChange(Number(e.target.value))
                }
                aria-label="Volume do som ambiente"
                className="h-1.5 w-full cursor-pointer accent-slate-900 dark:accent-white"
              />
              <span className="w-8 text-right text-[11px] font-medium tabular-nums text-[var(--text-muted)]">
                {ambientVolume}%
              </span>
            </div>
          )}
        </div>

        {/* Inline Completion & Break Banners */}
        <AnimatePresence>
          {completionFeedback && (
            <motion.div
              key="session-completed-bar"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              role="status"
              className="cs-subcard space-y-3 rounded-2xl px-4 py-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-lime-text)]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      +{completionFeedback.durationMin} min registrados no
                      histórico e Heatmap
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {completionFeedback.subjectName}
                      {completionFeedback.topic !==
                      completionFeedback.subjectName
                        ? ` · ${completionFeedback.topic}`
                        : ""}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setCompletionFeedback(null)}
                  aria-label="Dispensar aviso"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-col gap-2.5 border-t border-black/[0.06] pt-3 dark:border-white/[0.07] sm:flex-row sm:items-center sm:justify-between">
                {completionFeedback.pendingBlockId ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-[var(--text-secondary)]">
                      {completionFeedback.blockCompleted
                        ? "Bloco do cronograma concluído."
                        : "Marcar bloco do cronograma como concluído?"}
                    </span>
                    {completionFeedback.pendingBlockLabel &&
                      !completionFeedback.blockCompleted && (
                        <span className="text-[var(--text-muted)]">
                          ({completionFeedback.pendingBlockLabel})
                        </span>
                      )}
                  </div>
                ) : (
                  <span className="text-xs text-[var(--text-secondary)]">
                    Reforce a retenção deste conteúdo com revisões espaçadas.
                  </span>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {feedbackBlockStillPending && (
                    <button
                      type="button"
                      onClick={handleMarkLinkedBlockCompleted}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-3.5 py-1.5 text-xs font-medium text-slate-950 transition-colors hover:bg-slate-900/[0.12] dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white dark:hover:bg-white/[0.16]"
                    >
                      <CalendarCheck2
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      <span>Marcar bloco concluído</span>
                    </button>
                  )}

                  {completionFeedback.blockCompleted && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] px-3 py-1.5 text-xs font-medium text-[var(--accent-lime-text)] dark:border-white/[0.10]">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Bloco concluído</span>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={handleScheduleSpacedReview}
                    disabled={completionFeedback.reviewScheduled}
                    className={[
                      "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                      completionFeedback.reviewScheduled
                        ? "border-[#E4E6EF] text-[var(--accent-lime-text)] dark:border-white/[0.10]"
                        : "border-[#E4E6EF] text-[var(--text-primary)] hover:bg-black/[0.04] dark:border-white/[0.14] dark:hover:bg-white/[0.08]",
                    ].join(" ")}
                  >
                    {completionFeedback.reviewScheduled ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Revisão agendada</span>
                      </>
                    ) : (
                      <>
                        <CalendarPlus
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        <span>Agendar revisão (1/7/30d)</span>
                      </>
                    )}
                  </button>
                </div>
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
              className="cs-subcard flex flex-col gap-3 rounded-2xl px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="text-sm text-[var(--text-primary)]">
                Pausa concluída. Pronto para retomar o próximo ciclo de foco.
              </span>
              <button
                type="button"
                onClick={() => handleSelectPhase("focus")}
                className="self-start rounded-full border border-black/[0.12] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-black/[0.04] dark:border-white/[0.14] dark:hover:bg-white/[0.08] sm:self-auto"
              >
                Voltar para Foco ({activeFocusMin}m)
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
          <div className="cs-subcard flex flex-col items-center justify-center rounded-2xl border-dashed px-4 py-8 text-center">
            <Clock
              className="mb-2 h-5 w-5 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Nenhuma sessão registrada hoje
            </p>
            <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
              Inicie o cronômetro acima e conclua um ciclo para acumular horas
              focadas no histórico e no Heatmap.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {todaySessions.map((session) => {
              const subject = subjectMap.get(session.subjectId);
              const timeStr = formatSessionTime(session.completedAt);
              return (
                <li
                  key={session.id}
                  className="cs-subcard flex flex-wrap items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5"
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
