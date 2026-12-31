export type ModuleId =
  | "overview"
  | "schedule"
  | "subjects"
  | "reviews"
  | "studio"
  | "performance";

export interface ModuleMeta {
  id: ModuleId;
  label: string;
  shortLabel: string;
  description: string;
}

export const MODULE_ORDER: ModuleId[] = [
  "overview",
  "schedule",
  "subjects",
  "reviews",
  "studio",
  "performance",
];

export const MODULE_METADATA: Record<ModuleId, ModuleMeta> = {
  overview: {
    id: "overview",
    label: "Início",
    shortLabel: "Início",
    description: "Painel diário com metas, blocos de hoje e próximas provas.",
  },
  schedule: {
    id: "schedule",
    label: "Cronograma",
    shortLabel: "Agenda",
    description: "Plano semanal, grade de aulas e calendário mensal.",
  },
  subjects: {
    id: "subjects",
    label: "Matérias",
    shortLabel: "Matérias",
    description: "Disciplinas, tópicos de domínio e progresso automático.",
  },
  reviews: {
    id: "reviews",
    label: "Revisões",
    shortLabel: "Revisões",
    description: "Fila de revisão espaçada e flashcards com estudo ativo.",
  },
  studio: {
    id: "studio",
    label: "Estúdio",
    shortLabel: "Estúdio",
    description: "Pomodoro focado com registro automático de horas líquidas.",
  },
  performance: {
    id: "performance",
    label: "Desempenho",
    shortLabel: "Dados",
    description: "Consistência anual, taxa de acerto e distribuição por matéria.",
  },
};

export type StudentType =
  | "universitario"
  | "concurseiro"
  | "vestibulando"
  | "livre";

export const STUDENT_TYPE_LABELS: Record<StudentType, string> = {
  universitario: "Universitário",
  concurseiro: "Concurseiro",
  vestibulando: "Vestibulando",
  livre: "Livre",
};

export type StudyBlockType = "teoria" | "questoes" | "revisao";

export const STUDY_BLOCK_TYPE_LABELS: Record<StudyBlockType, string> = {
  teoria: "Teoria",
  questoes: "Questões",
  revisao: "Revisão",
};

export type CalendarEventKind = "prova" | "entrega" | "simulado";

export const CALENDAR_EVENT_KIND_LABELS: Record<CalendarEventKind, string> = {
  prova: "Prova",
  entrega: "Entrega",
  simulado: "Simulado",
};

export type ReviewModelMode = "classic" | "custom";

export const CLASSIC_REVIEW_INTERVALS = [1, 7, 30, 90] as const;

export const SUBJECT_COLORS = [
  { id: "lime", hex: "#A3E635", label: "Lima" },
  { id: "violet", hex: "#8B5CF6", label: "Violeta" },
  { id: "sky", hex: "#38BDF8", label: "Azul" },
  { id: "emerald", hex: "#34D399", label: "Esmeralda" },
  { id: "amber", hex: "#FBBF24", label: "Âmbar" },
  { id: "rose", hex: "#FB7185", label: "Rosa" },
  { id: "indigo", hex: "#818CF8", label: "Índigo" },
  { id: "teal", hex: "#2DD4BF", label: "Turquesa" },
] as const;

export interface PomodoroSettings {
  focusMin: number;
  shortBreakMin: number;
  longBreakMin: number;
}

export interface UserProfile {
  name: string;
  studentType: StudentType;
  avatarUrl?: string | null;
  /** Daily goal hours for Mon (0) through Sun (6) */
  dailyGoalHours: [number, number, number, number, number, number, number];
  pomodoro: PomodoroSettings;
  reviewModel: ReviewModelMode;
  customReviewIntervals: number[];
}

export interface SubjectTopic {
  id: string;
  title: string;
  completed: boolean;
}

export interface Subject {
  id: string;
  name: string;
  color: string;
  topics: SubjectTopic[];
}

export interface StudyBlock {
  id: string;
  /** 0 = Seg ... 6 = Dom */
  dayOfWeek: number;
  subjectId: string;
  type: StudyBlockType;
  durationMin: number;
  topic?: string;
  completed: boolean;
  completedAt?: string;
}

export interface ClassSlot {
  /** 0 = Seg ... 6 = Dom */
  dayOfWeek: number;
  /** HH:MM */
  startTime: string;
  /** HH:MM */
  endTime: string;
}

export interface ClassCourse {
  id: string;
  name: string;
  professor: string;
  room: string;
  color: string;
  slots: ClassSlot[];
}

export interface CalendarEvent {
  id: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  kind: CalendarEventKind;
  subjectId?: string;
  notes?: string;
}

export interface ReviewItem {
  id: string;
  subjectId: string;
  topic: string;
  /** YYYY-MM-DD */
  dueDate: string;
  intervalIndex: number;
  intervals: number[];
  completedCount: number;
  lastReviewedAt?: string;
}

export type FlashcardRating = "again" | "hard" | "good" | "easy";

export interface Flashcard {
  id: string;
  subjectId: string;
  deck: string;
  front: string;
  back: string;
  /** YYYY-MM-DD */
  dueDate: string;
  intervalDays: number;
  ease: number;
  reps: number;
}

export interface StudySession {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  subjectId: string;
  type: StudyBlockType;
  durationMin: number;
  topic?: string;
  completedAt: string;
}

export interface QuestionLog {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  subjectId: string;
  correct: number;
  total: number;
  topic?: string;
}

export interface StudyAppState {
  version: 1;
  updatedAt: string;
  profile: UserProfile;
  subjects: Subject[];
  studyBlocks: StudyBlock[];
  classCourses: ClassCourse[];
  calendarEvents: CalendarEvent[];
  reviews: ReviewItem[];
  flashcards: Flashcard[];
  studySessions: StudySession[];
  questionLogs: QuestionLog[];
}

export interface FocusLaunchTarget {
  subjectId: string;
  type: StudyBlockType;
  topic?: string;
  durationMin?: number;
}
