export const WEEKDAY_SHORT = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"] as const;
export const WEEKDAY_FULL = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
] as const;

export const MONTH_SHORT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
] as const;

export const MONTH_FULL = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const;

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setDate(next.getDate() + days);
  return next;
}

export function addDaysToKey(dateKey: string, days: number): string {
  return toDateKey(addDays(parseDateKey(dateKey), days));
}

/** 0 = Monday (Seg) ... 6 = Sunday (Dom) */
export function getMondayWeekdayIndex(date: Date): number {
  const jsDay = date.getDay(); // 0 = Sun, 1 = Mon
  return jsDay === 0 ? 6 : jsDay - 1;
}

export function getStartOfWeek(date: Date): Date {
  const idx = getMondayWeekdayIndex(date);
  return addDays(new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12), -idx);
}

export function getWeekDateKeys(referenceDate: Date = new Date()): string[] {
  const monday = getStartOfWeek(referenceDate);
  return Array.from({ length: 7 }, (_, i) => toDateKey(addDays(monday, i)));
}

export function diffDaysBetweenKeys(fromKey: string, toKey: string): number {
  const a = parseDateKey(fromKey);
  const b = parseDateKey(toKey);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((b.getTime() - a.getTime()) / msPerDay);
}

export function getTimeOfDayGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "Bom dia";
  if (hour >= 12 && hour < 18) return "Boa tarde";
  return "Boa noite";
}

export function formatLongPtBrDate(date: Date = new Date()): string {
  const dayNames = [
    "domingo",
    "segunda-feira",
    "terça-feira",
    "quarta-feira",
    "quinta-feira",
    "sexta-feira",
    "sábado",
  ];
  const weekday = dayNames[date.getDay()];
  const day = date.getDate();
  const month = MONTH_FULL[date.getMonth()].toLowerCase();
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${day} de ${month}`;
}

export function formatShortPtBrDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const day = String(d.getDate()).padStart(2, "0");
  const month = MONTH_SHORT[d.getMonth()];
  return `${day} ${month}`;
}

export function formatMinutesAsHours(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

export interface HeatmapCell {
  dateKey: string;
  formattedDate: string;
  isFuture: boolean;
  monthIndex: number;
  dayOfMonth: number;
}

export interface FullYearHeatmapData {
  weeks: HeatmapCell[][];
  monthMarkers: Map<number, string>;
}

/**
 * Generates an exact 53-week x 7-day grid ending on the Sunday of the current week
 * so the 365-day annual consistency matrix fits 100% width on desktop without scroll.
 */
export function getFullYearHeatmapData(referenceDate: Date = new Date()): FullYearHeatmapData {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    12
  );
  const todayKey = toDateKey(today);
  const currentMonday = getStartOfWeek(today);
  const startMonday = addDays(currentMonday, -52 * 7);

  const weeks: HeatmapCell[][] = [];
  const monthMarkers = new Map<number, string>();
  let lastMarkedMonth = -1;

  for (let w = 0; w < 53; w++) {
    const col: HeatmapCell[] = [];
    for (let d = 0; d < 7; d++) {
      const cellDate = addDays(startMonday, w * 7 + d);
      const dateKey = toDateKey(cellDate);
      const monthIndex = cellDate.getMonth();
      const dayOfMonth = cellDate.getDate();
      const formattedDate = `${String(dayOfMonth).padStart(2, "0")} de ${MONTH_FULL[monthIndex].toLowerCase()} de ${cellDate.getFullYear()}`;
      col.push({
        dateKey,
        formattedDate,
        isFuture: dateKey > todayKey,
        monthIndex,
        dayOfMonth,
      });

      if (d === 0 && monthIndex !== lastMarkedMonth) {
        const isLateFirstWeek = w === 0 && dayOfMonth > 24;
        const hasAdjacentMarker =
          monthMarkers.has(w - 1) || monthMarkers.has(w - 2);
        if (!isLateFirstWeek && (w === 0 || !hasAdjacentMarker)) {
          monthMarkers.set(w, MONTH_SHORT[monthIndex]);
          lastMarkedMonth = monthIndex;
        }
      }
    }
    weeks.push(col);
  }

  return { weeks, monthMarkers };
}

export function computeStudyStreak(
  minutesByDate: Record<string, number>,
  referenceDate: Date = new Date()
): { currentStreak: number; bestStreak: number; activeDays: number } {
  const todayKey = toDateKey(referenceDate);
  const activeKeys = Object.entries(minutesByDate)
    .filter(([k, mins]) => mins > 0 && k <= todayKey)
    .map(([k]) => k)
    .sort();

  const activeSet = new Set(activeKeys);

  // Current streak (counting today if active, or yesterday if today not yet logged)
  let currentStreak = 0;
  let cursor = activeSet.has(todayKey)
    ? todayKey
    : addDaysToKey(todayKey, -1);

  while (activeSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysToKey(cursor, -1);
  }

  // Best streak across recorded dates
  let bestStreak = 0;
  let run = 0;
  let prevKey: string | null = null;
  for (const key of activeKeys) {
    if (prevKey && diffDaysBetweenKeys(prevKey, key) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
    prevKey = key;
  }

  return {
    currentStreak,
    bestStreak: Math.max(bestStreak, currentStreak),
    activeDays: activeKeys.length,
  };
}
