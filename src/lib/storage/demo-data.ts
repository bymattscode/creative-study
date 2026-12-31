import {
  addDaysToKey,
  getMondayWeekdayIndex,
  toDateKey,
} from "@/lib/date-utils";
import type { StudyAppState, StudySession } from "./types";

/**
 * Deterministic seeded pseudo-random helper so SSR and client simulator
 * produce identical, realistic 365-day study consistency data.
 */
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

  // Populate last ~240 days with realistic study cadence + active 12-day streak
  for (let offset = 240; offset >= 0; offset--) {
    const dateKey = addDaysToKey(todayKey, -offset);
    const r = seededUnit(offset + 41);

    // Guarantee a clean 12-day streak ending today
    const isStreakWindow = offset <= 11;
    const studied = isStreakWindow ? true : r > 0.34;
    if (!studied) continue;

    const sessionsCount =
      offset <= 6
        ? 2
        : r > 0.78
          ? 2
          : 1;

    for (let s = 0; s < sessionsCount; s++) {
      const pick = Math.floor(seededUnit(offset * 7 + s * 13 + 3) * subjectIds.length);
      const subjectId = subjectIds[pick] ?? subjectIds[0];
      const durPick = seededUnit(offset * 11 + s * 17 + 9);
      const durationMin =
        durPick > 0.7 ? 75 : durPick > 0.35 ? 50 : 30;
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

  const subjects = [
    {
      id: "sub-calculo",
      name: "Cálculo II",
      color: "#8B5CF6",
      topics: [
        { id: "top-c1", title: "Integrais por partes e substituição", completed: true },
        { id: "top-c2", title: "Séries de Taylor e convergência", completed: true },
        { id: "top-c3", title: "Derivadas parciais e gradiente", completed: true },
        { id: "top-c4", title: "Integrais duplas em coordenadas polares", completed: false },
        { id: "top-c5", title: "Teorema de Green e campos vetoriais", completed: false },
      ],
    },
    {
      id: "sub-estruturas",
      name: "Estruturas de Dados",
      color: "#A3E635",
      topics: [
        { id: "top-e1", title: "Listas ligadas, pilhas e filas", completed: true },
        { id: "top-e2", title: "Árvores binárias e balanceamento AVL", completed: true },
        { id: "top-e3", title: "Heaps e filas de prioridade", completed: true },
        { id: "top-e4", title: "Grafos: BFS, DFS e Dijkstra", completed: false },
      ],
    },
    {
      id: "sub-direito",
      name: "Direito Constitucional",
      color: "#38BDF8",
      topics: [
        { id: "top-d1", title: "Princípios fundamentais (Art. 1 ao 4)", completed: true },
        { id: "top-d2", title: "Direitos e garantias individuais", completed: true },
        { id: "top-d3", title: "Organização político-administrativa", completed: false },
        { id: "top-d4", title: "Controle de constitucionalidade", completed: false },
      ],
    },
    {
      id: "sub-fisica",
      name: "Física Mecânica",
      color: "#FBBF24",
      topics: [
        { id: "top-f1", title: "Cinemática vetorial e referenciais", completed: true },
        { id: "top-f2", title: "Leis de Newton e forças de atrito", completed: true },
        { id: "top-f3", title: "Trabalho, energia e conservação", completed: false },
      ],
    },
    {
      id: "sub-redacao",
      name: "Redação & Argumentação",
      color: "#FB7185",
      topics: [
        { id: "top-r1", title: "Estrutura dissertativa e tese clara", completed: true },
        { id: "top-r2", title: "Repertório sociocultural produtivo", completed: true },
        { id: "top-r3", title: "Coesão interparágrafos", completed: true },
        { id: "top-r4", title: "Proposta de intervenção completa", completed: false },
      ],
    },
  ];

  const subjectIds = subjects.map((s) => s.id);

  return {
    version: 1,
    updatedAt: referenceDate.toISOString(),
    profile: {
      name: "Creativo",
      studentType: "universitario",
      avatarUrl: null,
      dailyGoalHours: [4, 4, 4, 4, 3.5, 3, 2],
      pomodoro: {
        focusMin: 25,
        shortBreakMin: 5,
        longBreakMin: 15,
      },
      reviewModel: "classic",
      customReviewIntervals: [1, 3, 7, 15, 30],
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
      },
      {
        id: "blk-3",
        dayOfWeek: todayWeekday,
        subjectId: "sub-direito",
        type: "revisao",
        durationMin: 35,
        topic: "Direitos e garantias individuais",
        completed: false,
      },
      {
        id: "blk-4",
        dayOfWeek: nextWeekday,
        subjectId: "sub-fisica",
        type: "teoria",
        durationMin: 60,
        topic: "Trabalho, energia e conservação",
        completed: false,
      },
      {
        id: "blk-5",
        dayOfWeek: nextWeekday,
        subjectId: "sub-redacao",
        type: "questoes",
        durationMin: 45,
        topic: "Treino de proposta de intervenção",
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
        subjectId: "sub-calculo",
        type: "questoes",
        durationMin: 50,
        topic: "Lista de exercícios de derivadas parciais",
        completed: false,
      },
      {
        id: "blk-8",
        dayOfWeek: (todayWeekday + 3) % 7,
        subjectId: "sub-direito",
        type: "teoria",
        durationMin: 60,
        topic: "Controle de constitucionalidade",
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
          { dayOfWeek: 4, startTime: "14:00", endTime: "16:00" },
        ],
      },
      {
        id: "cls-4",
        name: "Física Mecânica",
        professor: "Profa. Renata Campos",
        room: "Bloco C · Sala 108",
        color: "#FBBF24",
        slots: [
          { dayOfWeek: 2, startTime: "14:00", endTime: "16:00" },
        ],
      },
    ],
    calendarEvents: [
      {
        id: "ev-1",
        title: "P1 de Cálculo II",
        date: addDaysToKey(todayKey, 5),
        kind: "prova",
        subjectId: "sub-calculo",
        notes: "Capítulos 14 e 15 (derivadas parciais e integrais duplas).",
      },
      {
        id: "ev-2",
        title: "Entrega do trabalho de Grafos",
        date: addDaysToKey(todayKey, 9),
        kind: "entrega",
        subjectId: "sub-estruturas",
        notes: "Implementar Dijkstra com heap binário.",
      },
      {
        id: "ev-3",
        title: "Simulado Geral 01",
        date: addDaysToKey(todayKey, 14),
        kind: "simulado",
        subjectId: "sub-direito",
        notes: "90 questões + redação em 4h30.",
      },
      {
        id: "ev-4",
        title: "Prova de Física Mecânica",
        date: addDaysToKey(todayKey, 20),
        kind: "prova",
        subjectId: "sub-fisica",
        notes: "Energia cinética, potencial e colisões.",
      },
    ],
    reviews: [
      {
        id: "rev-1",
        subjectId: "sub-calculo",
        topic: "Séries de Taylor e critério da razão",
        dueDate: addDaysToKey(todayKey, -2),
        intervalIndex: 1,
        intervals: [1, 7, 30, 90],
        completedCount: 1,
      },
      {
        id: "rev-2",
        subjectId: "sub-direito",
        topic: "Remédios constitucionais (HC, MS, HD)",
        dueDate: todayKey,
        intervalIndex: 0,
        intervals: [1, 7, 30, 90],
        completedCount: 0,
      },
      {
        id: "rev-3",
        subjectId: "sub-estruturas",
        topic: "Rotações simples e duplas em árvores AVL",
        dueDate: todayKey,
        intervalIndex: 1,
        intervals: [1, 7, 30, 90],
        completedCount: 1,
      },
      {
        id: "rev-4",
        subjectId: "sub-fisica",
        topic: "Plano inclinado com atrito estático e cinético",
        dueDate: addDaysToKey(todayKey, 3),
        intervalIndex: 2,
        intervals: [1, 7, 30, 90],
        completedCount: 2,
      },
      {
        id: "rev-5",
        subjectId: "sub-redacao",
        topic: "5 elementos obrigatórios da proposta de intervenção",
        dueDate: addDaysToKey(todayKey, 6),
        intervalIndex: 1,
        intervals: [1, 7, 30, 90],
        completedCount: 1,
      },
    ],
    flashcards: [
      {
        id: "fc-1",
        subjectId: "sub-estruturas",
        deck: "Complexidade & Árvores",
        front: "Qual a complexidade de busca, inserção e remoção no pior caso em uma árvore AVL?",
        back: "O(log n), pois o fator de balanceamento mantém a altura estritamente logarítmica.",
        dueDate: todayKey,
        intervalDays: 1,
        ease: 2.5,
        reps: 1,
      },
      {
        id: "fc-2",
        subjectId: "sub-estruturas",
        deck: "Complexidade & Árvores",
        front: "Quando o algoritmo de Dijkstra falha em encontrar o caminho mínimo?",
        back: "Quando o grafo possui arestas com pesos negativos. Nesses casos usa-se Bellman-Ford.",
        dueDate: todayKey,
        intervalDays: 1,
        ease: 2.5,
        reps: 0,
      },
      {
        id: "fc-3",
        subjectId: "sub-calculo",
        deck: "Cálculo Vetorial",
        front: "Qual é o jacobiano na mudança de coordenadas cartesianas para polares?",
        back: "dA = r · dr · dθ (o fator r compensa a variação de área conforme o raio cresce).",
        dueDate: todayKey,
        intervalDays: 3,
        ease: 2.6,
        reps: 2,
      },
      {
        id: "fc-4",
        subjectId: "sub-direito",
        deck: "Constitucional Essencial",
        front: "Qual remédio constitucional protege direito líquido e certo não amparado por HC ou HD?",
        back: "Mandado de Segurança (Art. 5º, LXIX da CF/88).",
        dueDate: addDaysToKey(todayKey, 2),
        intervalDays: 7,
        ease: 2.5,
        reps: 2,
      },
      {
        id: "fc-5",
        subjectId: "sub-fisica",
        deck: "Dinâmica & Energia",
        front: "Quando a energia mecânica de um sistema é conservada?",
        back: "Quando apenas forças conservativas (como peso e elástica) realizam trabalho, sem dissipação por atrito.",
        dueDate: todayKey,
        intervalDays: 1,
        ease: 2.5,
        reps: 0,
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
        topic: "Energia e trabalho",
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
  // Starter state comes pre-seeded with realistic examples so users can start immediately or customize
  return createDemoState(referenceDate);
}
