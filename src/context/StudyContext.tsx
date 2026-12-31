"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  addDaysToKey,
  computeStudyStreak,
  getMondayWeekdayIndex,
  getWeekDateKeys,
  toDateKey,
} from "@/lib/date-utils";
import {
  CLASSIC_REVIEW_INTERVALS,
  createDemoState,
  createStarterState,
  studyRepository,
  type CalendarEvent,
  type ClassCourse,
  type Flashcard,
  type FlashcardRating,
  type FocusLaunchTarget,
  type ModuleId,
  type QuestionLog,
  type ReviewItem,
  type StudyAppState,
  type StudyBlock,
  type StudyBlockType,
  type Subject,
  type UserProfile,
} from "@/lib/storage";

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

interface StudyContextValue {
  state: StudyAppState;
  isHydrated: boolean;
  isSandbox: boolean;
  todayKey: string;
  todayWeekday: number;
  activeModule: ModuleId;
  setActiveModule: (module: ModuleId) => void;
  isSettingsOpen: boolean;
  setIsSettingsOpen: (open: boolean) => void;
  isTutorialOpen: boolean;
  setIsTutorialOpen: (open: boolean) => void;
  focusTarget: FocusLaunchTarget | null;
  launchFocusSession: (target: FocusLaunchTarget) => void;
  clearFocusTarget: () => void;

  // Derived metrics
  minutesByDate: Record<string, number>;
  streakStats: { currentStreak: number; bestStreak: number; activeDays: number };
  weeklyNetMinutes: number;
  totalNetMinutes: number;
  pendingReviewsCount: number;
  questionAccuracy: { correct: number; total: number; rate: number };

  // Profile & Settings
  updateProfile: (patch: Partial<UserProfile>) => void;
  importBackupState: (next: StudyAppState) => Promise<void>;
  resetWorkspace: () => Promise<void>;
  resetSandbox: () => void;

  // Subjects & Topics
  addSubject: (payload: { name: string; color: string }) => string;
  updateSubject: (id: string, patch: Partial<Pick<Subject, "name" | "color">>) => void;
  deleteSubject: (id: string) => void;
  addTopic: (subjectId: string, title: string) => void;
  toggleTopic: (subjectId: string, topicId: string) => void;
  deleteTopic: (subjectId: string, topicId: string) => void;

  // Study Blocks (Weekly Plan)
  addStudyBlock: (payload: Omit<StudyBlock, "id" | "completed" | "completedAt">) => void;
  updateStudyBlock: (id: string, patch: Partial<Omit<StudyBlock, "id">>) => void;
  toggleStudyBlock: (id: string) => void;
  deleteStudyBlock: (id: string) => void;

  // Class Timetable
  addClassCourse: (payload: Omit<ClassCourse, "id">) => void;
  updateClassCourse: (id: string, patch: Partial<Omit<ClassCourse, "id">>) => void;
  deleteClassCourse: (id: string) => void;

  // Calendar Events
  addCalendarEvent: (payload: Omit<CalendarEvent, "id">) => void;
  updateCalendarEvent: (id: string, patch: Partial<Omit<CalendarEvent, "id">>) => void;
  deleteCalendarEvent: (id: string) => void;

  // Reviews
  addReview: (payload: { subjectId: string; topic: string; dueDate?: string }) => void;
  completeReview: (id: string) => void;
  deleteReview: (id: string) => void;

  // Flashcards
  addFlashcard: (payload: {
    subjectId: string;
    deck: string;
    front: string;
    back: string;
  }) => void;
  updateFlashcard: (
    id: string,
    patch: Partial<Pick<Flashcard, "subjectId" | "deck" | "front" | "back">>
  ) => void;
  deleteFlashcard: (id: string) => void;
  rateFlashcard: (id: string, rating: FlashcardRating) => void;

  // Study Sessions & Questions
  logStudySession: (payload: {
    subjectId: string;
    type: StudyBlockType;
    durationMin: number;
    topic?: string;
    date?: string;
  }) => void;
  addQuestionLog: (payload: Omit<QuestionLog, "id">) => void;
  deleteQuestionLog: (id: string) => void;
}

