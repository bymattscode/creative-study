import { createDemoState, createStarterState } from "./demo-data";
import type { CreativeStudyRepository } from "./repository";
import type {
  CalendarEvent,
  ClassCourse,
  Flashcard,
  QuestionLog,
  ReviewItem,
  StudyAppState,
  StudyBlock,
  StudySession,
  Subject,
} from "./types";

export const STORAGE_KEY = "creative-study:state:v1";

export type BackupParseResult =
  | { ok: true; state: StudyAppState }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function sanitizeAvatarUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function sanitizeSubjects(raw: unknown): Subject[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).reduce<Subject[]>((acc, item) => {
    if (typeof item.id !== "string" || typeof item.name !== "string") return acc;
    const topics = Array.isArray(item.topics)
      ? item.topics
          .filter(isRecord)
          .filter(
            (t) => typeof t.id === "string" && typeof t.title === "string"
          )
          .map((t) => ({
            id: String(t.id),
            title: String(t.title),
            completed: Boolean(t.completed),
          }))
      : [];
    acc.push({
      id: item.id,
      name: item.name,
      color: typeof item.color === "string" ? item.color : "#8B5CF6",
      topics,
    });
    return acc;
  }, []);
}

function sanitizeStudyBlocks(raw: unknown): StudyBlock[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).reduce<StudyBlock[]>((acc, item) => {
    if (typeof item.id !== "string" || typeof item.subjectId !== "string") return acc;
    const type =
      item.type === "questoes" || item.type === "revisao" ? item.type : "teoria";
    acc.push({
      id: item.id,
      dayOfWeek: Math.max(0, Math.min(6, Math.round(Number(item.dayOfWeek) || 0))),
      subjectId: item.subjectId,
      type,
      durationMin: Math.max(5, Math.min(600, Math.round(Number(item.durationMin) || 30))),
      topic: typeof item.topic === "string" ? item.topic : undefined,
      completed: Boolean(item.completed),
      completedAt:
        typeof item.completedAt === "string" ? item.completedAt : undefined,
    });
    return acc;
  }, []);
}

function sanitizeClassCourses(raw: unknown): ClassCourse[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).reduce<ClassCourse[]>((acc, item) => {
    if (typeof item.id !== "string" || typeof item.name !== "string") return acc;
    const slots = Array.isArray(item.slots)
      ? item.slots
          .filter(isRecord)
          .filter(
            (s) =>
              typeof s.startTime === "string" && typeof s.endTime === "string"
          )
          .map((s) => ({
            dayOfWeek: Math.max(0, Math.min(6, Math.round(Number(s.dayOfWeek) || 0))),
            startTime: String(s.startTime),
            endTime: String(s.endTime),
          }))
      : [];
    acc.push({
      id: item.id,
      name: item.name,
      professor: typeof item.professor === "string" ? item.professor : "",
      room: typeof item.room === "string" ? item.room : "",
      color: typeof item.color === "string" ? item.color : "#8B5CF6",
      slots,
    });
    return acc;
  }, []);
}

function sanitizeCalendarEvents(raw: unknown): CalendarEvent[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).reduce<CalendarEvent[]>((acc, item) => {
    if (
      typeof item.id !== "string" ||
      typeof item.title !== "string" ||
      typeof item.date !== "string"
    ) {
      return acc;
    }
    const kind =
      item.kind === "entrega" || item.kind === "simulado" ? item.kind : "prova";
    acc.push({
      id: item.id,
      title: item.title,
      date: item.date,
      kind,
      subjectId: typeof item.subjectId === "string" ? item.subjectId : undefined,
      notes: typeof item.notes === "string" ? item.notes : undefined,
    });
    return acc;
  }, []);
}

function sanitizeReviews(raw: unknown): ReviewItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).reduce<ReviewItem[]>((acc, item) => {
    if (
      typeof item.id !== "string" ||
      typeof item.subjectId !== "string" ||
      typeof item.topic !== "string" ||
      typeof item.dueDate !== "string"
    ) {
      return acc;
    }
    const intervals = Array.isArray(item.intervals)
      ? item.intervals
          .map((v) => Math.max(1, Math.round(Number(v) || 1)))
          .slice(0, 8)
      : [1, 7, 30, 90];
    acc.push({
      id: item.id,
      subjectId: item.subjectId,
      topic: item.topic,
      dueDate: item.dueDate,
      intervalIndex: Math.max(0, Math.round(Number(item.intervalIndex) || 0)),
      intervals: intervals.length > 0 ? intervals : [1, 7, 30, 90],
      completedCount: Math.max(0, Math.round(Number(item.completedCount) || 0)),
      lastReviewedAt:
        typeof item.lastReviewedAt === "string" ? item.lastReviewedAt : undefined,
    });
    return acc;
  }, []);
}

function sanitizeFlashcards(raw: unknown): Flashcard[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).reduce<Flashcard[]>((acc, item) => {
    if (
      typeof item.id !== "string" ||
      typeof item.subjectId !== "string" ||
      typeof item.front !== "string" ||
      typeof item.back !== "string" ||
      typeof item.dueDate !== "string"
    ) {
      return acc;
    }
    acc.push({
      id: item.id,
      subjectId: item.subjectId,
      deck: typeof item.deck === "string" && item.deck.trim() ? item.deck : "Geral",
      front: item.front,
      back: item.back,
      dueDate: item.dueDate,
      intervalDays: Math.max(1, Math.round(Number(item.intervalDays) || 1)),
      ease: Math.max(1.3, Math.min(3.0, Number(item.ease) || 2.5)),
      reps: Math.max(0, Math.round(Number(item.reps) || 0)),
    });
    return acc;
  }, []);
}

