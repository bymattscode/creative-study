"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  MapPin,
  MoreHorizontal,
  Pencil,
  Pin,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import {
  formatLongPtBrDate,
  formatMinutesAsHours,
  getMondayWeekdayIndex,
  MONTH_FULL,
  parseDateKey,
  toDateKey,
  WEEKDAY_FULL,
  WEEKDAY_SHORT,
} from "@/lib/date-utils";
import { computeSubjectEffectiveWeight } from "@/lib/schedule-generator";
import {
  EXAM_KIND_LABELS,
  STUDY_BLOCK_TYPE_LABELS,
  SUBJECT_COLORS,
  type ClassCourse,
  type ClassSlot,
  type ReviewItem,
  type StudyBlock,
  type StudyBlockType,
  type Subject,
  type SubjectExam,
} from "@/lib/storage";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassModal } from "@/components/ui/GlassModal";
import { GlassSelect, type GlassSelectOption } from "@/components/ui/GlassSelect";

type ScheduleTab = "week" | "month" | "timetable";

const TAB_ITEMS: Array<{ id: ScheduleTab; label: string }> = [
  { id: "week", label: "Semana" },
  { id: "month", label: "Mês" },
  { id: "timetable", label: "Grade de Aulas" },
];

const BLOCK_TYPES: StudyBlockType[] = ["teoria", "questoes", "revisao"];
const DURATION_PRESETS = [30, 45, 50, 60, 90] as const;

const ELEVATED_SELECTED_CLASS =
  "bg-slate-900/[0.08] text-slate-950 border-slate-900/[0.14] dark:bg-white/[0.12] dark:text-white dark:border-white/[0.15]";

const HOUR_ROW_HEIGHT = 56;
const BLOCK_FORM_ID = "schedule-study-block-form";
const COURSE_FORM_ID = "schedule-class-course-form";

const emptySubscribe = () => () => {};

function parseTimeToMinutes(timeStr: string): number | null {
  if (!/^\d{2}:\d{2}$/.test(timeStr)) return null;
  const [h, m] = timeStr.split(":").map(Number);
  if (!Number.isInteger(h) || !Number.isInteger(m)) return null;
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function formatHourTick(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

/* ============================================================================
 * Monthly Calendar Grid Builder (Monday-first 7-column grid)
 * ========================================================================== */

interface CalendarCell {
  date: Date;
  dateKey: string;
  dayOfMonth: number;
  weekday: number;
  inCurrentMonth: boolean;
}

interface EnrichedExam {
  exam: SubjectExam;
  subject: Subject;
}

function buildMonthCalendarGrid(year: number, month: number): CalendarCell[] {
  const firstOfMonth = new Date(year, month, 1, 12, 0, 0);
  const leadingDays = getMondayWeekdayIndex(firstOfMonth);
  const daysInMonth = new Date(year, month + 1, 0, 12, 0, 0).getDate();
  const totalCells = Math.ceil((leadingDays + daysInMonth) / 7) * 7;
  const gridStart = new Date(year, month, 1 - leadingDays, 12, 0, 0);

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + i,
      12,
      0,
      0
    );
    cells.push({
      date: cellDate,
      dateKey: toDateKey(cellDate),
      dayOfMonth: cellDate.getDate(),
      weekday: i % 7,
      inCurrentMonth:
        cellDate.getFullYear() === year && cellDate.getMonth() === month,
    });
  }
  return cells;
}

/* ============================================================================
 * Timetable Layout Engine (overlap detection & side-by-side placement)
 * ========================================================================== */

interface PositionedSlot {
  key: string;
  course: ClassCourse;
  slot: ClassSlot;
  startMin: number;
  endMin: number;
  hasConflict: boolean;
  colIndex: number;
  colCount: number;
}

interface TimetableConflict {
  id: string;
  dayOfWeek: number;
  courseA: string;
  courseB: string;
  timeLabel: string;
}

function computeTimetableLayout(courses: ClassCourse[]): {
  positionedByDay: Map<number, PositionedSlot[]>;
  conflicts: TimetableConflict[];
  startHour: number;
  endHour: number;
  visibleDays: number[];
} {
  let minStartMin = 8 * 60;
  let maxEndMin = 20 * 60;
  let hasSunday = false;

  const rawByDay = new Map<
    number,
    Array<{
      key: string;
      course: ClassCourse;
      slot: ClassSlot;
      startMin: number;
      endMin: number;
    }>
  >();

  for (const course of courses) {
    course.slots.forEach((slot, idx) => {
      const startMin = parseTimeToMinutes(slot.startTime);
      const endMin = parseTimeToMinutes(slot.endTime);
      if (startMin === null || endMin === null || endMin <= startMin) return;

      if (slot.dayOfWeek === 6) hasSunday = true;
      if (startMin < minStartMin) minStartMin = startMin;
      if (endMin > maxEndMin) maxEndMin = endMin;

      const list = rawByDay.get(slot.dayOfWeek) ?? [];
      list.push({
        key: `${course.id}-${idx}`,
        course,
        slot,
        startMin,
        endMin,
      });
      rawByDay.set(slot.dayOfWeek, list);
    });
  }

  const startHour = Math.max(0, Math.floor(minStartMin / 60));
  const endHour = Math.min(24, Math.max(startHour + 4, Math.ceil(maxEndMin / 60)));
  const visibleDays = hasSunday ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5];

  const positionedByDay = new Map<number, PositionedSlot[]>();
  const conflicts: TimetableConflict[] = [];

  for (const day of visibleDays) {
    const items = [...(rawByDay.get(day) ?? [])].sort(
      (a, b) => a.startMin - b.startMin || a.endMin - b.endMin
    );
    const conflictKeys = new Set<string>();

    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        if (a.startMin < b.endMin && b.startMin < a.endMin) {
          conflictKeys.add(a.key);
          conflictKeys.add(b.key);
          conflicts.push({
            id: `${day}-${a.key}-${b.key}`,
            dayOfWeek: day,
            courseA: a.course.name,
            courseB: b.course.name,
            timeLabel: `${a.slot.startTime}-${a.slot.endTime} / ${b.slot.startTime}-${b.slot.endTime}`,
          });
        }
      }
    }

    const positioned: PositionedSlot[] = [];
    let idx = 0;
    while (idx < items.length) {
      const cluster = [items[idx]];
      let clusterEnd = items[idx].endMin;
      let cursor = idx + 1;

      while (cursor < items.length && items[cursor].startMin < clusterEnd) {
        cluster.push(items[cursor]);
        clusterEnd = Math.max(clusterEnd, items[cursor].endMin);
        cursor += 1;
      }

      const colEnds: number[] = [];
      const assigned: Array<{ item: (typeof items)[number]; colIndex: number }> =
        [];

      for (const item of cluster) {
        let placedCol = -1;
        for (let c = 0; c < colEnds.length; c++) {
          if (colEnds[c] <= item.startMin) {
            placedCol = c;
            colEnds[c] = item.endMin;
            break;
          }
        }
        if (placedCol === -1) {
          placedCol = colEnds.length;
          colEnds.push(item.endMin);
        }
        assigned.push({ item, colIndex: placedCol });
      }

      const colCount = Math.max(1, colEnds.length);
      for (const entry of assigned) {
        positioned.push({
          ...entry.item,
          hasConflict: conflictKeys.has(entry.item.key),
          colIndex: entry.colIndex,
          colCount,
        });
      }

      idx = cursor;
    }

    positionedByDay.set(day, positioned);
  }

  return { positionedByDay, conflicts, startHour, endHour, visibleDays };
}

/* ============================================================================
 * Block Quick Actions Popover (Portaled, Dense Frosted Surface, z-50)
 * ========================================================================== */