const StudyContext = createContext<StudyContextValue | null>(null);

interface StudyProviderProps {
  children: React.ReactNode;
  isSandbox?: boolean;
  initialModule?: ModuleId;
}

export function StudyProvider({
  children,
  isSandbox = false,
  initialModule = "overview",
}: StudyProviderProps) {
  const [state, setState] = useState<StudyAppState>(() => createDemoState(new Date()));
  const [isHydrated, setIsHydrated] = useState(isSandbox);
  const [activeModule, setActiveModule] = useState<ModuleId>(initialModule);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [focusTarget, setFocusTarget] = useState<FocusLaunchTarget | null>(null);

  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);
  const todayWeekday = useMemo(() => getMondayWeekdayIndex(today), [today]);

  // Hydrate persistent state from repository when not in sandbox
  useEffect(() => {
    if (isSandbox) return;
    let active = true;
    void studyRepository.loadState().then((loaded) => {
      if (!active) return;
      if (loaded) {
        setState(loaded);
      } else {
        const starter = createStarterState(new Date());
        setState(starter);
        void studyRepository.saveState(starter);
      }
      setIsHydrated(true);
    });
    return () => {
      active = false;
    };
  }, [isSandbox]);

  const mutate = useCallback(
    (updater: (prev: StudyAppState) => StudyAppState) => {
      setState((prev) => {
        const next: StudyAppState = {
          ...updater(prev),
          updatedAt: new Date().toISOString(),
        };
        if (!isSandbox) {
          void studyRepository.saveState(next);
        }
        return next;
      });
    },
    [isSandbox]
  );

  const launchFocusSession = useCallback((target: FocusLaunchTarget) => {
    setFocusTarget(target);
    setActiveModule("studio");
  }, []);

  const clearFocusTarget = useCallback(() => {
    setFocusTarget(null);
  }, []);

  // Profile & Settings
  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      mutate((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          ...patch,
          pomodoro: patch.pomodoro
            ? { ...prev.profile.pomodoro, ...patch.pomodoro }
            : prev.profile.pomodoro,
        },
      }));
    },
    [mutate]
  );

  const importBackupState = useCallback(
    async (next: StudyAppState) => {
      const stamped: StudyAppState = {
        ...next,
        updatedAt: new Date().toISOString(),
      };
      setState(stamped);
      if (!isSandbox) {
        await studyRepository.saveState(stamped);
      }
    },
    [isSandbox]
  );

  const resetWorkspace = useCallback(async () => {
    if (isSandbox) {
      setState(createDemoState(new Date()));
      return;
    }
    const fresh = await studyRepository.resetState();
    setState(fresh);
  }, [isSandbox]);

  const resetSandbox = useCallback(() => {
    setState(createDemoState(new Date()));
    setActiveModule("overview");
  }, []);

  // Subjects & Topics
  const addSubject = useCallback(
    (payload: { name: string; color: string }) => {
      const id = createId("sub");
      mutate((prev) => ({
        ...prev,
        subjects: [
          ...prev.subjects,
          { id, name: payload.name.trim(), color: payload.color, topics: [] },
        ],
      }));
      return id;
    },
    [mutate]
  );

  const updateSubject = useCallback(
    (id: string, patch: Partial<Pick<Subject, "name" | "color">>) => {
      mutate((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) =>
          s.id === id ? { ...s, ...patch } : s
        ),
      }));
    },
    [mutate]
  );

  const deleteSubject = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== id),
        studyBlocks: prev.studyBlocks.filter((b) => b.subjectId !== id),
        reviews: prev.reviews.filter((r) => r.subjectId !== id),
        flashcards: prev.flashcards.filter((f) => f.subjectId !== id),
      }));
    },
    [mutate]
  );

  const addTopic = useCallback(
    (subjectId: string, title: string) => {
      const clean = title.trim();
      if (!clean) return;
      mutate((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) =>
          s.id === subjectId
            ? {
                ...s,
                topics: [
                  ...s.topics,
                  { id: createId("top"), title: clean, completed: false },
                ],
              }
            : s
        ),
      }));
    },
    [mutate]
  );

  const toggleTopic = useCallback(
    (subjectId: string, topicId: string) => {
      mutate((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) =>
          s.id === subjectId
            ? {
                ...s,
                topics: s.topics.map((t) =>
                  t.id === topicId ? { ...t, completed: !t.completed } : t
                ),
              }
            : s
        ),
      }));
    },
    [mutate]
  );

  const deleteTopic = useCallback(
    (subjectId: string, topicId: string) => {
      mutate((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) =>
          s.id === subjectId
            ? { ...s, topics: s.topics.filter((t) => t.id !== topicId) }
            : s
        ),
      }));
    },
    [mutate]
  );

  // Study Blocks
  const addStudyBlock = useCallback(
    (payload: Omit<StudyBlock, "id" | "completed" | "completedAt">) => {
      mutate((prev) => ({
        ...prev,
        studyBlocks: [
          ...prev.studyBlocks,
          { ...payload, id: createId("blk"), completed: false },
        ],
      }));
    },
    [mutate]
  );

  const updateStudyBlock = useCallback(
    (id: string, patch: Partial<Omit<StudyBlock, "id">>) => {
      mutate((prev) => ({
        ...prev,
        studyBlocks: prev.studyBlocks.map((b) =>
          b.id === id ? { ...b, ...patch } : b
        ),
      }));
    },
    [mutate]
  );

  const toggleStudyBlock = useCallback(
    (id: string) => {
      mutate((prev) => {
        const target = prev.studyBlocks.find((b) => b.id === id);
        if (!target) return prev;
        const nextCompleted = !target.completed;
        const updatedBlocks = prev.studyBlocks.map((b) =>
          b.id === id
            ? {
                ...b,
                completed: nextCompleted,
                completedAt: nextCompleted ? new Date().toISOString() : undefined,
              }
            : b
        );
        // When marking a block done for today, log a corresponding study session if none exists for it
        const sessionTag = `block-${id}-${todayKey}`;
        let updatedSessions = prev.studySessions;
        if (nextCompleted) {
          const alreadyLogged = prev.studySessions.some((s) => s.id === sessionTag);
          if (!alreadyLogged) {
            updatedSessions = [
              ...prev.studySessions,
              {
                id: sessionTag,
                date: todayKey,
                subjectId: target.subjectId,
                type: target.type,
                durationMin: target.durationMin,
                topic: target.topic,
                completedAt: new Date().toISOString(),
              },
            ];
          }
        } else {
          updatedSessions = prev.studySessions.filter((s) => s.id !== sessionTag);
        }

        return {
          ...prev,
          studyBlocks: updatedBlocks,
          studySessions: updatedSessions,
        };
      });
    },
    [mutate, todayKey]
  );

  const deleteStudyBlock = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        studyBlocks: prev.studyBlocks.filter((b) => b.id !== id),
      }));
    },
    [mutate]
  );

  // Class Timetable
  const addClassCourse = useCallback(
    (payload: Omit<ClassCourse, "id">) => {
      mutate((prev) => ({
        ...prev,
        classCourses: [...prev.classCourses, { ...payload, id: createId("cls") }],
      }));
    },
    [mutate]
  );

  const updateClassCourse = useCallback(
    (id: string, patch: Partial<Omit<ClassCourse, "id">>) => {
      mutate((prev) => ({
        ...prev,
        classCourses: prev.classCourses.map((c) =>
          c.id === id ? { ...c, ...patch } : c
        ),
      }));
    },
    [mutate]
  );

  const deleteClassCourse = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        classCourses: prev.classCourses.filter((c) => c.id !== id),
      }));
    },
    [mutate]
  );

  // Calendar Events
  const addCalendarEvent = useCallback(
    (payload: Omit<CalendarEvent, "id">) => {
      mutate((prev) => ({
        ...prev,
        calendarEvents: [...prev.calendarEvents, { ...payload, id: createId("ev") }],
      }));
    },
    [mutate]
  );

  const updateCalendarEvent = useCallback(
    (id: string, patch: Partial<Omit<CalendarEvent, "id">>) => {
      mutate((prev) => ({
        ...prev,
        calendarEvents: prev.calendarEvents.map((e) =>
          e.id === id ? { ...e, ...patch } : e
        ),
      }));
    },
    [mutate]
  );

  const deleteCalendarEvent = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        calendarEvents: prev.calendarEvents.filter((e) => e.id !== id),
      }));
    },
    [mutate]
  );

  // Reviews
  const addReview = useCallback(
    (payload: { subjectId: string; topic: string; dueDate?: string }) => {
      mutate((prev) => {
        const intervals =
          prev.profile.reviewModel === "custom" &&
          prev.profile.customReviewIntervals.length > 0
            ? [...prev.profile.customReviewIntervals]
            : [...CLASSIC_REVIEW_INTERVALS];
        const firstStep = intervals[0] ?? 1;
        const item: ReviewItem = {
          id: createId("rev"),
          subjectId: payload.subjectId,
          topic: payload.topic.trim(),
          dueDate: payload.dueDate ?? addDaysToKey(todayKey, firstStep),
          intervalIndex: 0,
          intervals,
          completedCount: 0,
        };
        return {
          ...prev,
          reviews: [item, ...prev.reviews],
        };
      });
    },
    [mutate, todayKey]
  );

  const completeReview = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        reviews: prev.reviews.map((item) => {
          if (item.id !== id) return item;
          const activeIntervals =
            item.intervals.length > 0
              ? item.intervals
              : [...CLASSIC_REVIEW_INTERVALS];
          const nextIdx = Math.min(item.intervalIndex + 1, activeIntervals.length - 1);
          const nextDays = activeIntervals[nextIdx] ?? 30;
          return {
            ...item,
            intervalIndex: nextIdx,
            completedCount: item.completedCount + 1,
            dueDate: addDaysToKey(todayKey, nextDays),
            lastReviewedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    [mutate, todayKey]
  );

  const deleteReview = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        reviews: prev.reviews.filter((r) => r.id !== id),
      }));
    },
    [mutate]
  );

  // Flashcards
  const addFlashcard = useCallback(
    (payload: { subjectId: string; deck: string; front: string; back: string }) => {
      mutate((prev) => ({
        ...prev,
        flashcards: [
          {
            id: createId("fc"),
            subjectId: payload.subjectId,
            deck: payload.deck.trim() || "Geral",
            front: payload.front.trim(),
            back: payload.back.trim(),
            dueDate: todayKey,
            intervalDays: 1,
            ease: 2.5,
            reps: 0,
          },
          ...prev.flashcards,
        ],
      }));
    },
    [mutate, todayKey]
  );

  const updateFlashcard = useCallback(
    (
      id: string,
      patch: Partial<Pick<Flashcard, "subjectId" | "deck" | "front" | "back">>
    ) => {
      mutate((prev) => ({
        ...prev,
        flashcards: prev.flashcards.map((f) =>
          f.id === id ? { ...f, ...patch } : f
        ),
      }));
    },
    [mutate]
  );

  const deleteFlashcard = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        flashcards: prev.flashcards.filter((f) => f.id !== id),
      }));
    },
    [mutate]
  );

  const rateFlashcard = useCallback(
    (id: string, rating: FlashcardRating) => {
      mutate((prev) => ({
        ...prev,
        flashcards: prev.flashcards.map((card) => {
          if (card.id !== id) return card;
          let ease = card.ease || 2.5;
          let reps = card.reps || 0;
          let nextInterval = 1;

          if (rating === "again") {
            reps = 0;
            nextInterval = 1;
            ease = Math.max(1.3, ease - 0.2);
          } else if (rating === "hard") {
            reps += 1;
            nextInterval = Math.max(1, Math.round((card.intervalDays || 1) * 1.2));
            ease = Math.max(1.3, ease - 0.12);
          } else if (rating === "good") {
            reps += 1;
            nextInterval =
              reps === 1
                ? 1
                : reps === 2
                  ? 4
                  : Math.round((card.intervalDays || 1) * ease);
          } else {
            // easy
            reps += 1;
            ease = Math.min(3.0, ease + 0.15);
            nextInterval =
              reps === 1
                ? 4
                : Math.round((card.intervalDays || 1) * ease * 1.3);
          }

          return {
            ...card,
            reps,
            ease: Number(ease.toFixed(2)),
            intervalDays: nextInterval,
            dueDate: addDaysToKey(todayKey, nextInterval),
          };
        }),
      }));
    },
    [mutate, todayKey]
  );

  // Study Sessions & Questions
  const logStudySession = useCallback(
    (payload: {
      subjectId: string;
      type: StudyBlockType;
      durationMin: number;
      topic?: string;
      date?: string;
    }) => {
      const safeMins = Math.max(1, Math.round(payload.durationMin));
      mutate((prev) => ({
        ...prev,
        studySessions: [
          ...prev.studySessions,
          {
            id: createId("sess"),
            date: payload.date ?? todayKey,
            subjectId: payload.subjectId,
            type: payload.type,
            durationMin: safeMins,
            topic: payload.topic?.trim() || undefined,
            completedAt: new Date().toISOString(),
          },
        ],
      }));
    },
    [mutate, todayKey]
  );

  const addQuestionLog = useCallback(
    (payload: Omit<QuestionLog, "id">) => {
      mutate((prev) => ({
        ...prev,
        questionLogs: [{ ...payload, id: createId("ql") }, ...prev.questionLogs],
      }));
    },
    [mutate]
  );

  const deleteQuestionLog = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        questionLogs: prev.questionLogs.filter((q) => q.id !== id),
      }));
    },
    [mutate]
  );

  // Derived analytics
  const minutesByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of state.studySessions) {
      map[s.date] = (map[s.date] ?? 0) + s.durationMin;
    }
    return map;
  }, [state.studySessions]);

  const streakStats = useMemo(
    () => computeStudyStreak(minutesByDate, today),
    [minutesByDate, today]
  );

  const weeklyNetMinutes = useMemo(() => {
    const weekSet = new Set(getWeekDateKeys(today));
    return state.studySessions.reduce(
      (sum, s) => (weekSet.has(s.date) ? sum + s.durationMin : sum),
      0
    );
  }, [state.studySessions, today]);

  const totalNetMinutes = useMemo(
    () => state.studySessions.reduce((sum, s) => sum + s.durationMin, 0),
    [state.studySessions]
  );

  const pendingReviewsCount = useMemo(
    () => state.reviews.filter((r) => r.dueDate <= todayKey).length,
    [state.reviews, todayKey]
  );

  const questionAccuracy = useMemo(() => {
    const correct = state.questionLogs.reduce((acc, q) => acc + q.correct, 0);
    const total = state.questionLogs.reduce((acc, q) => acc + q.total, 0);
    return {
      correct,
      total,
      rate: total > 0 ? Math.round((correct / total) * 100) : 0,
    };
  }, [state.questionLogs]);

  const value: StudyContextValue = {
    state,
    isHydrated,
    isSandbox,
    todayKey,
    todayWeekday,
    activeModule,
    setActiveModule,
    isSettingsOpen,
    setIsSettingsOpen,
    isTutorialOpen,
    setIsTutorialOpen,
    focusTarget,
    launchFocusSession,
    clearFocusTarget,
    minutesByDate,
    streakStats,
    weeklyNetMinutes,
    totalNetMinutes,
    pendingReviewsCount,
    questionAccuracy,
    updateProfile,
    importBackupState,
    resetWorkspace,
    resetSandbox,
    addSubject,
    updateSubject,
    deleteSubject,
    addTopic,
    toggleTopic,
    deleteTopic,
    addStudyBlock,
    updateStudyBlock,
    toggleStudyBlock,
    deleteStudyBlock,
    addClassCourse,
    updateClassCourse,
    deleteClassCourse,
    addCalendarEvent,
    updateCalendarEvent,
    deleteCalendarEvent,
    addReview,
    completeReview,
    deleteReview,
    addFlashcard,
    updateFlashcard,
    deleteFlashcard,
    rateFlashcard,
    logStudySession,
    addQuestionLog,
    deleteQuestionLog,
  };

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
}

export function useStudy(): StudyContextValue {
  const ctx = useContext(StudyContext);
  if (!ctx) {
    throw new Error("useStudy must be used inside a StudyProvider.");
  }
  return ctx;
}