function sanitizeStudySessions(raw: unknown): StudySession[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).reduce<StudySession[]>((acc, item) => {
    if (
      typeof item.id !== "string" ||
      typeof item.date !== "string" ||
      typeof item.subjectId !== "string"
    ) {
      return acc;
    }
    const type =
      item.type === "questoes" || item.type === "revisao" ? item.type : "teoria";
    acc.push({
      id: item.id,
      date: item.date,
      subjectId: item.subjectId,
      type,
      durationMin: Math.max(1, Math.min(1440, Math.round(Number(item.durationMin) || 1))),
      topic: typeof item.topic === "string" ? item.topic : undefined,
      completedAt:
        typeof item.completedAt === "string"
          ? item.completedAt
          : new Date().toISOString(),
    });
    return acc;
  }, []);
}

function sanitizeQuestionLogs(raw: unknown): QuestionLog[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).reduce<QuestionLog[]>((acc, item) => {
    if (
      typeof item.id !== "string" ||
      typeof item.date !== "string" ||
      typeof item.subjectId !== "string"
    ) {
      return acc;
    }
    const total = Math.max(1, Math.round(Number(item.total) || 1));
    const correct = Math.max(0, Math.min(total, Math.round(Number(item.correct) || 0)));
    acc.push({
      id: item.id,
      date: item.date,
      subjectId: item.subjectId,
      correct,
      total,
      topic: typeof item.topic === "string" ? item.topic : undefined,
    });
    return acc;
  }, []);
}

export function parseBackupJson(rawJson: string): BackupParseResult {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isRecord(parsed)) {
      return { ok: false, error: "Arquivo JSON inválido." };
    }
    const candidate = parsed as Partial<StudyAppState>;
    if (
      !isRecord(candidate.profile) ||
      typeof candidate.profile.name !== "string" ||
      !Array.isArray(candidate.subjects) ||
      !Array.isArray(candidate.studyBlocks)
    ) {
      return {
        ok: false,
        error: "Este arquivo não parece ser um backup válido do Creative Study.",
      };
    }

    const base = createStarterState();
    const rawStudentType = candidate.profile.studentType;
    const studentType =
      rawStudentType === "universitario" ||
      rawStudentType === "concurseiro" ||
      rawStudentType === "vestibulando" ||
      rawStudentType === "livre"
        ? rawStudentType
        : base.profile.studentType;

    const normalized: StudyAppState = {
      version: 1,
      updatedAt: new Date().toISOString(),
      profile: {
        name: candidate.profile.name.trim() || "Creativo",
        studentType,
        avatarUrl: sanitizeAvatarUrl(candidate.profile.avatarUrl),
        dailyGoalHours:
          Array.isArray(candidate.profile.dailyGoalHours) &&
          candidate.profile.dailyGoalHours.length === 7
            ? (candidate.profile.dailyGoalHours.map((n) =>
                Number.isFinite(Number(n))
                  ? Math.max(0, Math.min(16, Number(n)))
                  : 3
              ) as StudyAppState["profile"]["dailyGoalHours"])
            : base.profile.dailyGoalHours,
        pomodoro: {
          focusMin: Math.max(
            5,
            Math.min(120, Number(candidate.profile.pomodoro?.focusMin) || 25)
          ),
          shortBreakMin: Math.max(
            1,
            Math.min(30, Number(candidate.profile.pomodoro?.shortBreakMin) || 5)
          ),
          longBreakMin: Math.max(
            5,
            Math.min(60, Number(candidate.profile.pomodoro?.longBreakMin) || 15)
          ),
        },
        reviewModel:
          candidate.profile.reviewModel === "custom" ? "custom" : "classic",
        customReviewIntervals:
          Array.isArray(candidate.profile.customReviewIntervals) &&
          candidate.profile.customReviewIntervals.length > 0
            ? candidate.profile.customReviewIntervals
                .map((v) => Math.max(1, Math.round(Number(v) || 1)))
                .slice(0, 8)
            : [1, 3, 7, 15, 30],
      },
      subjects: sanitizeSubjects(candidate.subjects),
      studyBlocks: sanitizeStudyBlocks(candidate.studyBlocks),
      classCourses: sanitizeClassCourses(candidate.classCourses),
      calendarEvents: sanitizeCalendarEvents(candidate.calendarEvents),
      reviews: sanitizeReviews(candidate.reviews),
      flashcards: sanitizeFlashcards(candidate.flashcards),
      studySessions: sanitizeStudySessions(candidate.studySessions),
      questionLogs: sanitizeQuestionLogs(candidate.questionLogs),
    };

    return { ok: true, state: normalized };
  } catch {
    return {
      ok: false,
      error: "Não foi possível interpretar o arquivo JSON.",
    };
  }
}

export class LocalStorageStudyRepository implements CreativeStudyRepository {
  async loadState(): Promise<StudyAppState | null> {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const res = parseBackupJson(raw);
      return res.ok ? res.state : null;
    } catch {
      return null;
    }
  }

  async saveState(state: StudyAppState): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }

  async resetState(): Promise<StudyAppState> {
    const fresh = createStarterState(new Date());
    await this.saveState(fresh);
    return fresh;
  }

  async loadDemoState(referenceDate?: Date): Promise<StudyAppState> {
    return createDemoState(referenceDate ?? new Date());
  }

  exportJson(state: StudyAppState): string {
    return JSON.stringify(state, null, 2);
  }

  async importJson(rawJson: string): Promise<StudyAppState> {
    const parsed = parseBackupJson(rawJson);
    if (!parsed.ok) {
      throw new Error(parsed.error);
    }
    await this.saveState(parsed.state);
    return parsed.state;
  }
}
