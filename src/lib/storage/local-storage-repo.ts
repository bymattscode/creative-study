import { createDemoState, createStarterState } from "./demo-data";
import type { CreativeStudyRepository } from "./repository";
import type {
  ClassCourse,
  ErrorNotebookEntry,
  ExamKind,
  QuestionLog,
  ReviewItem,
  StudentType,
  StudyAppState,
  StudyBlock,
  StudySession,
  Subject,
  SubjectDifficulty,
  SubjectExam,
} from "./types";

export const STORAGE_KEY = "creative-study:state:v2";
const LEGACY_STORAGE_KEY = "creative-study:state:v1";
const MAX_RAW_JSON_BYTES = 2_000_000;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const MAX_ITEMS = {
  subjects: 100,
  topics: 200,
  exams: 50,
  errorNotes: 200,
  studyBlocks: 500,
  classCourses: 50,
  slots: 20,
  reviews: 500,
  studySessions: 5000,
  questionLogs: 2000,
  legacyEvents: 500,
} as const;

export type BackupParseResult =
  | { ok: true; state: StudyAppState }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function clampString(raw: unknown, maxLen: number): string {
  return typeof raw === "string" ? raw.slice(0, maxLen) : "";
}

function clampFiniteInt(
  raw: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function clampFiniteNumber(
  raw: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function isValidDateKey(raw: unknown): raw is string {
  if (typeof raw !== "string" || !DATE_KEY_RE.test(raw)) return false;
  const [y, m, d] = raw.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return (
    dt.getFullYear() === y &&
    dt.getMonth() === m - 1 &&
    dt.getDate() === d
  );
}

function sanitizeColor(raw: unknown, fallback = "#8B5CF6"): string {
  return typeof raw === "string" && HEX_COLOR_RE.test(raw) ? raw : fallback;
}

export function sanitizeHttpsUrl(
  raw: unknown,
  maxLength = 2048
): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > maxLength) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function sanitizeIsoTimestamp(raw: unknown): string {
  if (typeof raw === "string") {
    const ms = Date.parse(raw);
    if (Number.isFinite(ms)) return new Date(ms).toISOString();
  }
  return new Date(0).toISOString();
}

function sanitizeDifficulty(raw: unknown): SubjectDifficulty {
  if (
    raw === "muito_facil" ||
    raw === "facil" ||
    raw === "medio" ||
    raw === "dificil" ||
    raw === "muito_dificil"
  ) {
    return raw;
  }
  return "medio";
}

function sanitizeStudentType(raw: unknown): StudentType {
  if (
    raw === "universitario" ||
    raw === "concurseiro" ||
    raw === "vestibulando" ||
    raw === "outro"
  ) {
    return raw;
  }
  if (raw === "livre") return "outro";
  return "universitario";
}

function sanitizeExamKind(raw: unknown): ExamKind {
  if (raw === "trabalho" || raw === "simulado") return raw;
  if (raw === "entrega") return "trabalho";
  return "prova";
}

function sanitizeSubjects(raw: unknown, legacyEvents?: unknown): Subject[] {
  if (!Array.isArray(raw)) return [];

  const legacyBySubject = new Map<string, Record<string, unknown>[]>();
  if (Array.isArray(legacyEvents)) {
    for (const ev of legacyEvents.slice(0, MAX_ITEMS.legacyEvents)) {
      if (!isRecord(ev) || typeof ev.subjectId !== "string") continue;
      const bucket = legacyBySubject.get(ev.subjectId) ?? [];
      bucket.push(ev);
      legacyBySubject.set(ev.subjectId, bucket);
    }
  }

  const todayFallback = new Date().toISOString().slice(0, 10);

  return raw
    .slice(0, MAX_ITEMS.subjects)
    .filter(isRecord)
    .reduce<Subject[]>((acc, item) => {
      const id = clampString(item.id, 80).trim();
      const name = clampString(item.name, 120).trim();
      if (!id || !name) return acc;

      const topics = Array.isArray(item.topics)
        ? item.topics
            .slice(0, MAX_ITEMS.topics)
            .filter(isRecord)
            .reduce<Subject["topics"]>((tAcc, t) => {
              const tId = clampString(t.id, 80).trim();
              const tTitle = clampString(t.title, 200).trim();
              if (!tId || !tTitle) return tAcc;
              tAcc.push({
                id: tId,
                title: tTitle,
                completed: Boolean(t.completed),
                completedAt: isValidDateKey(t.completedAt)
                  ? t.completedAt
                  : undefined,
              });
              return tAcc;
            }, [])
        : [];

      const ownExams: SubjectExam[] = Array.isArray(item.exams)
        ? item.exams
            .slice(0, MAX_ITEMS.exams)
            .filter(isRecord)
            .reduce<SubjectExam[]>((eAcc, e) => {
              const eId = clampString(e.id, 80).trim();
              const eTitle = clampString(e.title, 160).trim();
              if (!eId || !eTitle || !isValidDateKey(e.date)) return eAcc;
              eAcc.push({
                id: eId,
                title: eTitle,
                date: e.date,
                weight: clampFiniteNumber(e.weight, 2, 0.5, 10),
                kind: sanitizeExamKind(e.kind),
                notes:
                  typeof e.notes === "string"
                    ? clampString(e.notes, 500)
                    : undefined,
              });
              return eAcc;
            }, [])
        : [];

      if (ownExams.length === 0) {
        const migrated = legacyBySubject.get(id) ?? [];
        for (const ev of migrated.slice(0, MAX_ITEMS.exams)) {
          const eId = clampString(ev.id, 80).trim();
          const eTitle = clampString(ev.title, 160).trim();
          if (!eId || !eTitle || !isValidDateKey(ev.date)) continue;
          ownExams.push({
            id: eId,
            title: eTitle,
            date: ev.date,
            weight: 2,
            kind: sanitizeExamKind(ev.kind),
            notes:
              typeof ev.notes === "string"
                ? clampString(ev.notes, 500)
                : undefined,
          });
        }
      }

      const errorNotes: ErrorNotebookEntry[] = Array.isArray(item.errorNotes)
        ? item.errorNotes
            .slice(0, MAX_ITEMS.errorNotes)
            .filter(isRecord)
            .reduce<ErrorNotebookEntry[]>((nAcc, n) => {
              const nId = clampString(n.id, 80).trim();
              const nTopic = clampString(n.topic, 180).trim();
              const nMistake = clampString(n.mistake, 1000).trim();
              if (!nId || !nTopic || !nMistake) return nAcc;
              nAcc.push({
                id: nId,
                topic: nTopic,
                mistake: nMistake,
                correction: clampString(n.correction, 1000),
                date: isValidDateKey(n.date) ? n.date : todayFallback,
                resolved: Boolean(n.resolved),
              });
              return nAcc;
            }, [])
        : [];

      acc.push({
        id,
        name,
        color: sanitizeColor(item.color),
        difficulty: sanitizeDifficulty(item.difficulty),
        weeklyTargetHours:
          Math.round(clampFiniteNumber(item.weeklyTargetHours, 3, 0.5, 40) * 2) /
          2,
        topics,
        exams: ownExams,
        errorNotes,
      });
      return acc;
    }, []);
}

function sanitizeStudyBlocks(raw: unknown): StudyBlock[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MAX_ITEMS.studyBlocks)
    .filter(isRecord)
    .reduce<StudyBlock[]>((acc, item) => {
      const id = clampString(item.id, 80).trim();
      const subjectId = clampString(item.subjectId, 80).trim();
      if (!id || !subjectId) return acc;
      const type =
        item.type === "questoes" || item.type === "revisao"
          ? item.type
          : "teoria";
      acc.push({
        id,
        dayOfWeek: clampFiniteInt(item.dayOfWeek, 0, 0, 6),
        subjectId,
        type,
        durationMin: clampFiniteInt(item.durationMin, 45, 5, 600),
        topic:
          typeof item.topic === "string"
            ? clampString(item.topic, 200)
            : undefined,
        completed: Boolean(item.completed),
        completedAt:
          typeof item.completedAt === "string"
            ? sanitizeIsoTimestamp(item.completedAt)
            : undefined,
        pinnedForToday: Boolean(item.pinnedForToday),
        overdue: Boolean(item.overdue),
        isSpacedReview: Boolean(item.isSpacedReview),
        reviewId:
          typeof item.reviewId === "string"
            ? clampString(item.reviewId, 80)
            : undefined,
      });
      return acc;
    }, []);
}

