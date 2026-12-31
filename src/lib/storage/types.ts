export type ModuleId =
  | "overview"
  | "schedule"
  | "subjects"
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
  "studio",
  "performance",
];

export const MODULE_METADATA: Record<ModuleId, ModuleMeta> = {
  overview: {
    id: "overview",
    label: "Início",
    shortLabel: "Início",
    description: "Blocos de hoje, progresso da semana, provas e constância.",
  },
  schedule: {
    id: "schedule",
    label: "Cronograma",
    shortLabel: "Agenda",
    description: "Plano semanal automático por dificuldade e grade de aulas.",
  },
  subjects: {
    id: "subjects",
    label: "Matérias",
    shortLabel: "Matérias",
    description: "Disciplinas, tópicos, provas e caderno de erros.",
  },
  studio: {
    id: "studio",
    label: "Estúdio",
    shortLabel: "Estúdio",
    description: "Pomodoro e Deep Study com som ambiente e registro automático.",
  },
  performance: {
    id: "performance",
    label: "Desempenho",
    shortLabel: "Dados",
    description: "Planejado vs. realizado, horas focadas e taxa de acerto.",
  },
};

export type StudentType =
  | "universitario"
  | "concurseiro"
  | "vestibulando"
  | "outro";

export const STUDENT_TYPE_LABELS: Record<StudentType, string> = {
  universitario: "Universitário",
  concurseiro: "Concurseiro",
  vestibulando: "Vestibulando",
  outro: "Outro",
};

export type SubjectDifficulty =
  | "muito_facil"
  | "facil"
  | "medio"
  | "dificil"
  | "muito_dificil";

export const SUBJECT_DIFFICULTY_ORDER: SubjectDifficulty[] = [
  "muito_facil",
  "facil",
  "medio",
  "dificil",
  "muito_dificil",
];

export const DIFFICULTY_WEIGHTS: Record<SubjectDifficulty, number> = {
  muito_facil: 1,
  facil: 2,
  medio: 3,
  dificil: 4,
  muito_dificil: 5,
};

export const DIFFICULTY_LABELS: Record<SubjectDifficulty, string> = {
  muito_facil: "Muito Fácil",
  facil: "Fácil",
  medio: "Médio",
  dificil: "Difícil",
  muito_dificil: "Muito Difícil",
};

export type StudyBlockType = "teoria" | "questoes" | "revisao";

export const STUDY_BLOCK_TYPE_LABELS: Record<StudyBlockType, string> = {
  teoria: "Teoria",
  questoes: "Questões",
  revisao: "Revisão",
};

export type ExamKind = "prova" | "trabalho" | "simulado";

export const EXAM_KIND_LABELS: Record<ExamKind, string> = {
  prova: "Prova",
  trabalho: "Trabalho",
  simulado: "Simulado",
};

export const SPACED_REVIEW_INTERVALS = [1, 7, 30] as const;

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
  /** Active study weekdays: index 0 = Seg ... 6 = Dom */
  activeDays: [boolean, boolean, boolean, boolean, boolean, boolean, boolean];
  /** Available study hours per weekday in 0.5h increments: index 0 = Seg ... 6 = Dom */
  dailyGoalHours: [number, number, number, number, number, number, number];
  pomodoro: PomodoroSettings;
  weekNumber: number;
}

export interface SubjectTopic {
  id: string;
  title: string;
  completed: boolean;
  completedAt?: string;
}

export interface SubjectExam {
  id: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  weight: number;
  kind: ExamKind;
  notes?: string;
}

export interface ErrorNotebookEntry {
  id: string;
  topic: string;
  mistake: string;
  correction: string;
  /** YYYY-MM-DD */
  date: string;
  resolved: boolean;
}

export interface Subject {
  id: string;
  name: string;
  color: string;
  difficulty: SubjectDifficulty;
  weeklyTargetHours: number;
  topics: SubjectTopic[];
  exams: SubjectExam[];
  errorNotes: ErrorNotebookEntry[];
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
  pinnedForToday?: boolean;
  overdue?: boolean;
  isSpacedReview?: boolean;
  reviewId?: string;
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

export interface StudySession {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  subjectId: string;
  type: StudyBlockType;
  durationMin: number;
  topic?: string;
  blockId?: string;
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
  version: 2;
  updatedAt: string;
  profile: UserProfile;
  subjects: Subject[];
  studyBlocks: StudyBlock[];
  classCourses: ClassCourse[];
  reviews: ReviewItem[];
  studySessions: StudySession[];
  questionLogs: QuestionLog[];
}

export interface FocusLaunchTarget {
  subjectId: string;
  type: StudyBlockType;
  topic?: string;
  durationMin?: number;
  blockId?: string;
}
