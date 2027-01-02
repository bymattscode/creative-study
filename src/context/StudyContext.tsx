"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  addDaysToKey,
  computeStudyStreak,
  getMondayWeekdayIndex,
  getWeekDateKeys,
  toDateKey,
} from "@/lib/date-utils";
import { generateWeeklySchedule } from "@/lib/schedule-generator";
import {
  SPACED_REVIEW_INTERVALS,
  createDemoState,
  createStarterState,
  loadCloudWorkspace,
  saveCloudWorkspace,
  studyRepository,
  type ClassCourse,
  type FocusLaunchTarget,
  type ModuleId,
  type QuestionLog,
  type StudyAppState,
  type StudyBlock,
  type StudyBlockType,
  type Subject,
  type SubjectDifficulty,
  type SubjectExam,
  type UserProfile,
} from "@/lib/storage";
import { useAuth } from "./AuthContext";

function advanceReviewList(
  reviews: StudyAppState["reviews"],
  reviewId: string | undefined,
  todayKey: string
): StudyAppState["reviews"] {
  if (!reviewId) return reviews;
  return reviews.map((rev) => {
    if (rev.id !== reviewId) return rev;
    const intervals =
      rev.intervals.length > 0 ? rev.intervals : [...SPACED_REVIEW_INTERVALS];
    const nextIdx = Math.min(rev.intervalIndex + 1, intervals.length - 1);
    const nextDays = intervals[nextIdx] ?? 30;
    return {
      ...rev,
      intervalIndex: nextIdx,
      completedCount: rev.completedCount + 1,
      dueDate: addDaysToKey(todayKey, nextDays),
      lastReviewedAt: new Date().toISOString(),
    };
  });
}

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export type SettingsTabId = "rotina" | "sistema";
export type SyncStatus = "local" | "syncing" | "synced" | "error";

interface StudyContextValue {
  state: StudyAppState;
  isHydrated: boolean;
  isSandbox: boolean;
  syncStatus: SyncStatus;
  retryCloudSync: () => Promise<void>;
  todayKey: string;
  todayWeekday: number;
  activeModule: ModuleId;
  setActiveModule: (module: ModuleId) => void;
  isSettingsOpen: boolean;
  settingsTab: SettingsTabId;
  setSettingsTab: (tab: SettingsTabId) => void;
  openSettings: (tab?: SettingsTabId) => void;
  setIsSettingsOpen: (open: boolean) => void;
  isAccountModalOpen: boolean;
  setIsAccountModalOpen: (open: boolean) => void;
  isTutorialOpen: boolean;
  setIsTutorialOpen: (open: boolean) => void;
  focusTarget: FocusLaunchTarget | null;
  launchFocusSession: (target: FocusLaunchTarget) => void;
  clearFocusTarget: () => void;

  // Derived metrics
  minutesByDate: Record<string, number>;
  streakStats: { currentStreak: number; bestStreak: number; activeDays: number };
  weeklyNetMinutes: number;
  weeklyGoalMinutes: number;
  totalNetMinutes: number;
  pendingReviewsCount: number;
  questionAccuracy: { correct: number; total: number; rate: number };

  // Profile & Settings
  updateProfile: (patch: Partial<UserProfile>) => void;
  importBackupState: (next: StudyAppState) => Promise<void>;
  resetWorkspace: () => Promise<void>;
  resetSandbox: () => void;

  // Subjects, Topics & Exams
  addSubject: (payload: {
    name: string;
    color: string;
    difficulty: SubjectDifficulty;
  }) => string;
  updateSubject: (
    id: string,
    patch: Partial<Pick<Subject, "name" | "color" | "difficulty">>
  ) => void;
  deleteSubject: (id: string) => void;
  addTopic: (subjectId: string, title: string) => void;
  toggleTopic: (subjectId: string, topicId: string) => void;
  deleteTopic: (subjectId: string, topicId: string) => void;
  addSubjectExam: (subjectId: string, payload: Omit<SubjectExam, "id">) => void;
  updateSubjectExam: (
    subjectId: string,
    examId: string,
    patch: Partial<Omit<SubjectExam, "id">>
  ) => void;
  deleteSubjectExam: (subjectId: string, examId: string) => void;

