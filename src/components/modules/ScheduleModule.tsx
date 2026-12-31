"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Calendar as CalendarIcon,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  MapPin,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Trash2,
  User,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import {
  addDays,
  diffDaysBetweenKeys,
  formatMinutesAsHours,
  formatShortPtBrDate,
  getMondayWeekdayIndex,
  MONTH_FULL,
  parseDateKey,
  toDateKey,
  WEEKDAY_FULL,
  WEEKDAY_SHORT,
} from "@/lib/date-utils";
import {
  CALENDAR_EVENT_KIND_LABELS,
  STUDY_BLOCK_TYPE_LABELS,
  SUBJECT_COLORS,
  type CalendarEvent,
  type CalendarEventKind,
  type ClassCourse,
  type ClassSlot,
  type StudyBlock,
  type StudyBlockType,
  type Subject,
} from "@/lib/storage";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassModal } from "@/components/ui/GlassModal";
import { GlassSelect, type GlassSelectOption } from "@/components/ui/GlassSelect";

type ScheduleTab = "plan" | "timetable" | "calendar";

const TAB_ITEMS: Array<{ id: ScheduleTab; label: string }> = [
  { id: "plan", label: "Plano Semanal" },
  { id: "timetable", label: "Grade de Aulas" },
  { id: "calendar", label: "Calendário" },
];

const BLOCK_TYPES: StudyBlockType[] = ["teoria", "questoes", "revisao"];
const DURATION_PRESETS = [25, 45, 50, 60, 90] as const;
const EVENT_KINDS: CalendarEventKind[] = ["prova", "entrega", "simulado"];

const ELEVATED_SELECTED_CLASS =
  "bg-slate-900/[0.08] text-slate-950 border-slate-900/[0.14] dark:bg-white/[0.12] dark:text-white dark:border-white/[0.15]";

const EVENT_KIND_BADGE: Record<CalendarEventKind, string> = {
  prova:
    "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-300",
  entrega:
    "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300",
  simulado:
    "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:border-violet-400/25 dark:bg-violet-400/10 dark:text-violet-300",
};

const EVENT_KIND_DOT: Record<CalendarEventKind, string> = {
  prova: "#FB7185",
  entrega: "#FBBF24",
  simulado: "#8B5CF6",
};

const HOUR_ROW_HEIGHT = 56;
const BLOCK_FORM_ID = "schedule-study-block-form";
const COURSE_FORM_ID = "schedule-class-course-form";
const EVENT_FORM_ID = "schedule-calendar-event-form";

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

function formatCountdown(days: number): string {
  if (days < 0) return `Há ${Math.abs(days)}d`;
  if (days === 0) return "Hoje";
  if (days === 1) return "Amanhã";
  return `Em ${days}d`;
}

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

    // Group connected overlapping clusters so side-by-side placement keeps all cards visible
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
      const assigned: Array<{ item: (typeof items)[number]; colIndex: number }> = [];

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
  const [type, setType] = useState<StudyBlockType>(initialBlock?.type ?? "teoria");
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
    <form id={BLOCK_FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-4">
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
            <div className="rounded-xl border border-black/[0.08] bg-black/[0.025] px-3 py-2 text-xs text-[var(--text-secondary)] dark:border-white/[0.08] dark:bg-white/[0.03]">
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
            <p role="alert" className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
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
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tipo de estudo">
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
                    : "border-black/[0.08] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:border-white/[0.08]",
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
                    : "border-black/[0.08] text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:border-white/[0.08]",
                ].join(" ")}
              >
                {preset} min
              </button>
            );
          })}
        </div>
        {errors.duration && (
          <p role="alert" className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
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
          Tópico (opcional)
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
          <p role="alert" className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.topic}</span>
          </p>
        )}
      </div>
    </form>
  );
}

