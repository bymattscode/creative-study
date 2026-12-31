import {
  addDaysToKey,
  getMondayWeekdayIndex,
  toDateKey,
} from "@/lib/date-utils";
import type { StudyAppState, StudySession } from "./types";

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function generateRealisticSessions(
  todayKey: string,
  subjectIds: string[]
): StudySession[] {
  const sessions: StudySession[] = [];
  const types = ["teoria", "questoes", "revisao"] as const;

  for (let offset = 240; offset >= 0; offset--) {
    const dateKey = addDaysToKey(todayKey, -offset);
    const r = seededUnit(offset + 41);
    const isStreakWindow = offset <= 11;
    const studied = isStreakWindow ? true : r > 0.34;
    if (!studied) continue;

    const sessionsCount = offset <= 6 ? 2 : r > 0.78 ? 2 : 1;

    for (let s = 0; s < sessionsCount; s++) {
      const pick = Math.floor(
        seededUnit(offset * 7 + s * 13 + 3) * subjectIds.length
      );
      const subjectId = subjectIds[pick] ?? subjectIds[0];
      const durPick = seededUnit(offset * 11 + s * 17 + 9);
      const durationMin = durPick > 0.7 ? 75 : durPick > 0.35 ? 50 : 30;
      const type = types[(offset + s) % types.length];

      sessions.push({
        id: `demo-sess-${offset}-${s}`,
        date: dateKey,
        subjectId,
        type,
        durationMin,
        completedAt: `${dateKey}T14:30:00.000Z`,
      });
    }
  }

  return sessions;
}