function sanitizeClassCourses(raw: unknown): ClassCourse[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MAX_ITEMS.classCourses)
    .filter(isRecord)
    .reduce<ClassCourse[]>((acc, item) => {
      const id = clampString(item.id, 80).trim();
      const name = clampString(item.name, 140).trim();
      if (!id || !name) return acc;
      const slots = Array.isArray(item.slots)
        ? item.slots
            .slice(0, MAX_ITEMS.slots)
            .filter(isRecord)
            .filter(
              (s) =>
                typeof s.startTime === "string" &&
                typeof s.endTime === "string" &&
                TIME_RE.test(s.startTime) &&
                TIME_RE.test(s.endTime)
            )
            .map((s) => ({
              dayOfWeek: clampFiniteInt(s.dayOfWeek, 0, 0, 6),
              startTime: String(s.startTime),
              endTime: String(s.endTime),
            }))
        : [];
      acc.push({
        id,
        name,
        professor: clampString(item.professor, 120),
        room: clampString(item.room, 120),
        color: sanitizeColor(item.color),
        slots,
      });
      return acc;
    }, []);
}

function sanitizeReviews(raw: unknown): ReviewItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MAX_ITEMS.reviews)
    .filter(isRecord)
    .reduce<ReviewItem[]>((acc, item) => {
      const id = clampString(item.id, 80).trim();
      const subjectId = clampString(item.subjectId, 80).trim();
      const topic = clampString(item.topic, 200).trim();
      if (!id || !subjectId || !topic || !isValidDateKey(item.dueDate)) {
        return acc;
      }
      const intervals = Array.isArray(item.intervals)
        ? item.intervals
            .slice(0, 6)
            .map((v) => clampFiniteInt(v, 1, 1, 365))
        : [1, 7, 30];
      const safeIntervals = intervals.length > 0 ? intervals : [1, 7, 30];
      acc.push({
        id,
        subjectId,
        topic,
        dueDate: item.dueDate,
        intervalIndex: clampFiniteInt(
          item.intervalIndex,
          0,
          0,
          safeIntervals.length - 1
        ),
        intervals: safeIntervals,
        completedCount: clampFiniteInt(item.completedCount, 0, 0, 10000),
        lastReviewedAt:
          typeof item.lastReviewedAt === "string"
            ? sanitizeIsoTimestamp(item.lastReviewedAt)
            : undefined,
      });
      return acc;
    }, []);
}