/* ============================================================================
 * Modal Form 2: Add / Edit Class Course (Timetable)
 * ========================================================================== */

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
  const [slots, setSlots] = useState<ClassSlot[]>(
    initialCourse && initialCourse.slots.length > 0
      ? initialCourse.slots.map((s) => ({ ...s }))
      : [{ dayOfWeek: 0, startTime: "08:00", endTime: "10:00" }]
  );
  const [errors, setErrors] = useState<{
    name?: string;
    slots?: string;
    slotRowErrors?: Record<number, string>;
  }>({});

  const dayOptions: GlassSelectOption[] = useMemo(
    () =>
      WEEKDAY_FULL.map((label, idx) => ({
        value: String(idx),
        label,
      })),
    []
  );

  const updateSlot = (index: number, patch: Partial<ClassSlot>) => {
    setSlots((prev) =>
      prev.map((slot, idx) => (idx === index ? { ...slot, ...patch } : slot))
    );
    if (errors.slots || errors.slotRowErrors?.[index]) {
      setErrors((prev) => {
        const nextRows = { ...(prev.slotRowErrors ?? {}) };
        delete nextRows[index];
        return { ...prev, slots: undefined, slotRowErrors: nextRows };
      });
    }
  };

  const addSlotRow = () => {
    const last = slots[slots.length - 1];
    const nextDay = last ? (last.dayOfWeek + 2) % 6 : 0;
    setSlots((prev) => [
      ...prev,
      {
        dayOfWeek: nextDay,
        startTime: last?.startTime ?? "08:00",
        endTime: last?.endTime ?? "10:00",
      },
    ]);
  };

  const removeSlotRow = (index: number) => {
    if (slots.length <= 1) return;
    setSlots((prev) => prev.filter((_, idx) => idx !== index));
    setErrors((prev) => ({ ...prev, slots: undefined, slotRowErrors: {} }));
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: {
      name?: string;
      slots?: string;
      slotRowErrors?: Record<number, string>;
    } = {};

    const cleanName = name.trim();
    if (!cleanName) {
      nextErrors.name = "Informe o nome da disciplina.";
    } else if (cleanName.length > 80) {
      nextErrors.name = "Use no máximo 80 caracteres.";
    }

    if (slots.length === 0) {
      nextErrors.slots = "Adicione pelo menos um horário de aula.";
    }

    const rowErrors: Record<number, string> = {};
    const parsedSlots: Array<{ index: number; dayOfWeek: number; start: number; end: number }> =
      [];

    slots.forEach((slot, idx) => {
      const start = parseTimeToMinutes(slot.startTime);
      const end = parseTimeToMinutes(slot.endTime);
      if (start === null || end === null) {
        rowErrors[idx] = "Informe horários válidos de início e fim.";
        return;
      }
      if (start >= end) {
        rowErrors[idx] = "O horário de início deve ser anterior ao término.";
        return;
      }
      parsedSlots.push({ index: idx, dayOfWeek: slot.dayOfWeek, start, end });
    });

    // Check internal overlap between rows of the same course
    for (let i = 0; i < parsedSlots.length; i++) {
      for (let j = i + 1; j < parsedSlots.length; j++) {
        const a = parsedSlots[i];
        const b = parsedSlots[j];
        if (a.dayOfWeek === b.dayOfWeek && a.start < b.end && b.start < a.end) {
          rowErrors[b.index] = "Este horário sobrepõe outro horário desta mesma disciplina.";
        }
      }
    }

    if (Object.keys(rowErrors).length > 0) {
      nextErrors.slotRowErrors = rowErrors;
    }

    if (nextErrors.name || nextErrors.slots || nextErrors.slotRowErrors) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      name: cleanName,
      professor: professor.trim(),
      room: room.trim(),
      color,
      slots: slots.map((s) => ({
        dayOfWeek: s.dayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
      })),
    });
  };

  return (
    <form id={COURSE_FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-4">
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
          <p role="alert" className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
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
                    : "border-black/[0.12] hover:scale-105 dark:border-white/[0.14]",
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

      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-[var(--text-primary)]">
            Horários semanais
          </span>
          <button
            type="button"
            onClick={addSlotRow}
            className="inline-flex items-center gap-1 rounded-full border border-black/[0.10] bg-black/[0.03] px-3 py-1 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-black/[0.07] dark:border-white/[0.10] dark:bg-white/[0.05] dark:hover:bg-white/[0.10]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Adicionar horário</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {slots.map((slot, index) => {
            const rowError = errors.slotRowErrors?.[index];
            return (
              <div key={index} className="space-y-1.5">
                <div className="grid grid-cols-12 items-center gap-2">
                  <div className="col-span-12 sm:col-span-5">
                    <GlassSelect
                      value={String(slot.dayOfWeek)}
                      onChange={(val) => updateSlot(index, { dayOfWeek: Number(val) })}
                      options={dayOptions}
                      aria-label={`Dia do horário ${index + 1}`}
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <input
                      type="time"
                      value={slot.startTime}
                      aria-label={`Início do horário ${index + 1}`}
                      onChange={(e) =>
                        updateSlot(index, { startTime: e.target.value })
                      }
                      className="cs-input w-full rounded-xl px-2.5 py-2.5 text-sm tabular-nums"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <input
                      type="time"
                      value={slot.endTime}
                      aria-label={`Término do horário ${index + 1}`}
                      onChange={(e) =>
                        updateSlot(index, { endTime: e.target.value })
                      }
                      className="cs-input w-full rounded-xl px-2.5 py-2.5 text-sm tabular-nums"
                    />
                  </div>
                  <div className="col-span-2 flex justify-end sm:col-span-1">
                    <button
                      type="button"
                      disabled={slots.length <= 1}
                      onClick={() => removeSlotRow(index)}
                      aria-label={`Remover horário ${index + 1}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-black/[0.05] hover:text-rose-500 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/[0.07] dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {rowError && (
                  <p role="alert" className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{rowError}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {errors.slots && (
          <p role="alert" className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.slots}</span>
          </p>
        )}
      </div>
    </form>
  );
}

/* ============================================================================
 * Modal Form 3: Add / Edit Calendar Event
 * ========================================================================== */

interface EventModalFormProps {
  initialEvent: CalendarEvent | null;
  defaultDateKey: string;
  subjects: Subject[];
  onSave: (payload: Omit<CalendarEvent, "id">) => void;
}

function EventModalForm({
  initialEvent,
  defaultDateKey,
  subjects,
  onSave,
}: EventModalFormProps) {
  const [title, setTitle] = useState(initialEvent?.title ?? "");
  const [date, setDate] = useState(initialEvent?.date ?? defaultDateKey);
  const [kind, setKind] = useState<CalendarEventKind>(initialEvent?.kind ?? "prova");
  const [subjectId, setSubjectId] = useState(initialEvent?.subjectId ?? "");
  const [notes, setNotes] = useState(initialEvent?.notes ?? "");
  const [errors, setErrors] = useState<{
    title?: string;
    date?: string;
    notes?: string;
  }>({});

  const subjectOptions: GlassSelectOption[] = useMemo(
    () => [
      { value: "", label: "Nenhuma matéria vinculada" },
      ...subjects.map((subject) => ({
        value: subject.id,
        label: subject.name,
        colorHex: subject.color,
      })),
    ],
    [subjects]
  );

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: typeof errors = {};

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      nextErrors.title = "Informe o título do evento.";
    } else if (cleanTitle.length > 100) {
      nextErrors.title = "Use no máximo 100 caracteres.";
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      nextErrors.date = "Selecione uma data válida.";
    }

    const cleanNotes = notes.trim();
    if (cleanNotes.length > 300) {
      nextErrors.notes = "Use no máximo 300 caracteres nas observações.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      title: cleanTitle,
      date,
      kind,
      subjectId: subjectId || undefined,
      notes: cleanNotes || undefined,
    });
  };

  return (
    <form id={EVENT_FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="event-title-input"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Título do evento
        </label>
        <input
          id="event-title-input"
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
          }}
          placeholder="Ex.: P1 de Cálculo II"
          className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm"
        />
        {errors.title && (
          <p role="alert" className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.title}</span>
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="event-date-input"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Data
          </label>
          <input
            id="event-date-input"
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
            }}
            className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm tabular-nums"
          />
          {errors.date && (
            <p role="alert" className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.date}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="event-subject-select"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Matéria (opcional)
          </label>
          <GlassSelect
            id="event-subject-select"
            value={subjectId}
            onChange={setSubjectId}
            options={subjectOptions}
            aria-label="Matéria do evento"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-[var(--text-primary)]">
          Categoria
        </span>
        <div
          className="grid grid-cols-3 gap-2"
          role="radiogroup"
          aria-label="Categoria do evento"
        >
          {EVENT_KINDS.map((option) => {
            const isSelected = kind === option;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setKind(option)}
                className={[
                  "rounded-full border px-3 py-2 text-sm font-medium transition-colors",
                  isSelected
                    ? ELEVATED_SELECTED_CLASS
                    : "border-black/[0.08] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:border-white/[0.08]",
                ].join(" ")}
              >
                {CALENDAR_EVENT_KIND_LABELS[option]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="event-notes-input"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Observações (opcional)
        </label>
        <textarea
          id="event-notes-input"
          rows={3}
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            if (errors.notes) setErrors((prev) => ({ ...prev, notes: undefined }));
          }}
          placeholder="Conteúdos cobrados, sala ou lembretes importantes"
          className="cs-input w-full resize-none rounded-xl px-3.5 py-2.5 text-sm"
        />
        {errors.notes && (
          <p role="alert" className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.notes}</span>
          </p>
        )}
      </div>
    </form>
  );
}

/* ============================================================================
 * Main Module: ScheduleModule
 * ========================================================================== */

export function ScheduleModule() {
  const {
    state,
    todayKey,
    todayWeekday,
    setActiveModule,
    launchFocusSession,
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
  } = useStudy();

  const [activeTab, setActiveTab] = useState<ScheduleTab>("plan");

  // Sub-tab 1: Weekly plan state
  const [selectedWeekdayFilter, setSelectedWeekdayFilter] = useState<number | "all">(
    "all"
  );
  const [openMenuBlockId, setOpenMenuBlockId] = useState<string | null>(null);
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<StudyBlock | null>(null);
  const [newBlockDefaultDay, setNewBlockDefaultDay] = useState<number>(todayWeekday);
  const menuAnchorRef = useRef<HTMLDivElement | null>(null);

  // Sub-tab 2: Timetable state
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<ClassCourse | null>(null);

  // Sub-tab 3: Calendar state
  const initialDate = useMemo(() => parseDateKey(todayKey), [todayKey]);
  const [viewYear, setViewYear] = useState(() => initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => initialDate.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);

  // Close block action menu on outside click or Escape
  useEffect(() => {
    if (!openMenuBlockId) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        menuAnchorRef.current &&
        !menuAnchorRef.current.contains(event.target as Node)
      ) {
        setOpenMenuBlockId(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenuBlockId(null);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenuBlockId]);

  const subjectById = useMemo(() => {
    const map = new Map<string, Subject>();
    for (const subject of state.subjects) {
      map.set(subject.id, subject);
    }
    return map;
  }, [state.subjects]);

  // Sub-tab 1 derived data
  const blocksByDay = useMemo(() => {
    const map = new Map<number, StudyBlock[]>();
    for (let d = 0; d < 7; d++) {
      map.set(d, []);
    }
    for (const block of state.studyBlocks) {
      const list = map.get(block.dayOfWeek);
      if (list) list.push(block);
    }
    return map;
  }, [state.studyBlocks]);

  const weeklyDistribution = useMemo(() => {
    const rows = WEEKDAY_SHORT.map((label, dayIdx) => {
      const blocks = blocksByDay.get(dayIdx) ?? [];
      const plannedMin = blocks.reduce((sum, b) => sum + b.durationMin, 0);
      const completedMin = blocks.reduce(
        (sum, b) => (b.completed ? sum + b.durationMin : sum),
        0
      );
      const goalHours = state.profile.dailyGoalHours[dayIdx] ?? 0;
      const goalMin = Math.round(Math.max(0, goalHours) * 60);
      return { dayIdx, label, plannedMin, completedMin, goalMin };
    });

    const maxMin = Math.max(
      60,
      ...rows.map((r) => Math.max(r.plannedMin, r.completedMin, r.goalMin))
    );
    const totalPlanned = rows.reduce((s, r) => s + r.plannedMin, 0);
    const totalCompleted = rows.reduce((s, r) => s + r.completedMin, 0);
    const totalGoal = rows.reduce((s, r) => s + r.goalMin, 0);

    return { rows, maxMin, totalPlanned, totalCompleted, totalGoal };
  }, [blocksByDay, state.profile.dailyGoalHours]);

  const visiblePlanDays = useMemo(() => {
    if (selectedWeekdayFilter !== "all") {
      return [selectedWeekdayFilter];
    }
    const daysWithBlocks = [0, 1, 2, 3, 4, 5, 6].filter(
      (day) => (blocksByDay.get(day)?.length ?? 0) > 0
    );
    return daysWithBlocks;
  }, [blocksByDay, selectedWeekdayFilter]);

  const emptyDaysInAllView = useMemo(() => {
    if (selectedWeekdayFilter !== "all") return [];
    return [0, 1, 2, 3, 4, 5, 6].filter(
      (day) => (blocksByDay.get(day)?.length ?? 0) === 0
    );
  }, [blocksByDay, selectedWeekdayFilter]);

  // Sub-tab 2 derived data
  const timetableData = useMemo(
    () => computeTimetableLayout(state.classCourses),
    [state.classCourses]
  );

  const hourTicks = useMemo(() => {
    const hours: number[] = [];
    for (let h = timetableData.startHour; h < timetableData.endHour; h++) {
      hours.push(h);
    }
    return hours;
  }, [timetableData.endHour, timetableData.startHour]);

  // Sub-tab 3 derived data
  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of state.calendarEvents) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [state.calendarEvents]);

  const calendarGridCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1, 12, 0, 0);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0, 12, 0, 0).getDate();
    const leadingDays = getMondayWeekdayIndex(firstOfMonth);
    const totalCells = leadingDays + daysInMonth > 35 ? 42 : 35;
    const gridStart = addDays(firstOfMonth, -leadingDays);

    return Array.from({ length: totalCells }, (_, idx) => {
      const cellDate = addDays(gridStart, idx);
      const dateKey = toDateKey(cellDate);
      return {
        dateKey,
        dayNumber: cellDate.getDate(),
        inCurrentMonth: cellDate.getMonth() === viewMonth,
        year: cellDate.getFullYear(),
        month: cellDate.getMonth(),
      };
    });
  }, [viewMonth, viewYear]);

  const selectedDayEvents = useMemo(
    () => eventsByDate.get(selectedDateKey) ?? [],
    [eventsByDate, selectedDateKey]
  );

  const currentMonthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}`;

  const monthEvents = useMemo(() => {
    return [...state.calendarEvents]
      .filter((ev) => ev.date.startsWith(currentMonthPrefix))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [currentMonthPrefix, state.calendarEvents]);

  // Handlers
  const openCreateBlockModal = (dayOverride?: number) => {
    setEditingBlock(null);
    setNewBlockDefaultDay(
      dayOverride ??
        (selectedWeekdayFilter !== "all" ? selectedWeekdayFilter : todayWeekday)
    );
    setBlockModalOpen(true);
  };

  const openEditBlockModal = (block: StudyBlock) => {
    setOpenMenuBlockId(null);
    setEditingBlock(block);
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

  const openCreateCourseModal = () => {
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

  const openCreateEventModal = (dateOverride?: string) => {
    if (dateOverride) setSelectedDateKey(dateOverride);
    setEditingEvent(null);
    setEventModalOpen(true);
  };

  const openEditEventModal = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setEventModalOpen(true);
  };

  const handleSaveEvent = (payload: Omit<CalendarEvent, "id">) => {
    if (editingEvent) {
      updateCalendarEvent(editingEvent.id, payload);
    } else {
      addCalendarEvent(payload);
    }
    setSelectedDateKey(payload.date);
    const parsed = parseDateKey(payload.date);
    setViewYear(parsed.getFullYear());
    setViewMonth(parsed.getMonth());
    setEventModalOpen(false);
    setEditingEvent(null);
  };

  const navigateMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1, 12, 0, 0);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const jumpToToday = () => {
    const now = parseDateKey(todayKey);
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDateKey(todayKey);
  };

  const primaryCtaConfig =
    activeTab === "plan"
      ? { label: "Novo bloco", onClick: () => openCreateBlockModal() }
      : activeTab === "timetable"
        ? { label: "Nova disciplina", onClick: openCreateCourseModal }
        : { label: "Novo evento", onClick: () => openCreateEventModal() };

  return (
    <div className="space-y-6">
      {/* Module Header + Sub-tabs + Primary CTA */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Cronograma
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Organize seu plano semanal, grade de aulas e calendário de provas.
            </p>
          </div>

          <button
            type="button"
            onClick={primaryCtaConfig.onClick}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-full bg-[#BEF264] px-5 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 sm:self-auto"
          >
            <Plus className="h-4 w-4 stroke-[2.25]" aria-hidden="true" />
            <span>{primaryCtaConfig.label}</span>
          </button>
        </div>

        {/* 3 Elevated-Neutral Sub-tabs */}
        <div
          role="tablist"
          aria-label="Seções do cronograma"
          className="inline-flex w-full flex-wrap items-center gap-1.5 sm:w-fit"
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
                  "rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? ELEVATED_SELECTED_CLASS
                    : "border-black/[0.08] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:border-white/[0.08]",
                ].join(" ")}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* ====================================================================
       * SUB-TAB 1: PLANO SEMANAL
       * ================================================================== */}
      {activeTab === "plan" && (
        <div className="space-y-5">
          {/* Weekly Distribution Chart Card */}
          <GlassCard>
            <div className="flex flex-col gap-3 pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  Distribuição semanal
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)] tabular-nums">
                  Planejado: {formatMinutesAsHours(weeklyDistribution.totalPlanned)} · Concluído:{" "}
                  {formatMinutesAsHours(weeklyDistribution.totalCompleted)} · Meta:{" "}
                  {formatMinutesAsHours(weeklyDistribution.totalGoal)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-sm bg-slate-900/[0.14] dark:bg-white/[0.16]"
                    aria-hidden="true"
                  />
                  Planejado
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: "var(--accent-lime-fill)" }}
                    aria-hidden="true"
                  />
                  Concluído
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-0 w-3 border-t border-dashed border-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  Meta diária
                </span>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2 sm:gap-4">
              {weeklyDistribution.rows.map((day) => {
                const plannedPct = Math.round(
                  (day.plannedMin / weeklyDistribution.maxMin) * 100
                );
                const completedPct = Math.round(
                  (day.completedMin / weeklyDistribution.maxMin) * 100
                );
                const goalPct = Math.min(
                  100,
                  Math.round((day.goalMin / weeklyDistribution.maxMin) * 100)
                );
                const isToday = day.dayIdx === todayWeekday;

                return (
                  <button
                    key={day.dayIdx}
                    type="button"
                    onClick={() =>
                      setSelectedWeekdayFilter((prev) =>
                        prev === day.dayIdx ? "all" : day.dayIdx
                      )
                    }
                    title={`${WEEKDAY_FULL[day.dayIdx]}: ${formatMinutesAsHours(day.completedMin)} concluído de ${formatMinutesAsHours(day.plannedMin)} planejado (meta ${formatMinutesAsHours(day.goalMin)})`}
                    className="group flex flex-col items-center gap-2 focus-visible:outline-none"
                  >
                    <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      {day.plannedMin > 0 ? formatMinutesAsHours(day.plannedMin) : "0m"}
                    </span>

                    <div className="relative flex h-32 w-full max-w-[44px] items-end justify-center overflow-hidden rounded-xl bg-black/[0.03] px-1 pt-2 dark:bg-white/[0.035]">
                      {day.goalMin > 0 && (
                        <div
                          className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-slate-500/45 dark:border-white/30"
                          style={{ bottom: `${goalPct}%` }}
                          aria-hidden="true"
                        />
                      )}

                      <div
                        className="relative w-full overflow-hidden rounded-t-lg bg-slate-900/[0.12] transition-all duration-300 dark:bg-white/[0.14]"
                        style={{
                          height: `${day.plannedMin > 0 ? Math.max(8, plannedPct) : 0}%`,
                        }}
                      >
                        <div
                          className="absolute inset-x-0 bottom-0 rounded-t-lg transition-all duration-300"
                          style={{
                            height:
                              day.plannedMin > 0
                                ? `${Math.min(100, Math.round((day.completedMin / day.plannedMin) * 100))}%`
                                : "0%",
                            backgroundColor: "var(--accent-lime-fill)",
                          }}
                        />
                      </div>

                      {day.plannedMin === 0 && day.completedMin > 0 && (
                        <div
                          className="w-full rounded-t-lg transition-all duration-300"
                          style={{
                            height: `${Math.max(8, completedPct)}%`,
                            backgroundColor: "var(--accent-lime-fill)",
                          }}
                        />
                      )}
                    </div>

                    <span
                      className={[
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium transition-colors",
                        selectedWeekdayFilter === day.dayIdx
                          ? "bg-slate-900/[0.08] text-slate-950 dark:bg-white/[0.12] dark:text-white"
                          : isToday
                            ? "text-[var(--text-primary)] font-semibold"
                            : "text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]",
                      ].join(" ")}
                    >
                      {day.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </GlassCard>

          {/* Weekday Filter Pills */}
          <div
            role="group"
            aria-label="Filtrar blocos por dia da semana"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              aria-pressed={selectedWeekdayFilter === "all"}
              onClick={() => setSelectedWeekdayFilter("all")}
              className={[
                "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                selectedWeekdayFilter === "all"
                  ? ELEVATED_SELECTED_CLASS
                  : "border-black/[0.08] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:border-white/[0.08]",
              ].join(" ")}
            >
              Todos
            </button>

            {WEEKDAY_SHORT.map((label, dayIdx) => {
              const active = selectedWeekdayFilter === dayIdx;
              const count = blocksByDay.get(dayIdx)?.length ?? 0;
              const isToday = dayIdx === todayWeekday;

              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedWeekdayFilter(dayIdx)}
                  className={[
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? ELEVATED_SELECTED_CLASS
                      : "border-black/[0.08] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:border-white/[0.08]",
                  ].join(" ")}
                >
                  <span>{label}</span>
                  {isToday && (
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: "var(--accent-lime-fill)" }}
                      aria-hidden="true"
                    />
                  )}
                  {count > 0 && (
                    <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">{count}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Grouped Study Blocks */}
          {visiblePlanDays.length === 0 ? (
            <GlassCard>
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <CalendarDays
                  className="h-8 w-8 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">
                  Nenhum bloco planejado na semana
                </p>
                <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
                  Distribua sessões de teoria, questões e revisão ao longo da semana para manter ritmo constante.
                </p>
                <button
                  type="button"
                  onClick={() => openCreateBlockModal()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-4 py-2 text-xs font-medium text-slate-950 transition-colors hover:bg-slate-900/[0.12] dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white dark:hover:bg-white/[0.16]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Adicionar primeiro bloco</span>
                </button>
              </div>
            </GlassCard>
          ) : (
            <div className="space-y-4">
              {visiblePlanDays.map((dayIdx) => {
                const dayBlocks = blocksByDay.get(dayIdx) ?? [];
                const totalDayMin = dayBlocks.reduce(
                  (sum, block) => sum + block.durationMin,
                  0
                );
                const doneCount = dayBlocks.filter((b) => b.completed).length;
                const isToday = dayIdx === todayWeekday;

                return (
                  <GlassCard key={dayIdx}>
                    <div className="flex items-center justify-between gap-3 pb-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                          {WEEKDAY_FULL[dayIdx]}
                        </h3>
                        {isToday && (
                          <span className="rounded-full border border-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-lime-text)]">
                            Hoje
                          </span>
                        )}
                        <span className="text-xs text-[var(--text-muted)] tabular-nums">
                          {dayBlocks.length > 0
                            ? `${doneCount}/${dayBlocks.length} concluídos · ${formatMinutesAsHours(totalDayMin)}`
                            : "Dia livre"}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => openCreateBlockModal(dayIdx)}
                        aria-label={`Adicionar bloco em ${WEEKDAY_FULL[dayIdx]}`}
                        className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:border-white/[0.09] dark:hover:bg-white/[0.07]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Bloco</span>
                      </button>
                    </div>

                    {dayBlocks.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-black/[0.09] px-4 py-6 text-center text-xs text-[var(--text-secondary)] dark:border-white/[0.09]">
                        Nenhum bloco planejado para {WEEKDAY_FULL[dayIdx].toLowerCase()}.
                      </div>
                    ) : (
                      <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                        {dayBlocks.map((block) => {
                          const subject = subjectById.get(block.subjectId);
                          const subjectColor = subject?.color ?? "#8B5CF6";
                          const subjectName = subject?.name ?? "Matéria removida";
                          const isMenuOpen = openMenuBlockId === block.id;

                          return (
                            <li
                              key={block.id}
                              className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-0 sm:items-center"
                            >
                              <div className="flex min-w-0 flex-1 items-start gap-3">
                                <button
                                  type="button"
                                  onClick={() => toggleStudyBlock(block.id)}
                                  aria-pressed={block.completed}
                                  aria-label={
                                    block.completed
                                      ? `Desmarcar ${subjectName}`
                                      : `Concluir ${subjectName}`
                                  }
                                  className={[
                                    "mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                                    block.completed
                                      ? "border-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]"
                                      : "border-black/[0.18] bg-transparent hover:border-black/[0.35] dark:border-white/[0.20] dark:hover:border-white/[0.40]",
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
                                  <div className="flex flex-wrap items-center gap-2">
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
                                    <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-black/[0.03] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] dark:border-white/[0.09] dark:bg-white/[0.05]">
                                      {STUDY_BLOCK_TYPE_LABELS[block.type]}
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] tabular-nums">
                                      <Clock className="h-3 w-3" aria-hidden="true" />
                                      {block.durationMin} min
                                    </span>
                                  </div>

                                  {block.topic && (
                                    <p
                                      className={[
                                        "mt-1 truncate text-xs",
                                        block.completed
                                          ? "text-[var(--text-muted)] line-through opacity-75"
                                          : "text-[var(--text-secondary)]",
                                      ].join(" ")}
                                    >
                                      {block.topic}
                                    </p>
                                  )}
                                </div>
                              </div>

                              {/* Dense actions menu (...) */}
                              <div
                                ref={isMenuOpen ? menuAnchorRef : undefined}
                                className="relative shrink-0"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenMenuBlockId((prev) =>
                                      prev === block.id ? null : block.id
                                    )
                                  }
                                  aria-expanded={isMenuOpen}
                                  aria-haspopup="menu"
                                  aria-label={`Ações do bloco de ${subjectName}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-transparent text-[var(--text-secondary)] transition-colors hover:border-black/[0.08] hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:border-white/[0.10] dark:hover:bg-white/[0.07]"
                                >
                                  <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                                </button>

                                {isMenuOpen && (
                                  <div
                                    role="menu"
                                    aria-label="Opções do bloco"
                                    className="absolute right-0 mt-1.5 w-48 origin-top-right rounded-2xl border border-black/[0.08] bg-white/95 p-1.5 shadow-xl backdrop-blur-xl z-50 dark:border-white/[0.10] dark:bg-[#0B0D14]/95"
                                  >
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        setOpenMenuBlockId(null);
                                        launchFocusSession({
                                          subjectId: block.subjectId,
                                          type: block.type,
                                          topic: block.topic,
                                          durationMin: block.durationMin,
                                        });
                                      }}
                                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-[var(--text-primary)] transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.07]"
                                    >
                                      <Play
                                        className="h-3.5 w-3.5 shrink-0 fill-current"
                                        aria-hidden="true"
                                      />
                                      <span>Focar no Estúdio</span>
                                    </button>
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => openEditBlockModal(block)}
                                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07]"
                                    >
                                      <Pencil
                                        className="h-3.5 w-3.5 shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span>Editar</span>
                                    </button>
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        setOpenMenuBlockId(null);
                                        deleteStudyBlock(block.id);
                                      }}
                                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-400"
                                    >
                                      <Trash2
                                        className="h-3.5 w-3.5 shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span>Excluir</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </GlassCard>
                );
              })}

              {emptyDaysInAllView.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 px-1 text-xs text-[var(--text-muted)]">
                  <span>Dias sem blocos:</span>
                  {emptyDaysInAllView.map((dayIdx) => (
                    <button
                      key={dayIdx}
                      type="button"
                      onClick={() => openCreateBlockModal(dayIdx)}
                      className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] px-2.5 py-1 text-xs text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:border-white/[0.09] dark:hover:bg-white/[0.07]"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                      <span>{WEEKDAY_SHORT[dayIdx]}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
       * SUB-TAB 2: GRADE DE AULAS
       * ================================================================== */}
      {activeTab === "timetable" && (
        <div className="space-y-5">
          {/* Conflict Warning Banner */}
          {timetableData.conflicts.length > 0 && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-medium">
                  {timetableData.conflicts.length === 1
                    ? "Conflito de horário detectado na grade"
                    : `${timetableData.conflicts.length} conflitos de horário detectados na grade`}
                </p>
                <ul className="space-y-0.5 text-xs opacity-90">
                  {timetableData.conflicts.map((conflict) => (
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
          <GlassCard padding="sm" className="sm:p-5">
            <div className="overflow-x-auto pb-1">
              <div className="min-w-[680px]">
                {/* Day headers */}
                <div
                  className="grid border-b border-black/[0.08] pb-2.5 dark:border-white/[0.08]"
                  style={{
                    gridTemplateColumns: `56px repeat(${timetableData.visibleDays.length}, minmax(0, 1fr))`,
                  }}
                >
                  <div className="text-xs font-medium text-[var(--text-muted)]">
                    Hora
                  </div>
                  {timetableData.visibleDays.map((dayIdx) => {
                    const isToday = dayIdx === todayWeekday;
                    return (
                      <div
                        key={dayIdx}
                        className="flex items-center justify-center gap-1.5 text-xs font-medium"
                      >
                        <span
                          className={
                            isToday
                              ? "font-semibold text-[var(--text-primary)]"
                              : "text-[var(--text-secondary)]"
                          }
                        >
                          {WEEKDAY_SHORT[dayIdx]}
                        </span>
                        {isToday && (
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: "var(--accent-lime-fill)" }}
                            aria-hidden="true"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Timetable grid body */}
                <div
                  className="relative grid"
                  style={{
                    gridTemplateColumns: `56px repeat(${timetableData.visibleDays.length}, minmax(0, 1fr))`,
                    height: `${hourTicks.length * HOUR_ROW_HEIGHT}px`,
                  }}
                >
                  {/* Time gutter */}
                  <div className="relative border-r border-black/[0.06] dark:border-white/[0.06]">
                    {hourTicks.map((hour, idx) => (
                      <div
                        key={hour}
                        style={{
                          top: `${idx * HOUR_ROW_HEIGHT}px`,
                          height: `${HOUR_ROW_HEIGHT}px`,
                        }}
                        className="absolute inset-x-0 pr-2 pt-1 text-right text-[11px] text-[var(--text-muted)] tabular-nums"
                      >
                        {formatHourTick(hour)}
                      </div>
                    ))}
                  </div>

                  {/* Day columns */}
                  {timetableData.visibleDays.map((dayIdx) => {
                    const daySlots = timetableData.positionedByDay.get(dayIdx) ?? [];
                    const gridStartMin = timetableData.startHour * 60;

                    return (
                      <div
                        key={dayIdx}
                        className="relative border-r border-black/[0.05] last:border-r-0 dark:border-white/[0.05]"
                      >
                        {/* Horizontal hour guidelines */}
                        {hourTicks.map((hour, idx) => (
                          <div
                            key={hour}
                            style={{
                              top: `${idx * HOUR_ROW_HEIGHT}px`,
                              height: `${HOUR_ROW_HEIGHT}px`,
                            }}
                            className="pointer-events-none absolute inset-x-0 border-b border-black/[0.05] dark:border-white/[0.05]"
                            aria-hidden="true"
                          />
                        ))}

                        {/* Positioned course cards */}
                        {daySlots.map((item) => {
                          const topPx =
                            ((item.startMin - gridStartMin) / 60) *
                            HOUR_ROW_HEIGHT;
                          const heightPx = Math.max(
                            34,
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
                                top: `${topPx + 2}px`,
                                height: `${heightPx}px`,
                                left: `calc(${leftPct}% + 3px)`,
                                width: `calc(${widthPct}% - 6px)`,
                                backgroundColor: `${item.course.color}1C`,
                                borderLeft: `3px solid ${item.course.color}`,
                              }}
                              title={`${item.course.name} (${item.slot.startTime} - ${item.slot.endTime})${item.course.room ? ` · ${item.course.room}` : ""}`}
                              className={[
                                "absolute z-10 flex flex-col justify-between overflow-hidden rounded-xl border border-black/[0.08] px-2 py-1.5 text-left transition-colors hover:brightness-105 dark:border-white/[0.10]",
                                item.hasConflict
                                  ? "ring-1 ring-amber-500/80 dark:ring-amber-400/80"
                                  : "",
                              ].join(" ")}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center justify-between gap-1">
                                  <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                                    {item.course.name}
                                  </p>
                                  {item.hasConflict && (
                                    <AlertTriangle
                                      className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-300"
                                      aria-label="Conflito de horário"
                                    />
                                  )}
                                </div>
                                <p className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)] tabular-nums">
                                  {item.slot.startTime} - {item.slot.endTime}
                                </p>
                              </div>

                              {heightPx >= 64 && item.course.room && (
                                <p className="truncate text-[10px] text-[var(--text-muted)]">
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
          </GlassCard>

          {/* Registered Disciplines List */}
          <GlassCard>
            <div className="flex items-center justify-between gap-3 pb-4">
              <div>
                <h2 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  Disciplinas cadastradas
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {state.classCourses.length}{" "}
                  {state.classCourses.length === 1
                    ? "disciplina ativa na grade"
                    : "disciplinas ativas na grade"}
                </p>
              </div>
            </div>

            {state.classCourses.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-black/[0.10] px-5 py-9 text-center dark:border-white/[0.10]">
                <GraduationCap
                  className="h-7 w-7 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <p className="mt-2.5 text-sm font-medium text-[var(--text-primary)]">
                  Nenhuma disciplina na grade
                </p>
                <p className="mt-1 max-w-xs text-xs text-[var(--text-secondary)]">
                  Cadastre suas aulas fixas para visualizar conflitos e horários livres na semana.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                {state.classCourses.map((course) => (
                  <li
                    key={course.id}
                    className="flex flex-col gap-3 py-3.5 first:pt-0.5 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: course.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {course.name}
                        </span>
                      </div>

                      {(course.professor || course.room) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                          {course.professor && (
                            <span className="inline-flex items-center gap-1">
                              <User className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                              {course.professor}
                            </span>
                          )}
                          {course.room && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                              {course.room}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {course.slots.map((slot, idx) => (
                          <span
                            key={`${course.id}-badge-${idx}`}
                            className="inline-flex items-center rounded-full border border-black/[0.08] bg-black/[0.03] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] tabular-nums dark:border-white/[0.09] dark:bg-white/[0.05]"
                          >
                            {WEEKDAY_SHORT[slot.dayOfWeek]} {slot.startTime}-{slot.endTime}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => openEditCourseModal(course)}
                        aria-label={`Editar ${course.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07]"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteClassCourse(course.id)}
                        aria-label={`Excluir ${course.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>
        </div>
      )}

      {/* ====================================================================
       * SUB-TAB 3: CALENDÁRIO
       * ================================================================== */}
      {activeTab === "calendar" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Monthly Interactive Calendar */}
          <div className="lg:col-span-7">
            <GlassCard>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
                <h2 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  {MONTH_FULL[viewMonth]} {viewYear}
                </h2>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={jumpToToday}
                    className="rounded-full border border-black/[0.09] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.07]"
                  >
                    Hoje
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateMonth(-1)}
                    aria-label="Mês anterior"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/[0.09] text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.07]"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateMonth(1)}
                    aria-label="Próximo mês"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/[0.09] text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.07]"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Weekday Labels (Mon-Sun) */}
              <div className="grid grid-cols-7 gap-1 pb-2 text-center">
                {WEEKDAY_SHORT.map((label) => (
                  <div
                    key={label}
                    className="py-1 text-xs font-medium text-[var(--text-muted)]"
                  >
                    {label}
                  </div>
                ))}
              </div>

              {/* Calendar Day Cells */}
              <div className="grid grid-cols-7 gap-1.5">
                {calendarGridCells.map((cell) => {
                  const dayEvents = eventsByDate.get(cell.dateKey) ?? [];
                  const isToday = cell.dateKey === todayKey;
                  const isSelected = cell.dateKey === selectedDateKey;

                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => {
                        setSelectedDateKey(cell.dateKey);
                        if (!cell.inCurrentMonth) {
                          setViewYear(cell.year);
                          setViewMonth(cell.month);
                        }
                      }}
                      aria-label={`${cell.dayNumber} de ${MONTH_FULL[cell.month]}${dayEvents.length > 0 ? `, ${dayEvents.length} ${dayEvents.length === 1 ? "evento" : "eventos"}` : ""}`}
                      aria-pressed={isSelected}
                      className={[
                        "relative flex h-14 flex-col items-center justify-between rounded-2xl border p-2 text-xs transition-colors sm:h-16",
                        isSelected
                          ? ELEVATED_SELECTED_CLASS
                          : "border-transparent hover:bg-black/[0.04] dark:hover:bg-white/[0.05]",
                        !cell.inCurrentMonth ? "opacity-35" : "",
                      ].join(" ")}
                    >
                      <span
                        className={[
                          "inline-flex h-6 w-6 items-center justify-center rounded-full tabular-nums",
                          isToday
                            ? "font-semibold ring-1 ring-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]"
                            : "font-medium text-[var(--text-primary)]",
                        ].join(" ")}
                      >
                        {cell.dayNumber}
                      </span>

                      <div className="flex min-h-[8px] items-center justify-center gap-1">
                        {dayEvents.slice(0, 3).map((ev) => (
                          <span
                            key={ev.id}
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: EVENT_KIND_DOT[ev.kind] }}
                            aria-hidden="true"
                          />
                        ))}
                        {dayEvents.length > 3 && (
                          <span className="text-[10px] leading-none text-[var(--text-muted)] tabular-nums">
                            +{dayEvents.length - 3}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Legend */}
              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-black/[0.06] pt-3.5 text-xs text-[var(--text-secondary)] dark:border-white/[0.06]">
                {EVENT_KINDS.map((kind) => (
                  <span key={kind} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: EVENT_KIND_DOT[kind] }}
                      aria-hidden="true"
                    />
                    {CALENDAR_EVENT_KIND_LABELS[kind]}
                  </span>
                ))}
              </div>
            </GlassCard>
          </div>

          {/* Selected Day & Month Agenda Side Panel */}
          <div className="lg:col-span-5">
            <GlassCard className="h-full space-y-5">
              {/* Selected Day Events */}
              <div>
                <div className="flex items-center justify-between gap-2 pb-3">
                  <div>
                    <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                      Agenda de {formatShortPtBrDate(selectedDateKey)}
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {selectedDayEvents.length === 0
                        ? "Sem eventos nesta data"
                        : selectedDayEvents.length === 1
                          ? "1 evento agendado"
                          : `${selectedDayEvents.length} eventos agendados`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openCreateEventModal(selectedDateKey)}
                    className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:border-white/[0.09] dark:hover:bg-white/[0.07]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Neste dia</span>
                  </button>
                </div>

                {selectedDayEvents.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-black/[0.09] px-4 py-5 text-center text-xs text-[var(--text-secondary)] dark:border-white/[0.09]">
                    Nenhum evento marcado para {formatShortPtBrDate(selectedDateKey)}.
                  </div>
                ) : (
                  <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                    {selectedDayEvents.map((ev) => {
                      const subject = ev.subjectId
                        ? subjectById.get(ev.subjectId)
                        : undefined;
                      const daysDiff = diffDaysBetweenKeys(todayKey, ev.date);

                      return (
                        <li key={ev.id} className="space-y-2 py-3 first:pt-1 last:pb-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${EVENT_KIND_BADGE[ev.kind]}`}
                                >
                                  {CALENDAR_EVENT_KIND_LABELS[ev.kind]}
                                </span>
                                <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                                  {formatCountdown(daysDiff)}
                                </span>
                              </div>
                              <p className="mt-1.5 text-sm font-medium text-[var(--text-primary)]">
                                {ev.title}
                              </p>
                              {subject && (
                                <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: subject.color }}
                                    aria-hidden="true"
                                  />
                                  <span>{subject.name}</span>
                                </p>
                              )}
                              {ev.notes && (
                                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                                  {ev.notes}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => openEditEventModal(ev)}
                                aria-label={`Editar evento ${ev.title}`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07]"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteCalendarEvent(ev.id)}
                                aria-label={`Excluir evento ${ev.title}`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Month Overview */}
              <div className="border-t border-black/[0.08] pt-4 dark:border-white/[0.08]">
                <div className="flex items-center justify-between gap-2 pb-3">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Eventos em {MONTH_FULL[viewMonth]}
                  </h3>
                  <span className="text-xs text-[var(--text-muted)] tabular-nums">
                    {monthEvents.length}
                  </span>
                </div>

                {monthEvents.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-5 text-center">
                    <CalendarIcon
                      className="h-6 w-6 text-[var(--text-muted)]"
                      aria-hidden="true"
                    />
                    <p className="mt-2 text-xs text-[var(--text-secondary)]">
                      Nenhum evento registrado em {MONTH_FULL[viewMonth].toLowerCase()}.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                    {monthEvents.map((ev) => {
                      const subject = ev.subjectId
                        ? subjectById.get(ev.subjectId)
                        : undefined;
                      const isSelectedDay = ev.date === selectedDateKey;

                      return (
                        <li
                          key={ev.id}
                          className="flex items-center justify-between gap-2 py-2.5 first:pt-0.5 last:pb-0"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedDateKey(ev.date)}
                            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl py-0.5 text-left transition-opacity hover:opacity-85"
                          >
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: EVENT_KIND_DOT[ev.kind] }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                              <p
                                className={[
                                  "truncate text-sm",
                                  isSelectedDay
                                    ? "font-semibold text-[var(--text-primary)]"
                                    : "font-medium text-[var(--text-primary)]",
                                ].join(" ")}
                              >
                                {ev.title}
                              </p>
                              <p className="truncate text-xs text-[var(--text-muted)]">
                                {formatShortPtBrDate(ev.date)}
                                {subject ? ` · ${subject.name}` : ""}
                              </p>
                            </div>
                          </button>

                          <div className="flex shrink-0 items-center gap-1">
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${EVENT_KIND_BADGE[ev.kind]}`}
                            >
                              {CALENDAR_EVENT_KIND_LABELS[ev.kind]}
                            </span>
                            <button
                              type="button"
                              onClick={() => openEditEventModal(ev)}
                              aria-label={`Editar ${ev.title}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07]"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteCalendarEvent(ev.id)}
                              aria-label={`Excluir ${ev.title}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </GlassCard>
          </div>
        </div>
      )}

      {/* ====================================================================
       * MODALS (fixed header/footer, scroll only in body, noValidate)
       * ================================================================== */}

      {/* Add / Edit Study Block Modal */}
      <GlassModal
        open={blockModalOpen}
        onClose={() => {
          setBlockModalOpen(false);
          setEditingBlock(null);
        }}
        title={editingBlock ? "Editar bloco de estudo" : "Novo bloco de estudo"}
        description="Defina a matéria, o formato e o tempo dedicado no seu plano semanal."
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setBlockModalOpen(false);
                setEditingBlock(null);
              }}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.07]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form={BLOCK_FORM_ID}
              disabled={state.subjects.length === 0}
              className="rounded-full bg-[#BEF264] px-5 py-2 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {editingBlock ? "Salvar alterações" : "Adicionar bloco"}
            </button>
          </div>
        }
      >
        {blockModalOpen && (
          <BlockModalForm
            key={editingBlock?.id ?? `new-block-${newBlockDefaultDay}`}
            initialBlock={editingBlock}
            defaultDayOfWeek={newBlockDefaultDay}
            subjects={state.subjects}
            onSave={handleSaveBlock}
            onGoToSubjects={() => {
              setBlockModalOpen(false);
              setActiveModule("subjects");
            }}
          />
        )}
      </GlassModal>

      {/* Add / Edit Class Course Modal */}
      <GlassModal
        open={courseModalOpen}
        onClose={() => {
          setCourseModalOpen(false);
          setEditingCourse(null);
        }}
        title={editingCourse ? "Editar disciplina" : "Nova disciplina"}
        description="Configure os horários fixos para montar sua grade semanal."
        maxWidthClass="max-w-xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setCourseModalOpen(false);
                setEditingCourse(null);
              }}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.07]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form={COURSE_FORM_ID}
              className="rounded-full bg-[#BEF264] px-5 py-2 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {editingCourse ? "Salvar alterações" : "Adicionar disciplina"}
            </button>
          </div>
        }
      >
        {courseModalOpen && (
          <CourseModalForm
            key={editingCourse?.id ?? "new-course"}
            initialCourse={editingCourse}
            onSave={handleSaveCourse}
          />
        )}
      </GlassModal>

      {/* Add / Edit Calendar Event Modal */}
      <GlassModal
        open={eventModalOpen}
        onClose={() => {
          setEventModalOpen(false);
          setEditingEvent(null);
        }}
        title={editingEvent ? "Editar evento" : "Novo evento"}
        description="Registre provas, entregas ou simulados no seu calendário."
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setEventModalOpen(false);
                setEditingEvent(null);
              }}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.07]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form={EVENT_FORM_ID}
              className="rounded-full bg-[#BEF264] px-5 py-2 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {editingEvent ? "Salvar alterações" : "Adicionar evento"}
            </button>
          </div>
        }
      >
        {eventModalOpen && (
          <EventModalForm
            key={editingEvent?.id ?? `new-event-${selectedDateKey}`}
            initialEvent={editingEvent}
            defaultDateKey={selectedDateKey}
            subjects={state.subjects}
            onSave={handleSaveEvent}
          />
        )}
      </GlassModal>
    </div>
  );
}