  // Study Blocks & Automatic Schedule Engine
  addStudyBlock: (
    payload: Omit<StudyBlock, "id" | "completed" | "completedAt">
  ) => void;
  updateStudyBlock: (
    id: string,
    patch: Partial<Omit<StudyBlock, "id">>
  ) => void;
  toggleStudyBlock: (id: string) => void;
  markStudyBlockCompleted: (id: string) => void;
  pinBlockForToday: (id: string) => void;
  toggleBlockOverdue: (id: string) => void;
  moveBlockToDay: (id: string, dayOfWeek: number) => void;
  deleteStudyBlock: (id: string) => void;
  generateStudyGrid: () => {
    generatedCount: number;
    preservedCompletedCount: number;
  };

  // Class Timetable
  addClassCourse: (payload: Omit<ClassCourse, "id">) => void;
  updateClassCourse: (
    id: string,
    patch: Partial<Omit<ClassCourse, "id">>
  ) => void;
  deleteClassCourse: (id: string) => void;

  // Spaced Reviews (1/7/30d)
  addReview: (payload: {
    subjectId: string;
    topic: string;
    dueDate?: string;
  }) => void;
  completeReview: (id: string) => void;
  deleteReview: (id: string) => void;

  // Study Sessions & Questions
  logStudySession: (payload: {
    subjectId: string;
    type: StudyBlockType;
    durationMin: number;
    topic?: string;
    blockId?: string;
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
  const { user, isSupabaseEnabled, authDisplayName } = useAuth();

  const [state, setState] = useState<StudyAppState>(() =>
    createDemoState(new Date())
  );
  const stateRef = useRef<StudyAppState>(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const [isHydrated, setIsHydrated] = useState(isSandbox);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");
  const [activeModule, setActiveModule] = useState<ModuleId>(initialModule);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>("rotina");
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [focusTarget, setFocusTarget] = useState<FocusLaunchTarget | null>(null);

  const cloudSyncTimerRef = useRef<number | null>(null);
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);
  const todayWeekday = useMemo(() => getMondayWeekdayIndex(today), [today]);

  useEffect(() => {
    if (isSandbox) return;
    let active = true;

    const hydrate = async () => {
      const userId = user?.id;
      const localState = await studyRepository.loadState(userId);
      if (!active) return;

      if (isSupabaseEnabled && user) {
        setSyncStatus("syncing");
        const cloudState = await loadCloudWorkspace(user.id);
        if (!active) return;

        if (cloudState) {
          const cloudMs = Date.parse(cloudState.updatedAt);
          const localMs = localState ? Date.parse(localState.updatedAt) : -1;
          const useCloud = !localState || cloudMs >= localMs;
          const winner = useCloud ? cloudState : localState;
          stateRef.current = winner;
          setState(winner);
          await studyRepository.saveState(winner, user.id);
          setSyncStatus("synced");
          setIsHydrated(true);
          return;
        }

        const baseStarter = createStarterState(new Date());
        const seededStarter: StudyAppState = authDisplayName
          ? {
              ...baseStarter,
              profile: { ...baseStarter.profile, name: authDisplayName },
            }
          : baseStarter;
        const initial = localState ?? seededStarter;
        stateRef.current = initial;
        setState(initial);
        await studyRepository.saveState(initial, user.id);
        const res = await saveCloudWorkspace(user.id, initial);
        if (active) setSyncStatus(res.ok ? "synced" : "error");
        setIsHydrated(true);
        return;
      }

      if (localState) {
        stateRef.current = localState;
        setState(localState);
      } else {
        const starter = createStarterState(new Date());
        stateRef.current = starter;
        setState(starter);
        await studyRepository.saveState(starter);
      }
      setSyncStatus("local");
      setIsHydrated(true);
    };

    void hydrate();

    return () => {
      active = false;
    };
  }, [isSandbox, isSupabaseEnabled, user, authDisplayName]);

  useEffect(() => {
    return () => {
      if (cloudSyncTimerRef.current !== null) {
        window.clearTimeout(cloudSyncTimerRef.current);
      }
    };
  }, []);

  const scheduleCloudSync = useCallback(
    (next: StudyAppState) => {
      if (isSandbox || !isSupabaseEnabled || !user) return;
      setSyncStatus("syncing");
      if (cloudSyncTimerRef.current !== null) {
        window.clearTimeout(cloudSyncTimerRef.current);
      }
      cloudSyncTimerRef.current = window.setTimeout(() => {
        void saveCloudWorkspace(user.id, next).then((res) => {
          setSyncStatus(res.ok ? "synced" : "error");
        });
      }, 650);
    },
    [isSandbox, isSupabaseEnabled, user]
  );

  const retryCloudSync = useCallback(async () => {
    if (isSandbox || !isSupabaseEnabled || !user) return;
    setSyncStatus("syncing");
    const res = await saveCloudWorkspace(user.id, stateRef.current);
    setSyncStatus(res.ok ? "synced" : "error");
  }, [isSandbox, isSupabaseEnabled, user]);

  const mutate = useCallback(
    (updater: (prev: StudyAppState) => StudyAppState): StudyAppState => {
      const next: StudyAppState = {
        ...updater(stateRef.current),
        updatedAt: new Date().toISOString(),
      };
      stateRef.current = next;
      setState(next);
      if (!isSandbox) {
        void studyRepository.saveState(next, user?.id);
        scheduleCloudSync(next);
      }
      return next;
    },
    [isSandbox, scheduleCloudSync, user?.id]
  );

  const openSettings = useCallback((tab: SettingsTabId = "rotina") => {
    setSettingsTab(tab);
    setIsSettingsOpen(true);
  }, []);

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
      stateRef.current = stamped;
      setState(stamped);
      if (!isSandbox) {
        await studyRepository.saveState(stamped, user?.id);
        scheduleCloudSync(stamped);
      }
    },
    [isSandbox, scheduleCloudSync, user?.id]
  );