function sanitizeStudySessions(raw: unknown): StudySession[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MAX_ITEMS.studySessions)
    .filter(isRecord)
    .reduce<StudySession[]>((acc, item) => {
      const id = clampString(item.id, 80).trim();
      const subjectId = clampString(item.subjectId, 80).trim();
      if (!id || !subjectId || !isValidDateKey(item.date)) return acc;
      const type =
        item.type === "questoes" || item.type === "revisao"
          ? item.type
          : "teoria";
      acc.push({
        id,
        date: item.date,
        subjectId,
        type,
        durationMin: clampFiniteInt(item.durationMin, 1, 1, 1440),
        topic:
          typeof item.topic === "string"
            ? clampString(item.topic, 200)
            : undefined,
        blockId:
          typeof item.blockId === "string"
            ? clampString(item.blockId, 80)
            : undefined,
        completedAt:
          typeof item.completedAt === "string"
            ? sanitizeIsoTimestamp(item.completedAt)
            : new Date().toISOString(),
      });
      return acc;
    }, []);
}

function sanitizeQuestionLogs(raw: unknown): QuestionLog[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MAX_ITEMS.questionLogs)
    .filter(isRecord)
    .reduce<QuestionLog[]>((acc, item) => {
      const id = clampString(item.id, 80).trim();
      const subjectId = clampString(item.subjectId, 80).trim();
      if (!id || !subjectId || !isValidDateKey(item.date)) return acc;
      const total = clampFiniteInt(item.total, 1, 1, 10000);
      const correct = clampFiniteInt(item.correct, 0, 0, total);
      acc.push({
        id,
        date: item.date,
        subjectId,
        correct,
        total,
        topic:
          typeof item.topic === "string"
            ? clampString(item.topic, 200)
            : undefined,
      });
      return acc;
    }, []);
}