export function createDemoState(referenceDate: Date = new Date()): StudyAppState {
  const todayKey = toDateKey(referenceDate);
  const todayWeekday = getMondayWeekdayIndex(referenceDate);
  const nextWeekday = (todayWeekday + 1) % 7;
  const prevWeekday = (todayWeekday + 6) % 7;

  const subjects: StudyAppState["subjects"] = [
    {
      id: "sub-calculo",
      name: "Cálculo II",
      color: "#8B5CF6",
      difficulty: "muito_dificil",
      weeklyTargetHours: 5,
      topics: [
        {
          id: "top-c1",
          title: "Integrais por partes e substituição",
          completed: true,
          completedAt: addDaysToKey(todayKey, -10),
        },
        {
          id: "top-c2",
          title: "Séries de Taylor e convergência",
          completed: true,
          completedAt: addDaysToKey(todayKey, -7),
        },
        {
          id: "top-c3",
          title: "Derivadas parciais e gradiente",
          completed: true,
          completedAt: addDaysToKey(todayKey, -2),
        },
        {
          id: "top-c4",
          title: "Integrais duplas em coordenadas polares",
          completed: false,
        },
        {
          id: "top-c5",
          title: "Teorema de Green e campos vetoriais",
          completed: false,
        },
      ],
      exams: [
        {
          id: "ex-1",
          title: "P1 de Cálculo II",
          date: addDaysToKey(todayKey, 5),
          weight: 4,
          kind: "prova",
          notes: "Capítulos 14 e 15 (derivadas parciais e integrais duplas).",
        },
      ],
      errorNotes: [
        {
          id: "err-1",
          topic: "Integrais duplas em polares",
          mistake: "Esqueci de multiplicar pelo jacobiano r antes de integrar.",
          correction: "Sempre reescrever dA = r · dr · dθ antes de montar os limites.",
          date: addDaysToKey(todayKey, -2),
          resolved: false,
        },
      ],
    },
    {
      id: "sub-estruturas",
      name: "Estruturas de Dados",
      color: "#A3E635",
      difficulty: "dificil",
      weeklyTargetHours: 4.5,
      topics: [
        {
          id: "top-e1",
          title: "Listas ligadas, pilhas e filas",
          completed: true,
          completedAt: addDaysToKey(todayKey, -20),
        },
        {
          id: "top-e2",
          title: "Árvores binárias e balanceamento AVL",
          completed: true,
          completedAt: addDaysToKey(todayKey, -8),
        },
        {
          id: "top-e3",
          title: "Heaps e filas de prioridade",
          completed: true,
          completedAt: addDaysToKey(todayKey, -3),
        },
        {
          id: "top-e4",
          title: "Grafos: BFS, DFS e Dijkstra",
          completed: false,
        },
      ],
      exams: [
        {
          id: "ex-2",
          title: "Entrega do trabalho de Grafos",
          date: addDaysToKey(todayKey, 9),
          weight: 2.5,
          kind: "trabalho",
          notes: "Implementar Dijkstra com fila de prioridade binária.",
        },
      ],
      errorNotes: [
        {
          id: "err-2",
          topic: "Dijkstra",
          mistake: "Apliquei Dijkstra em grafo com aresta de peso negativo.",
          correction: "Validar pesos >= 0; com pesos negativos, usar Bellman-Ford.",
          date: addDaysToKey(todayKey, -1),
          resolved: true,
        },
      ],
    },
    {
      id: "sub-direito",
      name: "Direito Constitucional",
      color: "#38BDF8",
      difficulty: "medio",
      weeklyTargetHours: 3.5,
      topics: [
        {
          id: "top-d1",
          title: "Princípios fundamentais (Art. 1 ao 4)",
          completed: true,
          completedAt: addDaysToKey(todayKey, -14),
        },
        {
          id: "top-d2",
          title: "Direitos e garantias individuais",
          completed: true,
          completedAt: addDaysToKey(todayKey, -1),
        },
        {
          id: "top-d3",
          title: "Organização político-administrativa",
          completed: false,
        },
        {
          id: "top-d4",
          title: "Controle de constitucionalidade",
          completed: false,
        },
      ],
      exams: [
        {
          id: "ex-3",
          title: "Simulado Geral 01",
          date: addDaysToKey(todayKey, 14),
          weight: 3,
          kind: "simulado",
          notes: "90 questões + discursiva em 4h30.",
        },
      ],
      errorNotes: [
        {
          id: "err-3",
          topic: "Remédios constitucionais",
          mistake: "Confundi legitimidade de Mandado de Segurança Coletivo com Ação Popular.",
          correction: "Ação Popular é exclusiva do cidadão eleitor; MS Coletivo exige partido/entidade.",
          date: addDaysToKey(todayKey, -3),
          resolved: false,
        },
      ],
    },
    {
      id: "sub-fisica",
      name: "Física Mecânica",
      color: "#FBBF24",
      difficulty: "dificil",
      weeklyTargetHours: 3,
      topics: [
        {
          id: "top-f1",
          title: "Cinemática vetorial e referenciais",
          completed: true,
          completedAt: addDaysToKey(todayKey, -18),
        },
        {
          id: "top-f2",
          title: "Leis de Newton e forças de atrito",
          completed: true,
          completedAt: addDaysToKey(todayKey, -6),
        },
        {
          id: "top-f3",
          title: "Trabalho, energia e conservação",
          completed: false,
        },
      ],
      exams: [
        {
          id: "ex-4",
          title: "Prova de Física Mecânica",
          date: addDaysToKey(todayKey, 19),
          weight: 3.5,
          kind: "prova",
          notes: "Energia cinética, potencial e colisões.",
        },
      ],
      errorNotes: [],
    },
    {
      id: "sub-redacao",
      name: "Redação & Argumentação",
      color: "#FB7185",
      difficulty: "facil",
      weeklyTargetHours: 2,
      topics: [
        {
          id: "top-r1",
          title: "Estrutura dissertativa e tese clara",
          completed: true,
          completedAt: addDaysToKey(todayKey, -15),
        },
        {
          id: "top-r2",
          title: "Repertório sociocultural produtivo",
          completed: true,
          completedAt: addDaysToKey(todayKey, -9),
        },
        {
          id: "top-r3",
          title: "Proposta de intervenção completa",
          completed: false,
        },
      ],
      exams: [],
      errorNotes: [],
    },
  ];

  const subjectIds = subjects.map((s) => s.id);

  return {
    version: 2,
    updatedAt: referenceDate.toISOString(),
    profile: {
      name: "Creativo",
      studentType: "universitario",
      avatarUrl: null,
      activeDays: [true, true, true, true, true, true, false],
      dailyGoalHours: [3.5, 3.5, 3.5, 3.5, 3, 2, 0],
      pomodoro: {
        focusMin: 25,
        shortBreakMin: 5,
        longBreakMin: 15,
      },
      weekNumber: 1,
    },
    subjects,
    studyBlocks: [
      {
        id: "blk-1",
        dayOfWeek: todayWeekday,
        subjectId: "sub-calculo",
        type: "teoria",
        durationMin: 60,
        topic: "Integrais duplas em coordenadas polares",
        completed: true,
        completedAt: `${todayKey}T09:15:00.000Z`,
      },
      {
        id: "blk-2",
        dayOfWeek: todayWeekday,
        subjectId: "sub-estruturas",
        type: "questoes",
        durationMin: 50,
        topic: "Grafos: BFS, DFS e Dijkstra",
        completed: false,
        pinnedForToday: true,
      },
      {
        id: "blk-3",
        dayOfWeek: todayWeekday,
        subjectId: "sub-direito",
        type: "revisao",
        durationMin: 35,
        topic: "Direitos e garantias individuais (Rev. 1d)",
        completed: false,
        isSpacedReview: true,
        reviewId: "rev-2",
      },
      {
        id: "blk-4",
        dayOfWeek: nextWeekday,
        subjectId: "sub-calculo",
        type: "questoes",
        durationMin: 60,
        topic: "Lista de exercícios para a P1",
        completed: false,
      },
      {
        id: "blk-5",
        dayOfWeek: nextWeekday,
        subjectId: "sub-fisica",
        type: "teoria",
        durationMin: 50,
        topic: "Trabalho, energia e conservação",
        completed: false,
      },
      {
        id: "blk-6",
        dayOfWeek: prevWeekday,
        subjectId: "sub-estruturas",
        type: "teoria",
        durationMin: 60,
        topic: "Heaps e filas de prioridade",
        completed: true,
      },
      {
        id: "blk-7",
        dayOfWeek: (todayWeekday + 2) % 7,
        subjectId: "sub-direito",
        type: "teoria",
        durationMin: 50,
        topic: "Organização político-administrativa",
        completed: false,
      },
      {
        id: "blk-8",
        dayOfWeek: (todayWeekday + 3) % 7,
        subjectId: "sub-redacao",
        type: "questoes",
        durationMin: 45,
        topic: "Proposta de intervenção completa",
        completed: false,
      },
    ],
    classCourses: [
      {
        id: "cls-1",
        name: "Cálculo II",
        professor: "Prof. Henrique Nogueira",
        room: "Bloco B · Sala 204",
        color: "#8B5CF6",
        slots: [
          { dayOfWeek: 0, startTime: "08:00", endTime: "10:00" },
          { dayOfWeek: 2, startTime: "08:00", endTime: "10:00" },
        ],
      },
      {
        id: "cls-2",
        name: "Estruturas de Dados",
        professor: "Profa. Camila Duarte",
        room: "Lab Info 03",
        color: "#A3E635",
        slots: [
          { dayOfWeek: 1, startTime: "10:00", endTime: "12:00" },
          { dayOfWeek: 3, startTime: "10:00", endTime: "12:00" },
        ],
      },
      {
        id: "cls-3",
        name: "Direito Constitucional",
        professor: "Prof. Marcelo Peixoto",
        room: "Auditório Sul",
        color: "#38BDF8",
        slots: [
          { dayOfWeek: 0, startTime: "14:00", endTime: "16:00" },
          { dayOfWeek: 2, startTime: "14:00", endTime: "16:00" },
        ],
      },
    ],
    reviews: [
      {
        id: "rev-1",
        subjectId: "sub-calculo",
        topic: "Séries de Taylor e convergência",
        dueDate: addDaysToKey(todayKey, -1),
        intervalIndex: 1,
        intervals: [1, 7, 30],
        completedCount: 1,
      },
      {
        id: "rev-2",
        subjectId: "sub-direito",
        topic: "Direitos e garantias individuais",
        dueDate: todayKey,
        intervalIndex: 0,
        intervals: [1, 7, 30],
        completedCount: 0,
      },
      {
        id: "rev-3",
        subjectId: "sub-estruturas",
        topic: "Árvores binárias e balanceamento AVL",
        dueDate: todayKey,
        intervalIndex: 1,
        intervals: [1, 7, 30],
        completedCount: 1,
      },
      {
        id: "rev-4",
        subjectId: "sub-fisica",
        topic: "Leis de Newton e forças de atrito",
        dueDate: addDaysToKey(todayKey, 2),
        intervalIndex: 1,
        intervals: [1, 7, 30],
        completedCount: 1,
      },
    ],
    studySessions: generateRealisticSessions(todayKey, subjectIds),
    questionLogs: [
      {
        id: "ql-1",
        date: addDaysToKey(todayKey, -4),
        subjectId: "sub-calculo",
        correct: 16,
        total: 20,
        topic: "Derivadas parciais",
      },
      {
        id: "ql-2",
        date: addDaysToKey(todayKey, -3),
        subjectId: "sub-estruturas",
        correct: 22,
        total: 25,
        topic: "Árvores e heaps",
      },
      {
        id: "ql-3",
        date: addDaysToKey(todayKey, -2),
        subjectId: "sub-direito",
        correct: 27,
        total: 30,
        topic: "Direitos fundamentais",
      },
      {
        id: "ql-4",
        date: addDaysToKey(todayKey, -1),
        subjectId: "sub-fisica",
        correct: 14,
        total: 18,
        topic: "Leis de Newton",
      },
      {
        id: "ql-5",
        date: todayKey,
        subjectId: "sub-estruturas",
        correct: 18,
        total: 20,
        topic: "Grafos básicos",
      },
    ],
  };
}

export function createStarterState(referenceDate: Date = new Date()): StudyAppState {
  return createDemoState(referenceDate);
}