  const resetWorkspace = useCallback(async () => {
    if (isSandbox) {
      const demo = createDemoState(new Date());
      stateRef.current = demo;
      setState(demo);
      return;
    }
    const fresh = await studyRepository.resetState(user?.id);
    stateRef.current = fresh;
    setState(fresh);
    scheduleCloudSync(fresh);
  }, [isSandbox, scheduleCloudSync, user?.id]);

  const resetSandbox = useCallback(() => {
    const demo = createDemoState(new Date());
    stateRef.current = demo;
    setState(demo);
    setActiveModule("overview");
  }, []);

  // Subjects, Topics & Exams
  const addSubject = useCallback(
    (payload: { name: string; color: string; difficulty: SubjectDifficulty }) => {
      const id = createId("sub");
      mutate((prev) => ({
        ...prev,
        subjects: [
          ...prev.subjects,
          {
            id,
            name: payload.name.trim(),
            color: payload.color,
            difficulty: payload.difficulty,
            topics: [],
            exams: [],
          },
        ],
      }));
      return id;
    },
    [mutate]
  );

  const updateSubject = useCallback(
    (
      id: string,
      patch: Partial<Pick<Subject, "name" | "color" | "difficulty">>
    ) => {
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
      mutate((prev) => {
        const subject = prev.subjects.find((s) => s.id === subjectId);
        const topic = subject?.topics.find((t) => t.id === topicId);
        if (!subject || !topic) return prev;

        const nextCompleted = !topic.completed;
        const updatedSubjects = prev.subjects.map((s) =>
          s.id === subjectId
            ? {
                ...s,
                topics: s.topics.map((t) =>
                  t.id === topicId
                    ? {
                        ...t,
                        completed: nextCompleted,
                        completedAt: nextCompleted ? todayKey : undefined,
                      }
                    : t
                ),
              }
            : s
        );

        let nextReviews = prev.reviews;
        if (nextCompleted) {
          const exists = prev.reviews.some(
            (r) =>
              r.subjectId === subjectId &&
              r.topic.toLowerCase() === topic.title.toLowerCase()
          );
          if (!exists) {
            nextReviews = [
              {
                id: createId("rev"),
                subjectId,
                topic: topic.title,
                dueDate: addDaysToKey(todayKey, SPACED_REVIEW_INTERVALS[0]),
                intervalIndex: 0,
                intervals: [...SPACED_REVIEW_INTERVALS],
                completedCount: 0,
              },
              ...prev.reviews,
            ];
          }
        }

        return {
          ...prev,
          subjects: updatedSubjects,
          reviews: nextReviews,
        };
      });
    },
    [mutate, todayKey]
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

  const addSubjectExam = useCallback(
    (subjectId: string, payload: Omit<SubjectExam, "id">) => {
      mutate((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) =>
          s.id === subjectId
            ? {
                ...s,
                exams: [...s.exams, { ...payload, id: createId("ex") }],
              }
            : s
        ),
      }));
    },
    [mutate]
  );

  const updateSubjectExam = useCallback(
    (
      subjectId: string,
      examId: string,
      patch: Partial<Omit<SubjectExam, "id">>
    ) => {
      mutate((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) =>
          s.id === subjectId
            ? {
                ...s,
                exams: s.exams.map((ex) =>
                  ex.id === examId ? { ...ex, ...patch } : ex
                ),
              }
            : s
        ),
      }));
    },
    [mutate]
  );

  const deleteSubjectExam = useCallback(
    (subjectId: string, examId: string) => {
      mutate((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) =>
          s.id === subjectId
            ? { ...s, exams: s.exams.filter((ex) => ex.id !== examId) }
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
                overdue: nextCompleted ? false : b.overdue,
                completedAt: nextCompleted ? new Date().toISOString() : undefined,
              }
            : b
        );
        const sessionTag = `block-${id}-${todayKey}`;
        let updatedSessions = prev.studySessions;
        if (nextCompleted) {
          const alreadyLogged = prev.studySessions.some(
            (s) => s.id === sessionTag || (s.blockId === id && s.date === todayKey)
          );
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
                blockId: id,
                completedAt: new Date().toISOString(),
              },
            ];
          }
        } else {
          updatedSessions = prev.studySessions.filter((s) => s.id !== sessionTag);
        }

        const updatedReviews = nextCompleted
          ? advanceReviewList(prev.reviews, target.reviewId, todayKey)
          : prev.reviews;

        return {
          ...prev,
          studyBlocks: updatedBlocks,
          studySessions: updatedSessions,
          reviews: updatedReviews,
        };
      });
    },
    [mutate, todayKey]
  );

  const markStudyBlockCompleted = useCallback(
    (id: string) => {
      mutate((prev) => {
        const target = prev.studyBlocks.find((b) => b.id === id);
        if (!target || target.completed) return prev;
        return {
          ...prev,
          studyBlocks: prev.studyBlocks.map((b) =>
            b.id === id
              ? {
                  ...b,
                  completed: true,
                  overdue: false,
                  completedAt: new Date().toISOString(),
                }
              : b
          ),
          reviews: advanceReviewList(prev.reviews, target.reviewId, todayKey),
        };
      });
    },
    [mutate, todayKey]
  );

  const pinBlockForToday = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        studyBlocks: prev.studyBlocks.map((b) =>
          b.id === id
            ? {
                ...b,
                dayOfWeek: todayWeekday,
                pinnedForToday: !b.pinnedForToday,
                overdue: false,
              }
            : b
        ),
      }));
    },
    [mutate, todayWeekday]
  );

  const toggleBlockOverdue = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        studyBlocks: prev.studyBlocks.map((b) =>
          b.id === id
            ? {
                ...b,
                overdue: !b.overdue,
                completed: b.overdue ? b.completed : false,
              }
            : b
        ),
      }));
    },
    [mutate]
  );

  const moveBlockToDay = useCallback(
    (id: string, dayOfWeek: number) => {
      mutate((prev) => ({
        ...prev,
        studyBlocks: prev.studyBlocks.map((b) =>
          b.id === id
            ? {
                ...b,
                dayOfWeek: Math.max(0, Math.min(6, dayOfWeek)),
                pinnedForToday:
                  dayOfWeek === todayWeekday ? b.pinnedForToday : false,
              }
            : b
        ),
      }));
    },
    [mutate, todayWeekday]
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

  const generateStudyGrid = useCallback(() => {
    let summary = { generatedCount: 0, preservedCompletedCount: 0 };
    mutate((prev) => {
      const result = generateWeeklySchedule({
        profile: prev.profile,
        subjects: prev.subjects,
        existingBlocks: prev.studyBlocks,
        reviews: prev.reviews,
        referenceDate: today,
      });
      summary = {
        generatedCount: result.generatedCount,
        preservedCompletedCount: result.preservedCompletedCount,
      };
      return {
        ...prev,
        studyBlocks: result.blocks,
      };
    });
    return summary;
  }, [mutate, today]);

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

  // Spaced Reviews (1/7/30d)
  const addReview = useCallback(
    (payload: { subjectId: string; topic: string; dueDate?: string }) => {
      mutate((prev) => ({
        ...prev,
        reviews: [
          {
            id: createId("rev"),
            subjectId: payload.subjectId,
            topic: payload.topic.trim(),
            dueDate:
              payload.dueDate ?? addDaysToKey(todayKey, SPACED_REVIEW_INTERVALS[0]),
            intervalIndex: 0,
            intervals: [...SPACED_REVIEW_INTERVALS],
            completedCount: 0,
          },
          ...prev.reviews,
        ],
      }));
    },
    [mutate, todayKey]
  );

  const completeReview = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        reviews: advanceReviewList(prev.reviews, id, todayKey),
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

  // Study Sessions & Questions
  const logStudySession = useCallback(
    (payload: {
      subjectId: string;
      type: StudyBlockType;
      durationMin: number;
      topic?: string;
      blockId?: string;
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
            blockId: payload.blockId,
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
    const map: Record<string, number> = Object.create(null);
    for (const s of state.studySessions) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date)) continue;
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

  const weeklyGoalMinutes = useMemo(() => {
    let totalHours = 0;
    for (let i = 0; i < 7; i++) {
      if (state.profile.activeDays[i]) {
        totalHours += state.profile.dailyGoalHours[i] ?? 0;
      }
    }
    return Math.round(totalHours * 60);
  }, [state.profile.activeDays, state.profile.dailyGoalHours]);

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
    syncStatus,
    retryCloudSync,
    todayKey,
    todayWeekday,
    activeModule,
    setActiveModule,
    isSettingsOpen,
    settingsTab,
    setSettingsTab,
    openSettings,
    setIsSettingsOpen,
    isAccountModalOpen,
    setIsAccountModalOpen,
    isTutorialOpen,
    setIsTutorialOpen,
    focusTarget,
    launchFocusSession,
    clearFocusTarget,
    minutesByDate,
    streakStats,
    weeklyNetMinutes,
    weeklyGoalMinutes,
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
    addSubjectExam,
    updateSubjectExam,
    deleteSubjectExam,
    addStudyBlock,
    updateStudyBlock,
    toggleStudyBlock,
    markStudyBlockCompleted,
    pinBlockForToday,
    toggleBlockOverdue,
    moveBlockToDay,
    deleteStudyBlock,
    generateStudyGrid,
    addClassCourse,
    updateClassCourse,
    deleteClassCourse,
    addReview,
    completeReview,
    deleteReview,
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