export function parseBackupJson(rawJson: string): BackupParseResult {
  if (typeof rawJson !== "string") {
    return { ok: false, error: "Arquivo JSON inválido." };
  }
  const byteLength = new TextEncoder().encode(rawJson).length;
  if (byteLength > MAX_RAW_JSON_BYTES) {
    return {
      ok: false,
      error: "O arquivo excede o tamanho máximo suportado (2 MB).",
    };
  }

  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isRecord(parsed)) {
      return { ok: false, error: "Arquivo JSON inválido." };
    }
    const candidate = parsed as Record<string, unknown>;
    const rawProfile = candidate.profile;
    if (
      !isRecord(rawProfile) ||
      typeof rawProfile.name !== "string" ||
      !Array.isArray(candidate.subjects) ||
      !Array.isArray(candidate.studyBlocks)
    ) {
      return {
        ok: false,
        error:
          "Este arquivo não parece ser um backup válido do Creative Study.",
      };
    }

    const base = createStarterState();
    const rawDaily =
      Array.isArray(rawProfile.dailyGoalHours) &&
      rawProfile.dailyGoalHours.length === 7
        ? (rawProfile.dailyGoalHours.map((n) => {
            const val = clampFiniteNumber(n, 3, 0, 16);
            return Math.round(val * 2) / 2;
          }) as StudyAppState["profile"]["dailyGoalHours"])
        : base.profile.dailyGoalHours;

    const rawActiveDays =
      Array.isArray(rawProfile.activeDays) && rawProfile.activeDays.length === 7
        ? (rawProfile.activeDays.map(
            Boolean
          ) as StudyAppState["profile"]["activeDays"])
        : (rawDaily.map((h) => h > 0) as StudyAppState["profile"]["activeDays"]);

    const rawPomo = isRecord(rawProfile.pomodoro) ? rawProfile.pomodoro : {};

    const normalized: StudyAppState = {
      version: 2,
      updatedAt: sanitizeIsoTimestamp(candidate.updatedAt),
      profile: {
        name: clampString(rawProfile.name, 80).trim() || "Creativo",
        studentType: sanitizeStudentType(rawProfile.studentType),
        avatarUrl: sanitizeHttpsUrl(rawProfile.avatarUrl),
        activeDays: rawActiveDays,
        dailyGoalHours: rawDaily,
        pomodoro: {
          focusMin: clampFiniteInt(rawPomo.focusMin, 25, 5, 120),
          shortBreakMin: clampFiniteInt(rawPomo.shortBreakMin, 5, 1, 30),
          longBreakMin: clampFiniteInt(rawPomo.longBreakMin, 15, 5, 60),
        },
        weekNumber: clampFiniteInt(rawProfile.weekNumber, 1, 1, 9999),
      },
      subjects: sanitizeSubjects(candidate.subjects, candidate.calendarEvents),
      studyBlocks: sanitizeStudyBlocks(candidate.studyBlocks),
      classCourses: sanitizeClassCourses(candidate.classCourses),
      reviews: sanitizeReviews(candidate.reviews),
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
      const raw =
        window.localStorage.getItem(STORAGE_KEY) ??
        window.localStorage.getItem(LEGACY_STORAGE_KEY);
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
    const stamped: StudyAppState = {
      ...parsed.state,
      updatedAt: new Date().toISOString(),
    };
    await this.saveState(stamped);
    return stamped;
  }
}