interface BlockQuickMenuProps {
  block: StudyBlock;
  subjectName: string;
  onToggleComplete: () => void;
  onPinToday: () => void;
  onToggleOverdue: () => void;
  onMoveToDay: (dayOfWeek: number) => void;
  onStartFocus: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

interface MenuCoords {
  top: number;
  left: number;
  openUpward: boolean;
}

function BlockQuickMenu({
  block,
  subjectName,
  onToggleComplete,
  onPinToday,
  onToggleOverdue,
  onMoveToDay,
  onStartFocus,
  onEdit,
  onDelete,
}: BlockQuickMenuProps) {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const computeCoords = useCallback((): MenuCoords | null => {
    const trigger = triggerRef.current;
    if (!trigger) return null;
    const rect = trigger.getBoundingClientRect();
    const menuWidth = 248;
    const estimatedHeight = 328;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward =
      spaceBelow < estimatedHeight && rect.top > estimatedHeight * 0.7;

    const rawLeft = rect.right - menuWidth;
    const left = Math.max(
      12,
      Math.min(rawLeft, window.innerWidth - menuWidth - 12)
    );

    return {
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      left,
      openUpward,
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleReposition = () => {
      const next = computeCoords();
      if (next) setCoords(next);
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, computeCoords]);

  const handleToggleOpen = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const next = computeCoords();
    if (next) {
      setCoords(next);
      setOpen(true);
    }
  };

  const runAndClose = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <div className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggleOpen}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Ações para bloco de ${subjectName}`}
        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-transparent text-[var(--text-secondary)] transition-colors hover:border-[#E4E6EF] hover:bg-slate-900/[0.06] hover:text-[var(--text-primary)] dark:hover:border-white/[0.10] dark:hover:bg-white/[0.08]"
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </button>

      {isClient &&
        open &&
        coords &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Menu do bloco de ${subjectName}`}
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: 248,
              transform: coords.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-50 rounded-2xl border border-[#E4E6EF] bg-white/95 p-1.5 shadow-xl backdrop-blur-xl dark:border-white/[0.10] dark:bg-[#0B0D14]/95"
          >
            {/* 1. Toggle complete */}
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onToggleComplete)}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08]"
            >
              <Check className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
              <span>
                {block.completed ? "Desmarcar concluído" : "Marcar concluído"}
              </span>
            </button>

            {/* 2. Pin for today */}
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onPinToday)}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08]"
            >
              <Pin className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
              <span>
                {block.pinnedForToday ? "Remover destaque" : "Destacar para hoje"}
              </span>
            </button>

            {/* 3. Toggle overdue */}
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onToggleOverdue)}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08]"
            >
              <AlertCircle
                className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400"
                aria-hidden="true"
              />
              <span>
                {block.overdue ? "Remover atraso" : "Marcar como atrasado"}
              </span>
            </button>

            <div className="my-1.5 h-px bg-[#E4E6EF] dark:bg-white/[0.08]" />

            {/* 4. Move to weekday mini-pills */}
            <div className="px-2.5 py-1.5">
              <p className="mb-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                Mover para...
              </p>
              <div className="grid grid-cols-7 gap-1">
                {WEEKDAY_SHORT.map((label, dayIdx) => {
                  const isCurrent = block.dayOfWeek === dayIdx;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => runAndClose(() => onMoveToDay(dayIdx))}
                      aria-label={`Mover para ${WEEKDAY_FULL[dayIdx]}`}
                      aria-pressed={isCurrent}
                      className={[
                        "rounded-lg border py-1 text-center text-[10px] font-medium transition-colors",
                        isCurrent
                          ? ELEVATED_SELECTED_CLASS
                          : "border-transparent text-[var(--text-secondary)] hover:bg-slate-900/[0.06] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.08]",
                      ].join(" ")}
                    >
                      {label.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="my-1.5 h-px bg-[#E4E6EF] dark:bg-white/[0.08]" />

            {/* 5. Estudar agora */}
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onStartFocus)}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08]"
            >
              <Play className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
              <span>Estudar agora</span>
            </button>

            {/* 6. Editar */}
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onEdit)}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08]"
            >
              <Pencil className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
              <span>Editar</span>
            </button>

            {/* 7. Excluir */}
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onDelete)}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Excluir</span>
            </button>
          </div>,
          document.body
        )}
    </div>
  );
}

/* ============================================================================
 * Modal Form 1: Add / Edit Study Block
 * ========================================================================== */

interface BlockModalFormProps {
  initialBlock: StudyBlock | null;
  defaultDayOfWeek: number;
  subjects: Subject[];
  onSave: (payload: Omit<StudyBlock, "id" | "completed" | "completedAt">) => void;
  onGoToSubjects: () => void;
}

function BlockModalForm({
  initialBlock,
  defaultDayOfWeek,
  subjects,
  onSave,
  onGoToSubjects,
}: BlockModalFormProps) {
  const [dayOfWeek, setDayOfWeek] = useState(
    String(initialBlock ? initialBlock.dayOfWeek : defaultDayOfWeek)
  );
  const [subjectId, setSubjectId] = useState(
    initialBlock?.subjectId ?? subjects[0]?.id ?? ""
  );
  const [type, setType] = useState<StudyBlockType>(
    initialBlock?.type ?? "teoria"
  );
  const [durationInput, setDurationInput] = useState(
    String(initialBlock?.durationMin ?? 50)
  );
  const [topic, setTopic] = useState(initialBlock?.topic ?? "");
  const [errors, setErrors] = useState<{
    subjectId?: string;
    duration?: string;
    topic?: string;
  }>({});

  const dayOptions: GlassSelectOption[] = useMemo(
    () =>
      WEEKDAY_FULL.map((label, idx) => ({
        value: String(idx),
        label,
      })),
    []
  );

  const subjectOptions: GlassSelectOption[] = useMemo(
    () =>
      subjects.map((subject) => ({
        value: subject.id,
        label: subject.name,
        colorHex: subject.color,
      })),
    [subjects]
  );

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: typeof errors = {};

    if (!subjectId || !subjects.some((s) => s.id === subjectId)) {
      nextErrors.subjectId = "Selecione uma matéria para o bloco.";
    }

    const parsedDuration = Number(durationInput);
    if (
      !Number.isInteger(parsedDuration) ||
      parsedDuration < 5 ||
      parsedDuration > 360
    ) {
      nextErrors.duration = "Informe uma duração entre 5 e 360 minutos.";
    }

    const cleanTopic = topic.trim();
    if (cleanTopic.length > 120) {
      nextErrors.topic = "Use no máximo 120 caracteres para o tópico.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      dayOfWeek: Number(dayOfWeek),
      subjectId,
      type,
      durationMin: parsedDuration,
      topic: cleanTopic || undefined,
    });
  };

  return (
    <form
      id={BLOCK_FORM_ID}
      onSubmit={handleSubmit}
      noValidate
      className="space-y-4"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="block-day-select"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Dia da semana
          </label>
          <GlassSelect
            id="block-day-select"
            value={dayOfWeek}
            onChange={setDayOfWeek}
            options={dayOptions}
            aria-label="Dia da semana"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="block-subject-select"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Matéria
          </label>
          {subjects.length > 0 ? (
            <GlassSelect
              id="block-subject-select"
              value={subjectId}
              onChange={(val) => {
                setSubjectId(val);
                if (errors.subjectId) {
                  setErrors((prev) => ({ ...prev, subjectId: undefined }));
                }
              }}
              options={subjectOptions}
              placeholder="Escolha a matéria"
              aria-label="Matéria"
            />
          ) : (
            <div className="cs-subcard rounded-xl px-3 py-2 text-xs text-[var(--text-secondary)]">
              Nenhuma matéria cadastrada.{" "}
              <button
                type="button"
                onClick={onGoToSubjects}
                className="font-medium text-[var(--text-primary)] underline underline-offset-2"
              >
                Criar matéria
              </button>
            </div>
          )}
          {errors.subjectId && (
            <p
              role="alert"
              className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.subjectId}</span>
            </p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-[var(--text-primary)]">
          Tipo de estudo
        </span>
        <div
          className="grid grid-cols-3 gap-2"
          role="radiogroup"
          aria-label="Tipo de estudo"
        >
          {BLOCK_TYPES.map((option) => {
            const isSelected = type === option;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setType(option)}
                className={[
                  "rounded-full border px-3 py-2 text-sm font-medium transition-colors",
                  isSelected
                    ? ELEVATED_SELECTED_CLASS
                    : "border-[#E4E6EF] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:border-white/[0.08]",
                ].join(" ")}
              >
                {STUDY_BLOCK_TYPE_LABELS[option]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="block-duration-input"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Duração (minutos)
        </label>
        <input
          id="block-duration-input"
          type="number"
          inputMode="numeric"
          value={durationInput}
          onChange={(e) => {
            setDurationInput(e.target.value);
            if (errors.duration) {
              setErrors((prev) => ({ ...prev, duration: undefined }));
            }
          }}
          placeholder="50"
          className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm tabular-nums"
        />
        <div className="flex flex-wrap items-center gap-1.5">
          {DURATION_PRESETS.map((preset) => {
            const active = Number(durationInput) === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setDurationInput(String(preset));
                  if (errors.duration) {
                    setErrors((prev) => ({ ...prev, duration: undefined }));
                  }
                }}
                className={[
                  "rounded-full border px-3 py-1 text-xs font-medium tabular-nums transition-colors",
                  active
                    ? ELEVATED_SELECTED_CLASS
                    : "border-[#E4E6EF] text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:border-white/[0.08]",
                ].join(" ")}
              >
                {preset} min
              </button>
            );
          })}
        </div>
        {errors.duration && (
          <p
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.duration}</span>
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="block-topic-input"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Tópico{" "}
          <span className="font-normal text-[var(--text-muted)]">(opcional)</span>
        </label>
        <input
          id="block-topic-input"
          type="text"
          value={topic}
          onChange={(e) => {
            setTopic(e.target.value);
            if (errors.topic) {
              setErrors((prev) => ({ ...prev, topic: undefined }));
            }
          }}
          placeholder="Ex.: Integrais duplas em coordenadas polares"
          className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm"
        />
        {errors.topic && (
          <p
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.topic}</span>
          </p>
        )}
      </div>
    </form>
  );
}

/* ============================================================================
 * Modal Form 2: Add / Edit Class Discipline (with Multi-Day Batch Selector)
 * ========================================================================== */

interface TimeGroupDraft {
  id: string;
  days: number[];
  startTime: string;
  endTime: string;
}

function buildInitialTimeGroups(course: ClassCourse | null): TimeGroupDraft[] {
  if (!course || course.slots.length === 0) {
    return [
      {
        id: "grp-1",
        days: [0, 2],
        startTime: "14:00",
        endTime: "16:00",
      },
    ];
  }

  const map = new Map<string, TimeGroupDraft>();
  let idx = 1;
  for (const slot of course.slots) {
    const key = `${slot.startTime}|${slot.endTime}`;
    const existing = map.get(key);
    if (existing) {
      if (!existing.days.includes(slot.dayOfWeek)) {
        existing.days.push(slot.dayOfWeek);
        existing.days.sort((a, b) => a - b);
      }
    } else {
      map.set(key, {
        id: `grp-${idx++}`,
        days: [slot.dayOfWeek],
        startTime: slot.startTime,
        endTime: slot.endTime,
      });
    }
  }
  return Array.from(map.values());
}

interface CourseModalFormProps {
  initialCourse: ClassCourse | null;
  onSave: (payload: Omit<ClassCourse, "id">) => void;
}

function CourseModalForm({ initialCourse, onSave }: CourseModalFormProps) {
  const [name, setName] = useState(initialCourse?.name ?? "");
  const [professor, setProfessor] = useState(initialCourse?.professor ?? "");
  const [room, setRoom] = useState(initialCourse?.room ?? "");
  const [color, setColor] = useState(
    initialCourse?.color ?? SUBJECT_COLORS[1].hex
  );
  const [groups, setGroups] = useState<TimeGroupDraft[]>(() =>
    buildInitialTimeGroups(initialCourse)
  );
  const [errors, setErrors] = useState<{
    name?: string;
    groupErrors?: Record<string, string>;
  }>({});

  const groupCounterRef = useRef(groups.length + 1);

  const clearGroupError = (groupId: string) => {
    setErrors((prev) => {
      if (!prev.groupErrors?.[groupId]) return prev;
      const nextMap = { ...prev.groupErrors };
      delete nextMap[groupId];
      return {
        ...prev,
        groupErrors: Object.keys(nextMap).length > 0 ? nextMap : undefined,
      };
    });
  };

  const toggleGroupDay = (groupId: string, dayIdx: number) => {
    setGroups((prev) =>
      prev.map((group) => {
        if (group.id !== groupId) return group;
        const exists = group.days.includes(dayIdx);
        const nextDays = exists
          ? group.days.filter((d) => d !== dayIdx)
          : [...group.days, dayIdx].sort((a, b) => a - b);
        return { ...group, days: nextDays };
      })
    );
    clearGroupError(groupId);
  };

  const updateGroupTime = (
    groupId: string,
    field: "startTime" | "endTime",
    value: string
  ) => {
    setGroups((prev) =>
      prev.map((group) =>
        group.id === groupId ? { ...group, [field]: value } : group
      )
    );
    clearGroupError(groupId);
  };

  const addTimeGroup = () => {
    const usedDays = new Set(groups.flatMap((g) => g.days));
    const suggestedDay =
      [0, 1, 2, 3, 4, 5, 6].find((d) => !usedDays.has(d)) ?? 4;
    const nextId = `grp-${groupCounterRef.current++}`;
    setGroups((prev) => [
      ...prev,
      {
        id: nextId,
        days: [suggestedDay],
        startTime: "10:00",
        endTime: "12:00",
      },
    ]);
  };

  const removeTimeGroup = (groupId: string) => {
    if (groups.length <= 1) return;
    setGroups((prev) => prev.filter((g) => g.id !== groupId));
    clearGroupError(groupId);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: {
      name?: string;
      groupErrors?: Record<string, string>;
    } = {};

    const cleanName = name.trim();
    if (!cleanName) {
      nextErrors.name = "Informe o nome da disciplina.";
    } else if (cleanName.length > 80) {
      nextErrors.name = "Use no máximo 80 caracteres.";
    }

    const groupErrors: Record<string, string> = {};
    const expandedSlots: Array<{
      groupId: string;
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      startMin: number;
      endMin: number;
    }> = [];

    for (const group of groups) {
      if (group.days.length === 0) {
        groupErrors[group.id] = "Selecione ao menos um dia da semana.";
        continue;
      }

      const startMin = parseTimeToMinutes(group.startTime);
      const endMin = parseTimeToMinutes(group.endTime);

      if (startMin === null || endMin === null) {
        groupErrors[group.id] = "Informe horários válidos de início e fim.";
        continue;
      }

      if (startMin >= endMin) {
        groupErrors[group.id] =
          "O horário de início deve ser anterior ao término.";
        continue;
      }

      for (const dayOfWeek of group.days) {
        expandedSlots.push({
          groupId: group.id,
          dayOfWeek,
          startTime: group.startTime,
          endTime: group.endTime,
          startMin,
          endMin,
        });
      }
    }

    // Check internal overlaps across groups on the same day
    for (let i = 0; i < expandedSlots.length; i++) {
      for (let j = i + 1; j < expandedSlots.length; j++) {
        const a = expandedSlots[i];
        const b = expandedSlots[j];
        if (
          a.dayOfWeek === b.dayOfWeek &&
          a.startMin < b.endMin &&
          b.startMin < a.endMin
        ) {
          groupErrors[b.groupId] = `Sobreposição detectada na ${WEEKDAY_FULL[b.dayOfWeek]} com outro grupo de horário.`;
        }
      }
    }

    if (Object.keys(groupErrors).length > 0) {
      nextErrors.groupErrors = groupErrors;
    }

    if (nextErrors.name || nextErrors.groupErrors) {
      setErrors(nextErrors);
      return;
    }

    const sortedSlots: ClassSlot[] = expandedSlots
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startMin - b.startMin)
      .map((item) => ({
        dayOfWeek: item.dayOfWeek,
        startTime: item.startTime,
        endTime: item.endTime,
      }));

    onSave({
      name: cleanName,
      professor: professor.trim(),
      room: room.trim(),
      color,
      slots: sortedSlots,
    });
  };

  return (
    <form
      id={COURSE_FORM_ID}
      onSubmit={handleSubmit}
      noValidate
      className="space-y-4"
    >
      <div className="space-y-1.5">
        <label
          htmlFor="course-name-input"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Nome da disciplina
        </label>
        <input
          id="course-name-input"
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
          }}
          placeholder="Ex.: Cálculo II"
          className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm"
        />
        {errors.name && (
          <p
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.name}</span>
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="course-professor-input"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Professor(a)
          </label>
          <input
            id="course-professor-input"
            type="text"
            value={professor}
            onChange={(e) => setProfessor(e.target.value)}
            placeholder="Ex.: Prof. Henrique Nogueira"
            className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="course-room-input"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Sala / Local
          </label>
          <input
            id="course-room-input"
            type="text"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            placeholder="Ex.: Bloco B · Sala 204"
            className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
        </div>
      </div>

      {/* Color Picker */}
      <div className="space-y-2">
        <span className="block text-sm font-medium text-[var(--text-primary)]">
          Cor na grade
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {SUBJECT_COLORS.map((swatch) => {
            const isSelected = color === swatch.hex;
            return (
              <button
                key={swatch.id}
                type="button"
                onClick={() => setColor(swatch.hex)}
                aria-label={`Cor ${swatch.label}`}
                aria-pressed={isSelected}
                className={[
                  "inline-flex h-8 w-8 items-center justify-center rounded-full border transition-transform",
                  isSelected
                    ? "scale-105 border-slate-900 dark:border-white"
                    : "border-[#E4E6EF] hover:scale-105 dark:border-white/[0.14]",
                ].join(" ")}
              >
                <span
                  className="h-5 w-5 rounded-full"
                  style={{ backgroundColor: swatch.hex }}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Multi-Day Batch Time Groups */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="block text-sm font-medium text-[var(--text-primary)]">
              Dias e horários
            </span>
            <p className="text-xs text-[var(--text-muted)]">
              Marque vários dias ao mesmo tempo para aplicar o mesmo horário.
            </p>
          </div>
          <button
            type="button"
            onClick={addTimeGroup}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E4E6EF] bg-slate-900/[0.04] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-slate-900/[0.09] dark:border-white/[0.10] dark:bg-white/[0.05] dark:hover:bg-white/[0.10]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Outro horário</span>
          </button>
        </div>

        <div className="space-y-3">
          {groups.map((group, groupIdx) => {
            const groupError = errors.groupErrors?.[group.id];
            return (
              <div
                key={group.id}
                className="cs-subcard space-y-3 rounded-2xl p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Grupo {groupIdx + 1}
                    {group.days.length > 0 && (
                      <span className="ml-1.5 text-[var(--text-muted)] tabular-nums">
                        · {group.days.map((d) => WEEKDAY_SHORT[d]).join(", ")}
                      </span>
                    )}
                  </span>

                  {groups.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeTimeGroup(group.id)}
                      aria-label={`Remover grupo de horário ${groupIdx + 1}`}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Remover</span>
                    </button>
                  )}
                </div>

                {/* Multi-day checkboxes/pills */}
                <div
                  role="group"
                  aria-label={`Dias da semana do grupo ${groupIdx + 1}`}
                  className="grid grid-cols-7 gap-1.5"
                >
                  {WEEKDAY_SHORT.map((dayLabel, dayIdx) => {
                    const checked = group.days.includes(dayIdx);
                    return (
                      <button
                        key={dayLabel}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => toggleGroupDay(group.id, dayIdx)}
                        className={[
                          "flex flex-col items-center justify-center rounded-xl border py-2 text-xs font-medium transition-colors",
                          checked
                            ? ELEVATED_SELECTED_CLASS
                            : "border-[#E4E6EF] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:border-white/[0.08]",
                        ].join(" ")}
                      >
                        <span>{dayLabel}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Start & End time */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor={`group-start-${group.id}`}
                      className="block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Início
                    </label>
                    <input
                      id={`group-start-${group.id}`}
                      type="time"
                      value={group.startTime}
                      onChange={(e) =>
                        updateGroupTime(group.id, "startTime", e.target.value)
                      }
                      className="cs-input w-full rounded-xl px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={`group-end-${group.id}`}
                      className="block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Fim
                    </label>
                    <input
                      id={`group-end-${group.id}`}
                      type="time"
                      value={group.endTime}
                      onChange={(e) =>
                        updateGroupTime(group.id, "endTime", e.target.value)
                      }
                      className="cs-input w-full rounded-xl px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                </div>

                {groupError && (
                  <p
                    role="alert"
                    className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
                  >
                    <AlertCircle
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{groupError}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </form>
  );
}

/* ============================================================================
 * Main Component: ScheduleModule
 * ========================================================================== */

export function ScheduleModule() {
  const {
    state,
    todayKey,
    todayWeekday,
    setActiveModule,
    openSettings,
    launchFocusSession,
    addStudyBlock,
    updateStudyBlock,
    toggleStudyBlock,
    pinBlockForToday,
    toggleBlockOverdue,
    moveBlockToDay,
    deleteStudyBlock,
    generateStudyGrid,
    completeReview,
    addClassCourse,
    updateClassCourse,
    deleteClassCourse,
  } = useStudy();

  const todayDate = useMemo(() => parseDateKey(todayKey), [todayKey]);

  const [activeTab, setActiveTab] = useState<ScheduleTab>("week");
  const [selectedDayFilter, setSelectedDayFilter] = useState<"all" | number>(
    "all"
  );
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Monthly calendar state
  const [viewYear, setViewYear] = useState<number>(() =>
    todayDate.getFullYear()
  );
  const [viewMonth, setViewMonth] = useState<number>(() =>
    todayDate.getMonth()
  );
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [reviewFeedback, setReviewFeedback] = useState<string | null>(null);

  // Study block modal state
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<StudyBlock | null>(null);
  const [defaultModalDay, setDefaultModalDay] = useState<number>(todayWeekday);

  // Class course modal state
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<ClassCourse | null>(null);

  const subjectById = useMemo(() => {
    const map = new Map<string, Subject>();
    for (const s of state.subjects) {
      map.set(s.id, s);
    }
    return map;
  }, [state.subjects]);

  // Effective weight + upcoming exam bonus (+2 Prova) per subject
  const subjectExamBonusSet = useMemo(() => {
    const set = new Set<string>();
    for (const subject of state.subjects) {
      const { hasUpcomingExam } = computeSubjectEffectiveWeight(
        subject,
        todayKey
      );
      if (hasUpcomingExam) {
        set.add(subject.id);
      }
    }
    return set;
  }, [state.subjects, todayKey]);

  // Study blocks grouped by weekday
  const blocksByDay = useMemo(() => {
    const map = new Map<number, StudyBlock[]>();
    for (let d = 0; d < 7; d++) {
      map.set(d, []);
    }
    for (const block of state.studyBlocks) {
      const day = Math.max(0, Math.min(6, block.dayOfWeek));
      map.get(day)?.push(block);
    }
    return map;
  }, [state.studyBlocks]);

  const visibleWeekdays = useMemo(() => {
    if (selectedDayFilter === "all") return [0, 1, 2, 3, 4, 5, 6];
    return [selectedDayFilter];
  }, [selectedDayFilter]);

  // Monthly calendar data (exams, spaced reviews, calendar cells)
  const allExams = useMemo<EnrichedExam[]>(() => {
    const list: EnrichedExam[] = [];
    for (const subject of state.subjects) {
      for (const exam of subject.exams) {
        list.push({ exam, subject });
      }
    }
    return list.sort((a, b) => a.exam.date.localeCompare(b.exam.date));
  }, [state.subjects]);

  const examsByDate = useMemo(() => {
    const map = new Map<string, EnrichedExam[]>();
    for (const item of allExams) {
      const existing = map.get(item.exam.date) ?? [];
      existing.push(item);
      map.set(item.exam.date, existing);
    }
    return map;
  }, [allExams]);

  const reviewsByDate = useMemo(() => {
    const map = new Map<string, ReviewItem[]>();
    for (const review of state.reviews) {
      const existing = map.get(review.dueDate) ?? [];
      existing.push(review);
      map.set(review.dueDate, existing);
    }
    return map;
  }, [state.reviews]);

  const calendarCells = useMemo(
    () => buildMonthCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const monthKeyPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-`;

  const monthExamCount = useMemo(
    () => allExams.filter((item) => item.exam.date.startsWith(monthKeyPrefix)).length,
    [allExams, monthKeyPrefix]
  );

  const monthReviewCount = useMemo(
    () => state.reviews.filter((r) => r.dueDate.startsWith(monthKeyPrefix)).length,
    [state.reviews, monthKeyPrefix]
  );

  const selectedDateObj = useMemo(
    () => parseDateKey(selectedDateKey),
    [selectedDateKey]
  );
  const selectedWeekday = useMemo(
    () => getMondayWeekdayIndex(selectedDateObj),
    [selectedDateObj]
  );
  const selectedDayExams = useMemo(
    () => examsByDate.get(selectedDateKey) ?? [],
    [examsByDate, selectedDateKey]
  );
  const selectedDayReviews = useMemo(
    () => reviewsByDate.get(selectedDateKey) ?? [],
    [reviewsByDate, selectedDateKey]
  );
  const selectedDayBlocks = useMemo(
    () => blocksByDay.get(selectedWeekday) ?? [],
    [blocksByDay, selectedWeekday]
  );

  // Timetable computation
  const timetable = useMemo(
    () => computeTimetableLayout(state.classCourses),
    [state.classCourses]
  );

  const hourTicks = useMemo(() => {
    const list: number[] = [];
    for (let h = timetable.startHour; h < timetable.endHour; h++) {
      list.push(h);
    }
    return list;
  }, [timetable.startHour, timetable.endHour]);

  const totalWeeklyClassMinutes = useMemo(() => {
    let sum = 0;
    for (const course of state.classCourses) {
      for (const slot of course.slots) {
        const start = parseTimeToMinutes(slot.startTime);
        const end = parseTimeToMinutes(slot.endTime);
        if (start !== null && end !== null && end > start) {
          sum += end - start;
        }
      }
    }
    return sum;
  }, [state.classCourses]);

  // Handlers
  const handleGenerateStudyGrid = () => {
    const { generatedCount, preservedCompletedCount } = generateStudyGrid();
    setStatusBanner(
      `Grade atualizada: ${generatedCount} ${generatedCount === 1 ? "bloco gerado" : "blocos gerados"} · ${preservedCompletedCount} ${preservedCompletedCount === 1 ? "concluído preservado" : "concluídos preservados"}`
    );
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToToday = () => {
    setViewYear(todayDate.getFullYear());
    setViewMonth(todayDate.getMonth());
    setSelectedDateKey(todayKey);
  };

  const handleSelectCalendarCell = (cell: CalendarCell) => {
    setSelectedDateKey(cell.dateKey);
    if (!cell.inCurrentMonth) {
      setViewYear(cell.date.getFullYear());
      setViewMonth(cell.date.getMonth());
    }
  };

  const handleCompleteReviewFromMonth = (review: ReviewItem) => {
    completeReview(review.id);
    setReviewFeedback(
      `Revisão "${review.topic}" concluída e avançada para o próximo ciclo.`
    );
  };

  const openAddBlockModal = (day: number = todayWeekday) => {
    setEditingBlock(null);
    setDefaultModalDay(day);
    setBlockModalOpen(true);
  };

  const openEditBlockModal = (block: StudyBlock) => {
    setEditingBlock(block);
    setDefaultModalDay(block.dayOfWeek);
    setBlockModalOpen(true);
  };

  const handleSaveBlock = (
    payload: Omit<StudyBlock, "id" | "completed" | "completedAt">
  ) => {
    if (editingBlock) {
      updateStudyBlock(editingBlock.id, payload);
    } else {
      addStudyBlock(payload);
    }
    setBlockModalOpen(false);
    setEditingBlock(null);
  };

  const openAddCourseModal = () => {
    setEditingCourse(null);
    setCourseModalOpen(true);
  };

  const openEditCourseModal = (course: ClassCourse) => {
    setEditingCourse(course);
    setCourseModalOpen(true);
  };

  const handleSaveCourse = (payload: Omit<ClassCourse, "id">) => {
    if (editingCourse) {
      updateClassCourse(editingCourse.id, payload);
    } else {
      addClassCourse(payload);
    }
    setCourseModalOpen(false);
    setEditingCourse(null);
  };

  return (
    <div className="space-y-6">
      {/* Header + 3-View Switcher */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Cronograma
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Grade semanal automática por dificuldade, visão mensal de entregas e grade fixa de aulas.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Visualizações do cronograma"
          className="inline-flex shrink-0 self-start rounded-full border border-[#E4E6EF] bg-slate-900/[0.03] p-1 dark:border-white/[0.10] dark:bg-white/[0.03] sm:self-auto"
        >
          {TAB_ITEMS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={[
                  "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors sm:px-4",
                  isActive
                    ? ELEVATED_SELECTED_CLASS
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                ].join(" ")}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* ====================================================================
       * Sub-tab 1: Semana
       * ================================================================== */}
      {activeTab === "week" && (
        <div className="space-y-5">
          {/* Action Buttons Row */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleGenerateStudyGrid}
              disabled={state.subjects.length === 0}
              className="inline-flex items-center gap-2 rounded-full bg-[#B8FF00] px-4 py-2 text-sm font-semibold text-[#09090B] shadow-none transition-colors hover:bg-[#c5ff29] active:scale-[0.99] disabled:bg-slate-900/[0.08] disabled:text-slate-400 disabled:hover:bg-slate-900/[0.08] dark:disabled:bg-white/[0.08] dark:disabled:text-zinc-500 dark:disabled:hover:bg-white/[0.08] disabled:cursor-not-allowed"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Gerar grade de estudos</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openAddBlockModal(
                  selectedDayFilter === "all" ? todayWeekday : selectedDayFilter
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-slate-900/[0.03] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-slate-900/[0.08] dark:border-white/[0.12] dark:bg-white/[0.04] dark:hover:bg-white/[0.09]"
            >
              <Plus className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
              <span>Novo bloco</span>
            </button>

            <button
              type="button"
              onClick={() => openSettings("rotina")}
              className="inline-flex items-center gap-2 rounded-full border border-[#E4E6EF] bg-slate-900/[0.03] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-slate-900/[0.08] hover:text-[var(--text-primary)] dark:border-white/[0.12] dark:bg-white/[0.04] dark:hover:bg-white/[0.09]"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Disponibilidade</span>
            </button>
          </div>

          {/* Inline Status Feedback Banner */}
          {statusBanner && (
            <div
              role="status"
              aria-live="polite"
              className="cs-subcard flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-sm text-[var(--text-primary)]"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]"
                  aria-hidden="true"
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span className="tabular-nums font-medium">{statusBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                aria-label="Fechar aviso"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-slate-900/[0.06] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.08]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* 1 Single Clean Weekday Filter Row */}
          <div
            role="group"
            aria-label="Filtrar blocos por dia da semana"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              aria-pressed={selectedDayFilter === "all"}
              onClick={() => setSelectedDayFilter("all")}
              className={[
                "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                selectedDayFilter === "all"
                  ? ELEVATED_SELECTED_CLASS
                  : "border-[#E4E6EF] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:border-white/[0.10]",
              ].join(" ")}
            >
              <span>Todos</span>
              <span className="tabular-nums text-[var(--text-muted)]">
                {state.studyBlocks.length}
              </span>
            </button>

            {WEEKDAY_SHORT.map((label, dayIdx) => {
              const count = blocksByDay.get(dayIdx)?.length ?? 0;
              const isSelected = selectedDayFilter === dayIdx;
              const isToday = dayIdx === todayWeekday;
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedDayFilter(dayIdx)}
                  className={[
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                    isSelected
                      ? ELEVATED_SELECTED_CLASS
                      : "border-[#E4E6EF] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:border-white/[0.10]",
                  ].join(" ")}
                >
                  <span>{label}</span>
                  {isToday && (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-[var(--accent-lime-fill)]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="tabular-nums text-[var(--text-muted)]">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Weekday Cards Grid */}
          <div className="space-y-4">
            {visibleWeekdays.map((dayIdx) => {
              const dayBlocks = blocksByDay.get(dayIdx) ?? [];
              const isToday = dayIdx === todayWeekday;
              const isActiveDay = state.profile.activeDays[dayIdx];
              const goalMin = isActiveDay
                ? Math.round((state.profile.dailyGoalHours[dayIdx] ?? 0) * 60)
                : 0;
              const plannedMin = dayBlocks.reduce(
                (acc, b) => acc + b.durationMin,
                0
              );
              const doneCount = dayBlocks.filter((b) => b.completed).length;

              return (
                <GlassCard key={dayIdx} padding="md" className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
                        {WEEKDAY_FULL[dayIdx]}
                      </h2>

                      {isToday && (
                        <span className="inline-flex items-center rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-2.5 py-0.5 text-[11px] font-medium text-slate-950 dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white">
                          Hoje
                        </span>
                      )}

                      {!isActiveDay && (
                        <span className="inline-flex items-center rounded-full border border-[#E4E6EF] px-2.5 py-0.5 text-[11px] text-[var(--text-muted)] dark:border-white/[0.08]">
                          Dia de descanso
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <div className="flex items-center gap-2 text-[var(--text-secondary)] tabular-nums">
                        <span>
                          Meta:{" "}
                          <strong className="font-medium text-[var(--text-primary)]">
                            {formatMinutesAsHours(goalMin)}
                          </strong>
                        </span>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span>
                          Planejado:{" "}
                          <strong className="font-medium text-[var(--text-primary)]">
                            {formatMinutesAsHours(plannedMin)}
                          </strong>
                        </span>
                        {dayBlocks.length > 0 && (
                          <>
                            <span className="text-[var(--text-muted)]">·</span>
                            <span>
                              {doneCount}/{dayBlocks.length}
                            </span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => openAddBlockModal(dayIdx)}
                        aria-label={`Adicionar bloco em ${WEEKDAY_FULL[dayIdx]}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E4E6EF] text-[var(--text-secondary)] transition-colors hover:bg-slate-900/[0.06] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.08]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {dayBlocks.length === 0 ? (
                    <div className="cs-subcard flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs text-[var(--text-muted)]">
                      <span>Nenhum bloco agendado para {WEEKDAY_FULL[dayIdx].toLowerCase()}.</span>
                      <button
                        type="button"
                        onClick={() => openAddBlockModal(dayIdx)}
                        className="shrink-0 font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                      >
                        + Adicionar
                      </button>
                    </div>
                  ) : (
                    <ul className="space-y-2">
                      {dayBlocks.map((block) => {
                        const subject = subjectById.get(block.subjectId);
                        const subjectName = subject?.name ?? "Matéria removida";
                        const subjectColor = subject?.color ?? "#8B5CF6";
                        const hasExamBonus = subjectExamBonusSet.has(
                          block.subjectId
                        );

                        return (
                          <li
                            key={block.id}
                            className="cs-subcard flex items-start justify-between gap-3 rounded-2xl p-3.5 transition-colors hover:border-slate-900/[0.14] dark:hover:border-white/[0.14]"
                          >
                            <div className="flex min-w-0 flex-1 items-start gap-3">
                              <button
                                type="button"
                                onClick={() => toggleStudyBlock(block.id)}
                                aria-pressed={block.completed}
                                aria-label={
                                  block.completed
                                    ? `Desmarcar bloco de ${subjectName}`
                                    : `Concluir bloco de ${subjectName}`
                                }
                                className={[
                                  "mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                                  block.completed
                                    ? "border-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]"
                                    : "border-slate-900/[0.20] bg-transparent hover:border-slate-900/[0.40] dark:border-white/[0.20] dark:hover:border-white/[0.40]",
                                ].join(" ")}
                              >
                                {block.completed && (
                                  <Check
                                    className="h-3.5 w-3.5 stroke-[2.5]"
                                    aria-hidden="true"
                                  />
                                )}
                              </button>

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                  <span
                                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                                    style={{ backgroundColor: subjectColor }}
                                    aria-hidden="true"
                                  />
                                  <span
                                    className={[
                                      "truncate text-sm font-medium",
                                      block.completed
                                        ? "text-[var(--text-muted)] line-through"
                                        : "text-[var(--text-primary)]",
                                    ].join(" ")}
                                  >
                                    {subjectName}
                                  </span>

                                  <span className="inline-flex items-center rounded-full border border-[#E4E6EF] bg-slate-900/[0.04] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] dark:border-white/[0.09] dark:bg-white/[0.05]">
                                    {STUDY_BLOCK_TYPE_LABELS[block.type]}
                                  </span>

                                  <span className="tabular-nums text-xs text-[var(--text-muted)]">
                                    {block.durationMin} min
                                  </span>

                                  {block.pinnedForToday && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-2 py-0.5 text-[11px] font-medium text-slate-950 dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white">
                                      <Pin className="h-2.5 w-2.5" aria-hidden="true" />
                                      <span>Hoje</span>
                                    </span>
                                  )}

                                  {block.overdue && !block.completed && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/25 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-600 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-400">
                                      <AlertCircle
                                        className="h-2.5 w-2.5"
                                        aria-hidden="true"
                                      />
                                      <span>Atrasado</span>
                                    </span>
                                  )}

                                  {block.isSpacedReview && (
                                    <span className="inline-flex items-center rounded-full border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 text-[11px] font-medium text-violet-700 dark:border-violet-400/25 dark:bg-violet-400/10 dark:text-violet-300">
                                      Rev. 1/7/30d
                                    </span>
                                  )}

                                  {hasExamBonus && !block.completed && (
                                    <span
                                      aria-label="Matéria com avaliação nos próximos 7 dias (+2 de prioridade)"
                                      className="inline-flex items-center gap-1 rounded-full border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300"
                                    >
                                      <CalendarClock
                                        className="h-2.5 w-2.5"
                                        aria-hidden="true"
                                      />
                                      <span>+2 Prova</span>
                                    </span>
                                  )}
                                </div>

                                {block.topic && (
                                  <p
                                    className={[
                                      "mt-1 truncate text-xs",
                                      block.completed
                                        ? "text-[var(--text-muted)] line-through"
                                        : "text-[var(--text-secondary)]",
                                    ].join(" ")}
                                  >
                                    {block.topic}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Quick Action Menu (...) */}
                            <BlockQuickMenu
                              block={block}
                              subjectName={subjectName}
                              onToggleComplete={() => toggleStudyBlock(block.id)}
                              onPinToday={() => pinBlockForToday(block.id)}
                              onToggleOverdue={() => toggleBlockOverdue(block.id)}
                              onMoveToDay={(targetDay) =>
                                moveBlockToDay(block.id, targetDay)
                              }
                              onStartFocus={() =>
                                launchFocusSession({
                                  subjectId: block.subjectId,
                                  type: block.type,
                                  topic: block.topic,
                                  durationMin: block.durationMin,
                                  blockId: block.id,
                                })
                              }
                              onEdit={() => openEditBlockModal(block)}
                              onDelete={() => deleteStudyBlock(block.id)}
                            />
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </GlassCard>
              );
            })}
          </div>
        </div>
      )}

      {/* ====================================================================
       * Sub-tab 2: Mês (Interactive Monthly Calendar + Day Details Panel)
       * ================================================================== */}
      {activeTab === "month" && (
        <div className="space-y-5">
          {/* Header Action Row */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-slate-900/[0.04] px-3 py-1 font-medium text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.05]">
                <CalendarClock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span className="tabular-nums">
                  {monthExamCount}{" "}
                  {monthExamCount === 1 ? "avaliação no mês" : "avaliações no mês"}
                </span>
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-slate-900/[0.04] px-3 py-1 font-medium text-[var(--text-secondary)] dark:border-white/[0.10] dark:bg-white/[0.05]">
                <RotateCcw className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" aria-hidden="true" />
                <span className="tabular-nums">
                  {monthReviewCount}{" "}
                  {monthReviewCount === 1 ? "revisão no mês" : "revisões no mês"}
                </span>
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-slate-900/[0.04] px-3 py-1 font-medium text-[var(--text-secondary)] dark:border-white/[0.10] dark:bg-white/[0.05]">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="tabular-nums">
                  {state.studyBlocks.length}{" "}
                  {state.studyBlocks.length === 1 ? "bloco semanal" : "blocos semanais"}
                </span>
              </span>
            </div>

            <button
              type="button"
              onClick={() => openAddBlockModal(selectedWeekday)}
              className="inline-flex self-start items-center gap-1.5 rounded-full bg-[#B8FF00] px-4 py-2 text-sm font-semibold text-[#09090B] shadow-none transition-colors hover:bg-[#c5ff29] active:scale-[0.99] disabled:bg-slate-900/[0.08] disabled:text-slate-400 disabled:hover:bg-slate-900/[0.08] dark:disabled:bg-white/[0.08] dark:disabled:text-zinc-500 dark:disabled:hover:bg-white/[0.08] disabled:cursor-not-allowed sm:self-auto"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Novo bloco</span>
            </button>
          </div>

          {reviewFeedback && (
            <div
              role="status"
              aria-live="polite"
              className="cs-subcard flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-sm text-[var(--text-primary)]"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]"
                  aria-hidden="true"
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span className="font-medium">{reviewFeedback}</span>
              </div>
              <button
                type="button"
                onClick={() => setReviewFeedback(null)}
                aria-label="Fechar aviso"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-slate-900/[0.06] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.08]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Monthly Calendar + Day Details Split Layout */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
            {/* Left/Main: Interactive Monthly Calendar */}
            <GlassCard padding="md" className="space-y-4 lg:col-span-7 xl:col-span-8">
              {/* Month Navigation Header */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    aria-label="Mês anterior"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E6EF] bg-slate-900/[0.03] text-[var(--text-secondary)] transition-colors hover:bg-slate-900/[0.08] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.10]"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <h2 className="min-w-[164px] text-center font-display text-base font-semibold tracking-tight text-[var(--text-primary)] sm:text-lg">
                    {MONTH_FULL[viewMonth]} {viewYear}
                  </h2>

                  <button
                    type="button"
                    onClick={handleNextMonth}
                    aria-label="Próximo mês"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E6EF] bg-slate-900/[0.03] text-[var(--text-secondary)] transition-colors hover:bg-slate-900/[0.08] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.10]"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleJumpToToday}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-slate-900/[0.03] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-slate-900/[0.08] dark:border-white/[0.12] dark:bg-white/[0.04] dark:hover:bg-white/[0.09]"
                >
                  <span>Hoje</span>
                </button>
              </div>

              {/* Weekday Column Headers (Mon..Sun) */}
              <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                {WEEKDAY_SHORT.map((label) => (
                  <div
                    key={label}
                    className="py-1 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
                  >
                    {label}
                  </div>
                ))}
              </div>

              {/* 7-Column Calendar Cells */}
              <div
                role="region"
                aria-label={`Calendário de ${MONTH_FULL[viewMonth]} ${viewYear}`}
                className="grid grid-cols-7 gap-1.5 sm:gap-2"
              >
                {calendarCells.map((cell) => {
                  const isToday = cell.dateKey === todayKey;
                  const isSelected = cell.dateKey === selectedDateKey;
                  const cellBlocks = blocksByDay.get(cell.weekday) ?? [];
                  const cellReviews = reviewsByDate.get(cell.dateKey) ?? [];
                  const cellExams = examsByDate.get(cell.dateKey) ?? [];

                  const uniqueBlockColors: string[] = [];
                  for (const blk of cellBlocks) {
                    const color =
                      subjectById.get(blk.subjectId)?.color ?? "#8B5CF6";
                    if (!uniqueBlockColors.includes(color)) {
                      uniqueBlockColors.push(color);
                    }
                    if (uniqueBlockColors.length >= 4) break;
                  }

                  const summaryParts: string[] = [];
                  if (cellBlocks.length > 0) {
                    summaryParts.push(
                      `${cellBlocks.length} ${cellBlocks.length === 1 ? "bloco" : "blocos"}`
                    );
                  }
                  if (cellReviews.length > 0) {
                    summaryParts.push(
                      `${cellReviews.length} ${cellReviews.length === 1 ? "revisão" : "revisões"}`
                    );
                  }
                  if (cellExams.length > 0) {
                    summaryParts.push(
                      `${cellExams.length} ${cellExams.length === 1 ? "avaliação" : "avaliações"}`
                    );
                  }

                  const cellAriaLabel = `${cell.dayOfMonth} de ${MONTH_FULL[cell.date.getMonth()].toLowerCase()} de ${cell.date.getFullYear()}${
                    isToday ? " (hoje)" : ""
                  }${summaryParts.length > 0 ? `: ${summaryParts.join(", ")}` : ""}`;

                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => handleSelectCalendarCell(cell)}
                      aria-label={cellAriaLabel}
                      aria-pressed={isSelected}
                      className={[
                        "group flex min-h-[76px] flex-col justify-between rounded-2xl border p-1.5 text-left transition-colors sm:min-h-[92px] sm:p-2",
                        isSelected
                          ? ELEVATED_SELECTED_CLASS
                          : cell.inCurrentMonth
                            ? "border-[#E4E6EF]/80 bg-slate-900/[0.015] hover:border-slate-900/[0.16] hover:bg-slate-900/[0.04] dark:border-white/[0.07] dark:bg-white/[0.02] dark:hover:border-white/[0.16] dark:hover:bg-white/[0.05]"
                            : "border-transparent bg-transparent opacity-45 hover:opacity-75",
                      ].join(" ")}
                    >
                      {/* Day Number Row */}
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={[
                            "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-semibold tabular-nums",
                            isToday
                              ? "bg-slate-950 text-white dark:bg-white dark:text-[#09090B]"
                              : isSelected
                                ? "text-[var(--text-primary)]"
                                : "text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]",
                          ].join(" ")}
                        >
                          {cell.dayOfMonth}
                        </span>

                        {isToday && (
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-lime-fill)]"
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      {/* Event Indicators */}
                      <div className="mt-1 space-y-1">
                        {cellExams.length > 0 && (
                          <div className="flex items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
                              aria-hidden="true"
                            />
                            <span className="hidden truncate sm:inline">
                              {cellExams.length === 1
                                ? cellExams[0].exam.title
                                : `${cellExams.length} provas`}
                            </span>
                            <span className="tabular-nums sm:hidden">
                              {cellExams.length}
                            </span>
                          </div>
                        )}

                        {cellReviews.length > 0 && (
                          <div className="flex items-center gap-1 rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-medium text-violet-800 dark:bg-violet-400/15 dark:text-violet-300">
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-violet-500"
                              aria-hidden="true"
                            />
                            <span className="hidden truncate tabular-nums sm:inline">
                              {cellReviews.length} rev.
                            </span>
                            <span className="tabular-nums sm:hidden">
                              {cellReviews.length}
                            </span>
                          </div>
                        )}

                        {cellBlocks.length > 0 && (
                          <div className="flex items-center justify-between gap-1 pt-0.5">
                            <div className="flex items-center gap-0.5">
                              {uniqueBlockColors.map((hex) => (
                                <span
                                  key={hex}
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ backgroundColor: hex }}
                                  aria-hidden="true"
                                />
                              ))}
                            </div>
                            <span className="hidden text-[10px] font-medium tabular-nums text-[var(--text-muted)] sm:inline">
                              {cellBlocks.length}b
                            </span>
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Compact Legend */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#E4E6EF] pt-3 text-[11px] text-[var(--text-muted)] dark:border-white/[0.08]">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full bg-amber-500"
                    aria-hidden="true"
                  />
                  <span>Provas e trabalhos</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full bg-violet-500"
                    aria-hidden="true"
                  />
                  <span>Revisões espaçadas</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full bg-slate-400 dark:bg-white/40"
                    aria-hidden="true"
                  />
                  <span>Blocos de estudo do dia</span>
                </span>
              </div>
            </GlassCard>

            {/* Right / Below: Day Details Panel */}
            <GlassCard
              padding="md"
              className="space-y-5 lg:col-span-5 lg:sticky lg:top-6 xl:col-span-4"
            >
              {/* Selected Day Header */}
              <div className="flex items-start justify-between gap-3 border-b border-[#E4E6EF] pb-4 dark:border-white/[0.08]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Detalhes do dia
                    </span>
                    {selectedDateKey === todayKey && (
                      <span className="inline-flex items-center rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-2 py-0.5 text-[10px] font-semibold text-slate-950 dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white">
                        Hoje
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
                    {formatLongPtBrDate(selectedDateObj)} de {selectedDateObj.getFullYear()}
                  </h3>
                  <p className="mt-0.5 text-xs tabular-nums text-[var(--text-muted)]">
                    {selectedDayExams.length}{" "}
                    {selectedDayExams.length === 1 ? "avaliação" : "avaliações"} ·{" "}
                    {selectedDayReviews.length}{" "}
                    {selectedDayReviews.length === 1 ? "revisão" : "revisões"} ·{" "}
                    {selectedDayBlocks.length}{" "}
                    {selectedDayBlocks.length === 1 ? "bloco" : "blocos"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openAddBlockModal(selectedWeekday)}
                  aria-label={`Adicionar bloco em ${WEEKDAY_FULL[selectedWeekday]}`}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E4E6EF] text-[var(--text-secondary)] transition-colors hover:bg-slate-900/[0.06] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.08]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* 1. Provas e Trabalhos */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    <CalendarClock
                      className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400"
                      aria-hidden="true"
                    />
                    <span>Provas e Trabalhos</span>
                  </h4>
                  <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
                    {selectedDayExams.length}
                  </span>
                </div>

                {selectedDayExams.length === 0 ? (
                  <p className="cs-subcard rounded-2xl px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
                    Nenhuma avaliação agendada para esta data.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {selectedDayExams.map(({ exam, subject }) => (
                      <li
                        key={exam.id}
                        className="cs-subcard rounded-2xl p-3 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: subject.color }}
                              aria-hidden="true"
                            />
                            <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                              {exam.title}
                            </span>
                          </div>
                          <span className="inline-flex shrink-0 items-center rounded-full border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300">
                            {EXAM_KIND_LABELS[exam.kind]}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                          <span>{subject.name}</span>
                          <span className="text-[var(--text-muted)]">·</span>
                          <span className="tabular-nums font-medium">
                            Peso {exam.weight}
                          </span>
                        </div>

                        {exam.notes && (
                          <p className="text-xs text-[var(--text-muted)]">
                            {exam.notes}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* 2. Revisões espaçadas */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    <RotateCcw
                      className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400"
                      aria-hidden="true"
                    />
                    <span>Revisões espaçadas</span>
                  </h4>
                  <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
                    {selectedDayReviews.length}
                  </span>
                </div>

                {selectedDayReviews.length === 0 ? (
                  <p className="cs-subcard rounded-2xl px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
                    Nenhuma revisão espaçada prevista para esta data.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {selectedDayReviews.map((review) => {
                      const subject = subjectById.get(review.subjectId);
                      const subjectName = subject?.name ?? "Matéria";
                      const subjectColor = subject?.color ?? "#8B5CF6";
                      const stepDays =
                        review.intervals[review.intervalIndex] ?? 7;

                      return (
                        <li
                          key={review.id}
                          className="cs-subcard flex items-start justify-between gap-3 rounded-2xl p-3"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: subjectColor }}
                                aria-hidden="true"
                              />
                              <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                                {review.topic}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                              <span className="truncate">{subjectName}</span>
                              <span className="text-[var(--text-muted)]">·</span>
                              <span className="inline-flex items-center rounded-full border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 text-[10px] font-medium text-violet-700 dark:border-violet-400/25 dark:bg-violet-400/10 dark:text-violet-300">
                                Rev. {stepDays}d
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleCompleteReviewFromMonth(review)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E4E6EF] bg-slate-900/[0.04] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-slate-900/[0.10] dark:border-white/[0.12] dark:bg-white/[0.06] dark:hover:bg-white/[0.12]"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Concluir</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {/* 3. Blocos de estudo do dia */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Blocos de estudo ({WEEKDAY_SHORT[selectedWeekday]})</span>
                  </h4>
                  <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
                    {formatMinutesAsHours(
                      selectedDayBlocks.reduce((acc, b) => acc + b.durationMin, 0)
                    )}
                  </span>
                </div>

                {selectedDayBlocks.length === 0 ? (
                  <div className="cs-subcard flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
                    <span>
                      Nenhum bloco para{" "}
                      {WEEKDAY_FULL[selectedWeekday].toLowerCase()}.
                    </span>
                    <button
                      type="button"
                      onClick={() => openAddBlockModal(selectedWeekday)}
                      className="shrink-0 font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                    >
                      + Adicionar
                    </button>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {selectedDayBlocks.map((block) => {
                      const subject = subjectById.get(block.subjectId);
                      const subjectName = subject?.name ?? "Matéria removida";
                      const subjectColor = subject?.color ?? "#8B5CF6";

                      return (
                        <li
                          key={block.id}
                          className="cs-subcard rounded-2xl p-3 space-y-2.5"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: subjectColor }}
                                aria-hidden="true"
                              />
                              <span
                                className={[
                                  "truncate text-sm font-medium",
                                  block.completed
                                    ? "text-[var(--text-muted)] line-through"
                                    : "text-[var(--text-primary)]",
                                ].join(" ")}
                              >
                                {subjectName}
                              </span>
                              <span className="inline-flex items-center rounded-full border border-[#E4E6EF] bg-slate-900/[0.04] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] dark:border-white/[0.09] dark:bg-white/[0.05]">
                                {STUDY_BLOCK_TYPE_LABELS[block.type]}
                              </span>
                              <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
                                {block.durationMin} min
                              </span>
                            </div>

                            {block.topic && (
                              <p
                                className={[
                                  "truncate text-xs",
                                  block.completed
                                    ? "text-[var(--text-muted)] line-through"
                                    : "text-[var(--text-secondary)]",
                                ].join(" ")}
                              >
                                {block.topic}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => toggleStudyBlock(block.id)}
                              aria-pressed={block.completed}
                              className={[
                                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                                block.completed
                                  ? ELEVATED_SELECTED_CLASS
                                  : "border-[#E4E6EF] bg-slate-900/[0.03] text-[var(--text-primary)] hover:bg-slate-900/[0.08] dark:border-white/[0.12] dark:bg-white/[0.04] dark:hover:bg-white/[0.10]",
                              ].join(" ")}
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>
                                {block.completed ? "Concluído" : "Concluir"}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                launchFocusSession({
                                  subjectId: block.subjectId,
                                  type: block.type,
                                  topic: block.topic,
                                  durationMin: block.durationMin,
                                  blockId: block.id,
                                })
                              }
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-slate-900/[0.03] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-slate-900/[0.08] hover:text-[var(--text-primary)] dark:border-white/[0.12] dark:bg-white/[0.04] dark:hover:bg-white/[0.10]"
                            >
                              <Play className="h-3 w-3" aria-hidden="true" />
                              <span>Estudar agora</span>
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </GlassCard>
          </div>
        </div>
      )}

      {/* ====================================================================
       * Sub-tab 3: Grade de Aulas
       * ================================================================== */}
      {activeTab === "timetable" && (
        <div className="space-y-5">
          {/* Header Action Row */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-slate-900/[0.04] px-3 py-1 font-medium text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.05]">
                <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="tabular-nums">
                  {state.classCourses.length}{" "}
                  {state.classCourses.length === 1
                    ? "disciplina"
                    : "disciplinas"}
                </span>
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-slate-900/[0.04] px-3 py-1 font-medium text-[var(--text-secondary)] dark:border-white/[0.10] dark:bg-white/[0.05]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="tabular-nums">
                  {formatMinutesAsHours(totalWeeklyClassMinutes)} semanais
                </span>
              </span>

              {timetable.conflicts.length > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/25 bg-rose-500/10 px-3 py-1 font-medium text-rose-600 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-400">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="tabular-nums">
                    {timetable.conflicts.length}{" "}
                    {timetable.conflicts.length === 1
                      ? "conflito de horário"
                      : "conflitos de horário"}
                  </span>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={openAddCourseModal}
              className="inline-flex self-start items-center gap-1.5 rounded-full bg-[#B8FF00] px-4 py-2 text-sm font-semibold text-[#09090B] shadow-none transition-colors hover:bg-[#c5ff29] active:scale-[0.99] disabled:bg-slate-900/[0.08] disabled:text-slate-400 disabled:hover:bg-slate-900/[0.08] dark:disabled:bg-white/[0.08] dark:disabled:text-zinc-500 dark:disabled:hover:bg-white/[0.08] disabled:cursor-not-allowed sm:self-auto"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Nova disciplina</span>
            </button>
          </div>

          {/* Overlap Warning Banner */}
          {timetable.conflicts.length > 0 && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-300"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-semibold">
                  Sobreposição detectada na grade de aulas
                </p>
                <ul className="space-y-0.5">
                  {timetable.conflicts.map((conflict) => (
                    <li key={conflict.id}>
                      {WEEKDAY_FULL[conflict.dayOfWeek]}: {conflict.courseA} e{" "}
                      {conflict.courseB} ({conflict.timeLabel})
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Visual Weekly Timetable Grid */}
          <GlassCard padding="md" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
                Grade horária semanal
              </h2>
              <span className="text-xs text-[var(--text-muted)]">
                Clique em uma aula para editar
              </span>
            </div>

            {state.classCourses.length === 0 ? (
              <div className="cs-subcard flex flex-col items-center justify-center rounded-2xl px-5 py-12 text-center">
                <CalendarDays
                  className="h-8 w-8 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">
                  Sua grade de aulas está vazia
                </p>
                <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
                  Cadastre suas disciplinas com múltiplos dias de uma vez para visualizar toda a semana.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto pb-1">
                <div className="min-w-[680px]">
                  {/* Day Column Headers */}
                  <div
                    className="grid gap-2 pb-2"
                    style={{
                      gridTemplateColumns: `54px repeat(${timetable.visibleDays.length}, minmax(0, 1fr))`,
                    }}
                  >
                    <div aria-hidden="true" />
                    {timetable.visibleDays.map((dayIdx) => {
                      const isToday = dayIdx === todayWeekday;
                      return (
                        <div
                          key={dayIdx}
                          className={[
                            "rounded-xl border px-2 py-1.5 text-center text-xs font-medium",
                            isToday
                              ? ELEVATED_SELECTED_CLASS
                              : "border-transparent text-[var(--text-secondary)]",
                          ].join(" ")}
                        >
                          {WEEKDAY_SHORT[dayIdx]}
                        </div>
                      );
                    })}
                  </div>

                  {/* Time Grid Body */}
                  <div
                    className="grid gap-2"
                    style={{
                      gridTemplateColumns: `54px repeat(${timetable.visibleDays.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {/* Left Hour Labels */}
                    <div
                      className="relative"
                      style={{
                        height: hourTicks.length * HOUR_ROW_HEIGHT,
                      }}
                    >
                      {hourTicks.map((hour, idx) => (
                        <div
                          key={hour}
                          style={{
                            top: idx * HOUR_ROW_HEIGHT,
                            height: HOUR_ROW_HEIGHT,
                          }}
                          className="absolute inset-x-0 pr-2 text-right text-[11px] text-[var(--text-muted)] tabular-nums"
                        >
                          {formatHourTick(hour)}
                        </div>
                      ))}
                    </div>

                    {/* Day Columns */}
                    {timetable.visibleDays.map((dayIdx) => {
                      const daySlots =
                        timetable.positionedByDay.get(dayIdx) ?? [];
                      return (
                        <div
                          key={dayIdx}
                          style={{
                            height: hourTicks.length * HOUR_ROW_HEIGHT,
                          }}
                          className="cs-subcard relative overflow-hidden rounded-2xl"
                        >
                          {/* Horizontal hour dividers */}
                          {hourTicks.map((hour, idx) => (
                            <div
                              key={hour}
                              style={{
                                top: idx * HOUR_ROW_HEIGHT,
                                height: HOUR_ROW_HEIGHT,
                              }}
                              className="pointer-events-none absolute inset-x-0 border-b border-[#E4E6EF]/70 last:border-b-0 dark:border-white/[0.05]"
                            />
                          ))}

                          {/* Positioned Course Blocks */}
                          {daySlots.map((item) => {
                            const topPx =
                              ((item.startMin - timetable.startHour * 60) /
                                60) *
                              HOUR_ROW_HEIGHT;
                            const heightPx = Math.max(
                              32,
                              ((item.endMin - item.startMin) / 60) *
                                HOUR_ROW_HEIGHT -
                                4
                            );
                            const widthPct = 100 / item.colCount;
                            const leftPct = item.colIndex * widthPct;

                            return (
                              <button
                                key={item.key}
                                type="button"
                                onClick={() => openEditCourseModal(item.course)}
                                style={{
                                  top: topPx + 2,
                                  height: heightPx,
                                  left: `calc(${leftPct}% + 3px)`,
                                  width: `calc(${widthPct}% - 6px)`,
                                  borderLeftColor: item.course.color,
                                  backgroundColor: `${item.course.color}18`,
                                }}
                                className={[
                                  "absolute overflow-hidden rounded-xl border border-l-[3px] px-2 py-1.5 text-left transition-colors hover:brightness-110",
                                  item.hasConflict
                                    ? "border-rose-500/60 ring-1 ring-rose-500/40"
                                    : "border-black/[0.08] dark:border-white/[0.10]",
                                ].join(" ")}
                              >
                                <div className="flex items-start justify-between gap-1">
                                  <span className="truncate text-[11px] font-semibold leading-tight text-[var(--text-primary)]">
                                    {item.course.name}
                                  </span>
                                  {item.hasConflict && (
                                    <AlertTriangle
                                      className="h-3 w-3 shrink-0 text-rose-500"
                                      aria-hidden="true"
                                    />
                                  )}
                                </div>
                                <p className="mt-0.5 truncate text-[10px] tabular-nums text-[var(--text-secondary)]">
                                  {item.slot.startTime}-{item.slot.endTime}
                                </p>
                                {item.course.room && heightPx >= 52 && (
                                  <p className="mt-0.5 truncate text-[10px] text-[var(--text-muted)]">
                                    {item.course.room}
                                  </p>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </GlassCard>

          {/* Registered Disciplines List */}
          <GlassCard padding="md" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
                Disciplinas cadastradas
              </h2>
              <span className="tabular-nums text-xs text-[var(--text-muted)]">
                {state.classCourses.length} total
              </span>
            </div>

            {state.classCourses.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                Nenhuma disciplina cadastrada na grade ainda.
              </p>
            ) : (
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {state.classCourses.map((course) => (
                  <li
                    key={course.id}
                    className="cs-subcard flex flex-col justify-between gap-3 rounded-2xl p-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full"
                            style={{ backgroundColor: course.color }}
                            aria-hidden="true"
                          />
                          <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {course.name}
                          </h3>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditCourseModal(course)}
                            aria-label={`Editar ${course.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-slate-900/[0.06] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.08]"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteClassCourse(course.id)}
                            aria-label={`Excluir ${course.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {(course.professor || course.room) && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
                          {course.professor && (
                            <span className="inline-flex items-center gap-1.5">
                              <User
                                className="h-3.5 w-3.5 text-[var(--text-muted)]"
                                aria-hidden="true"
                              />
                              <span>{course.professor}</span>
                            </span>
                          )}
                          {course.room && (
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin
                                className="h-3.5 w-3.5 text-[var(--text-muted)]"
                                aria-hidden="true"
                              />
                              <span>{course.room}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {course.slots.map((slot, idx) => (
                        <span
                          key={`${course.id}-chip-${idx}`}
                          className="inline-flex items-center gap-1 rounded-full border border-[#E4E6EF] bg-slate-900/[0.04] px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-[var(--text-secondary)] dark:border-white/[0.10] dark:bg-white/[0.05]"
                        >
                          <span className="text-[var(--text-primary)]">
                            {WEEKDAY_SHORT[slot.dayOfWeek]}
                          </span>
                          <span>
                            {slot.startTime}-{slot.endTime}
                          </span>
                        </span>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>
        </div>
      )}

      {/* ====================================================================
       * Modal 1: Add / Edit Study Block
       * ================================================================== */}
      <GlassModal
        open={blockModalOpen}
        onClose={() => {
          setBlockModalOpen(false);
          setEditingBlock(null);
        }}
        title={editingBlock ? "Editar bloco de estudo" : "Novo bloco de estudo"}
        description="Defina o dia, a matéria, o formato e a duração do bloco."
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setBlockModalOpen(false);
                setEditingBlock(null);
              }}
              className="rounded-full border border-[#E4E6EF] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] dark:border-white/[0.12]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form={BLOCK_FORM_ID}
              disabled={state.subjects.length === 0}
              className="rounded-full bg-[#B8FF00] px-5 py-2 text-sm font-semibold text-[#09090B] shadow-none transition-colors hover:bg-[#c5ff29] disabled:bg-slate-900/[0.08] disabled:text-slate-400 disabled:hover:bg-slate-900/[0.08] dark:disabled:bg-white/[0.08] dark:disabled:text-zinc-500 dark:disabled:hover:bg-white/[0.08] disabled:cursor-not-allowed"
            >
              {editingBlock ? "Salvar alterações" : "Adicionar bloco"}
            </button>
          </div>
        }
      >
        <BlockModalForm
          key={editingBlock ? editingBlock.id : `new-${defaultModalDay}`}
          initialBlock={editingBlock}
          defaultDayOfWeek={defaultModalDay}
          subjects={state.subjects}
          onSave={handleSaveBlock}
          onGoToSubjects={() => {
            setBlockModalOpen(false);
            setActiveModule("subjects");
          }}
        />
      </GlassModal>

      {/* ====================================================================
       * Modal 2: Add / Edit Class Discipline
       * ================================================================== */}
      <GlassModal
        open={courseModalOpen}
        onClose={() => {
          setCourseModalOpen(false);
          setEditingCourse(null);
        }}
        title={editingCourse ? "Editar disciplina" : "Nova disciplina"}
        description="Selecione um ou vários dias da semana para aplicar o horário de uma só vez."
        maxWidthClass="max-w-xl"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setCourseModalOpen(false);
                setEditingCourse(null);
              }}
              className="rounded-full border border-[#E4E6EF] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] dark:border-white/[0.12]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form={COURSE_FORM_ID}
              className="rounded-full bg-[#B8FF00] px-5 py-2 text-sm font-semibold text-[#09090B] shadow-none transition-colors hover:bg-[#c5ff29] disabled:bg-slate-900/[0.08] disabled:text-slate-400 disabled:hover:bg-slate-900/[0.08] dark:disabled:bg-white/[0.08] dark:disabled:text-zinc-500 dark:disabled:hover:bg-white/[0.08] disabled:cursor-not-allowed"
            >
              {editingCourse ? "Salvar disciplina" : "Adicionar disciplina"}
            </button>
          </div>
        }
      >
        <CourseModalForm
          key={editingCourse ? editingCourse.id : "new-course"}
          initialCourse={editingCourse}
          onSave={handleSaveCourse}
        />
      </GlassModal>
    </div>
  );
}
