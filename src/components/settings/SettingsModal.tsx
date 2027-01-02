"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  LogOut,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Sun,
  Upload,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useStudy, type SettingsTabId } from "@/context/StudyContext";
import { useTheme } from "@/context/ThemeContext";
import { useCookieConsent } from "@/context/CookieConsentContext";
import {
  formatMinutesAsHours,
  toDateKey,
  WEEKDAY_FULL,
  WEEKDAY_SHORT,
} from "@/lib/date-utils";
import {
  parseBackupJson,
  STUDENT_TYPE_LABELS,
  studyRepository,
  type StudentType,
  type StudyAppState,
} from "@/lib/storage";
import { GlassModal } from "@/components/ui/GlassModal";

export interface SettingsModalProps {
  open?: boolean;
  onClose?: () => void;
}

const STUDENT_TYPES: StudentType[] = [
  "universitario",
  "concurseiro",
  "vestibulando",
  "outro",
];

/**
 * Explicit D S T Q Q S S display order mapped to internal activeDays[0..6]
 * where 0 = Segunda, 1 = Terça, 2 = Quarta, 3 = Quinta, 4 = Sexta, 5 = Sábado, 6 = Domingo.
 */
const WEEKDAY_TOGGLE_ITEMS = [
  { letter: "D", short: "Dom", full: "Domingo", index: 6 },
  { letter: "S", short: "Seg", full: "Segunda", index: 0 },
  { letter: "T", short: "Ter", full: "Terça", index: 1 },
  { letter: "Q", short: "Qua", full: "Quarta", index: 2 },
  { letter: "Q", short: "Qui", full: "Quinta", index: 3 },
  { letter: "S", short: "Sex", full: "Sexta", index: 4 },
  { letter: "S", short: "Sáb", full: "Sábado", index: 5 },
] as const;

const ORDERED_WEEKDAY_INDICES = [0, 1, 2, 3, 4, 5, 6] as const;
const MIN_DAY_HOURS = 0.5;
const MAX_DAY_HOURS = 14;
const STEP_HOURS = 0.5;

const FORM_ID = "creative-study-settings-form";

const SELECTED_NEUTRAL_PILL =
  "bg-slate-900/[0.08] text-slate-950 border-slate-900/[0.14] dark:bg-white/[0.12] dark:text-white dark:border-white/[0.15]";
const UNSELECTED_PILL =
  "border-[#E4E6EF] text-[var(--text-secondary)] hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.08] dark:hover:bg-white/[0.05]";

interface FormErrors {
  name?: string;
  activeDays?: string;
  focusMin?: string;
  shortBreakMin?: string;
  longBreakMin?: string;
}

function snapHalfHour(value: number): number {
  const clamped = Math.max(MIN_DAY_HOURS, Math.min(MAX_DAY_HOURS, value));
  return Math.round(clamped * 2) / 2;
}

function SettingsModalForm({ onClose }: { onClose: () => void }) {
  const {
    state,
    isSandbox,
    settingsTab,
    setSettingsTab,
    setIsSettingsOpen,
    syncStatus,
    updateProfile,
    importBackupState,
    resetWorkspace,
    setIsTutorialOpen,
  } = useStudy();
  const {
    user,
    isSupabaseEnabled,
    authEmail,
    openAuthModal,
    updateDisplayName,
    signOut,
  } = useAuth();
  const { theme, setTheme } = useTheme();
  const { openPreferences } = useCookieConsent();

  const [name, setName] = useState(state.profile.name);
  const [studentType, setStudentType] = useState<StudentType>(
    state.profile.studentType
  );
  const [activeDays, setActiveDays] = useState<
    [boolean, boolean, boolean, boolean, boolean, boolean, boolean]
  >(() => [...state.profile.activeDays]);
  const [dailyGoalHours, setDailyGoalHours] = useState<
    [number, number, number, number, number, number, number]
  >(() =>
    state.profile.dailyGoalHours.map((h) =>
      h > 0 ? snapHalfHour(h) : 2
    ) as [number, number, number, number, number, number, number]
  );

  const [focusMin, setFocusMin] = useState(
    String(state.profile.pomodoro.focusMin)
  );
  const [shortBreakMin, setShortBreakMin] = useState(
    String(state.profile.pomodoro.shortBreakMin)
  );
  const [longBreakMin, setLongBreakMin] = useState(
    String(state.profile.pomodoro.longBreakMin)
  );
  const [errors, setErrors] = useState<FormErrors>({});

  // Backup & reset state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<StudyAppState | null>(null);
  const [importFilename, setImportFilename] = useState("");
  const [backupMessage, setBackupMessage] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const activeDayIndices = useMemo(
    () => ORDERED_WEEKDAY_INDICES.filter((idx) => activeDays[idx]),
    [activeDays]
  );

  const weeklyTotalMinutes = useMemo(() => {
    let totalHours = 0;
    for (const idx of ORDERED_WEEKDAY_INDICES) {
      if (activeDays[idx]) {
        totalHours += dailyGoalHours[idx];
      }
    }
    return Math.round(totalHours * 60);
  }, [activeDays, dailyGoalHours]);

  const toggleWeekday = (dayIndex: number) => {
    setActiveDays((prev) => {
      const next = [...prev] as [
        boolean,
        boolean,
        boolean,
        boolean,
        boolean,
        boolean,
        boolean,
      ];
      next[dayIndex] = !next[dayIndex];
      return next;
    });
    if (errors.activeDays) {
      setErrors((prev) => ({ ...prev, activeDays: undefined }));
    }
  };

  const adjustDayHours = (dayIndex: number, delta: number) => {
    setDailyGoalHours((prev) => {
      const next = [...prev] as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      next[dayIndex] = snapHalfHour(next[dayIndex] + delta);
      return next;
    });
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: FormErrors = {};

    const cleanName = name.trim();
    if (!cleanName) {
      nextErrors.name = "Informe um nome para exibir no seu painel.";
    } else if (cleanName.length > 60) {
      nextErrors.name = "Use no máximo 60 caracteres.";
    }

    if (!activeDays.some(Boolean)) {
      nextErrors.activeDays = "Selecione pelo menos um dia ativo de estudo.";
    }

    const parsedFocus = Number(focusMin);
    if (!Number.isInteger(parsedFocus) || parsedFocus < 5 || parsedFocus > 120) {
      nextErrors.focusMin = "Use entre 5 e 120 min.";
    }

    const parsedShort = Number(shortBreakMin);
    if (!Number.isInteger(parsedShort) || parsedShort < 1 || parsedShort > 30) {
      nextErrors.shortBreakMin = "Use entre 1 e 30 min.";
    }

    const parsedLong = Number(longBreakMin);
    if (!Number.isInteger(parsedLong) || parsedLong < 5 || parsedLong > 60) {
      nextErrors.longBreakMin = "Use entre 5 e 60 min.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.name || nextErrors.activeDays) {
        setSettingsTab("rotina");
      } else {
        setSettingsTab("sistema");
      }
      return;
    }

    const normalizedHours = ORDERED_WEEKDAY_INDICES.map((idx) =>
      activeDays[idx] ? snapHalfHour(dailyGoalHours[idx]) : 0
    ) as [number, number, number, number, number, number, number];

    updateProfile({
      name: cleanName,
      studentType,
      activeDays,
      dailyGoalHours: normalizedHours,
      pomodoro: {
        focusMin: parsedFocus,
        shortBreakMin: parsedShort,
        longBreakMin: parsedLong,
      },
    });
    if (!isSandbox && user) {
      void updateDisplayName(cleanName);
    }
    onClose();
  };

  const handleExportJson = () => {
    const raw = studyRepository.exportJson(state);
    const blob = new Blob([raw], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `creative-study-backup-${toDateKey(new Date())}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setBackupMessage({
      kind: "success",
      text: "Backup JSON exportado com sucesso.",
    });
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const MAX_BACKUP_BYTES = 2 * 1024 * 1024;
    if (file.size > MAX_BACKUP_BYTES) {
      setPendingImport(null);
      setImportFilename("");
      setBackupMessage({
        kind: "error",
        text: "Arquivo muito grande (máximo 2 MB).",
      });
      return;
    }

    try {
      const text = await file.text();
      const result = parseBackupJson(text);
      if (!result.ok) {
        setPendingImport(null);
        setImportFilename("");
        setBackupMessage({ kind: "error", text: result.error });
        return;
      }
      setPendingImport(result.state);
      setImportFilename(file.name);
      setBackupMessage(null);
    } catch {
      setPendingImport(null);
      setBackupMessage({
        kind: "error",
        text: "Não foi possível ler o arquivo selecionado.",
      });
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    await importBackupState(pendingImport);
    setName(pendingImport.profile.name);
    setStudentType(pendingImport.profile.studentType);
    setActiveDays([...pendingImport.profile.activeDays]);
    setDailyGoalHours(
      pendingImport.profile.dailyGoalHours.map((h) =>
        h > 0 ? snapHalfHour(h) : 2
      ) as [number, number, number, number, number, number, number]
    );
    setFocusMin(String(pendingImport.profile.pomodoro.focusMin));
    setShortBreakMin(String(pendingImport.profile.pomodoro.shortBreakMin));
    setLongBreakMin(String(pendingImport.profile.pomodoro.longBreakMin));
    setPendingImport(null);
    setImportFilename("");
    setBackupMessage({
      kind: "success",
      text: "Backup importado e aplicado ao espaço de estudos.",
    });
  };

  const handleConfirmReset = async () => {
    await resetWorkspace();
    setConfirmingReset(false);
    setBackupMessage({
      kind: "success",
      text: isSandbox
        ? "Dados do simulador restaurados para o estado inicial."
        : "Espaço de estudos restaurado para os dados padrão.",
    });
    onClose();
  };

  const tabs: { id: SettingsTabId; label: string }[] = [
    { id: "rotina", label: "Rotina" },
    { id: "sistema", label: "Sistema" },
  ];

  const syncBadgeLabel =
    !isSupabaseEnabled || !user || isSandbox
      ? "Local"
      : syncStatus === "syncing"
        ? "Sincronizando..."
        : syncStatus === "error"
          ? "Falha na sincronização"
          : "Sincronizado na nuvem";

  return (
    <form
      id={FORM_ID}
      noValidate
      onSubmit={handleSubmit}
      className="space-y-6"
    >
      {/* 2 elevated-neutral tabs */}
      <div
        className="inline-flex rounded-full border border-[#E4E6EF] bg-black/[0.025] p-1 dark:border-white/[0.08] dark:bg-white/[0.03]"
        role="tablist"
        aria-label="Categorias de configurações"
      >
        {tabs.map((tab) => {
          const isSelected = settingsTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSettingsTab(tab.id)}
              className={[
                "rounded-full border px-4 py-1.5 text-xs font-medium transition-colors",
                isSelected
                  ? SELECTED_NEUTRAL_PILL
                  : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
              ].join(" ")}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ROTINA */}
      {settingsTab === "rotina" && (
        <div className="space-y-6" role="tabpanel" aria-label="Rotina">
          {/* Profile */}
          <section aria-labelledby="settings-profile-heading" className="space-y-4">
            <div>
              <h3
                id="settings-profile-heading"
                className="font-display text-sm font-semibold text-[var(--text-primary)]"
              >
                Perfil de estudante
              </h3>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Como você aparece no painel e qual é o seu momento de estudos.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-name"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Nome
              </label>
              <input
                id="settings-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) {
                    setErrors((prev) => ({ ...prev, name: undefined }));
                  }
                }}
                placeholder="Ex: Creativo"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "settings-name-error" : undefined}
                className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              {errors.name && (
                <p
                  id="settings-name-error"
                  role="alert"
                  className="text-xs text-rose-600 dark:text-rose-400"
                >
                  {errors.name}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-[var(--text-secondary)]">
                Tipo de estudante
              </span>
              <div
                className="flex flex-wrap gap-2"
                role="radiogroup"
                aria-label="Tipo de estudante"
              >
                {STUDENT_TYPES.map((typeKey) => {
                  const selected = studentType === typeKey;
                  return (
                    <button
                      key={typeKey}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setStudentType(typeKey)}
                      className={[
                        "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                        selected ? SELECTED_NEUTRAL_PILL : UNSELECTED_PILL,
                      ].join(" ")}
                    >
                      {STUDENT_TYPE_LABELS[typeKey]}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Active study weekdays */}
          <section
            aria-labelledby="settings-weekdays-heading"
            className="space-y-3 border-t border-[#E4E6EF] pt-5 dark:border-white/[0.08]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3
                  id="settings-weekdays-heading"
                  className="font-display text-sm font-semibold text-[var(--text-primary)]"
                >
                  Dias ativos de estudo
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Selecione em quais dias o gerador automático deve distribuir seus
                  blocos.
                </p>
              </div>
              <span className="tabular-nums rounded-full border border-[#E4E6EF] bg-slate-900/[0.04] px-3 py-1 text-xs font-medium text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.06]">
                {activeDayIndices.length}{" "}
                {activeDayIndices.length === 1 ? "dia ativo" : "dias ativos"}
              </span>
            </div>

            <div
              className="grid grid-cols-7 gap-2"
              role="group"
              aria-label="Dias da semana ativos"
            >
              {WEEKDAY_TOGGLE_ITEMS.map((item) => {
                const isActive = activeDays[item.index];
                return (
                  <button
                    key={item.short}
                    type="button"
                    aria-pressed={isActive}
                    aria-label={`${item.full} (${isActive ? "ativo" : "inativo"})`}
                    onClick={() => toggleWeekday(item.index)}
                    className={[
                      "flex flex-col items-center justify-center gap-0.5 rounded-2xl border py-2.5 transition-colors",
                      isActive ? SELECTED_NEUTRAL_PILL : UNSELECTED_PILL,
                    ].join(" ")}
                  >
                    <span className="font-display text-sm font-semibold leading-none">
                      {item.letter}
                    </span>
                    <span className="text-[10px] opacity-75">{item.short}</span>
                  </button>
                );
              })}
            </div>

            {errors.activeDays && (
              <p
                role="alert"
                className="text-xs text-rose-600 dark:text-rose-400"
              >
                {errors.activeDays}
              </p>
            )}
          </section>

          {/* Available hours per active day in 0.5h increments */}
          <section
            aria-labelledby="settings-hours-heading"
            className="space-y-3 border-t border-[#E4E6EF] pt-5 dark:border-white/[0.08]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3
                  id="settings-hours-heading"
                  className="font-display text-sm font-semibold text-[var(--text-primary)]"
                >
                  Horas livres por dia ativo
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Ajuste em intervalos de 30 minutos (de 30min até 14h por dia).
                </p>
              </div>
              <span className="tabular-nums rounded-full border border-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-lime-text)]">
                Total semanal: {formatMinutesAsHours(weeklyTotalMinutes)}
              </span>
            </div>

            {activeDayIndices.length === 0 ? (
              <div className="cs-subcard rounded-2xl p-4 text-center text-xs text-[var(--text-muted)]">
                Ative pelo menos um dia acima para definir suas horas disponíveis.
              </div>
            ) : (
              <div className="space-y-2">
                {activeDayIndices.map((dayIdx) => {
                  const hours = dailyGoalHours[dayIdx];
                  const minutes = Math.round(hours * 60);
                  return (
                    <div
                      key={dayIdx}
                      className="cs-subcard flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="inline-flex h-7 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E4E6EF] bg-black/[0.03] text-xs font-medium text-[var(--text-secondary)] dark:border-white/[0.08] dark:bg-white/[0.04]">
                          {WEEKDAY_SHORT[dayIdx]}
                        </span>
                        <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {WEEKDAY_FULL[dayIdx]}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => adjustDayHours(dayIdx, -STEP_HOURS)}
                          disabled={hours <= MIN_DAY_HOURS}
                          aria-label={`Diminuir 30 minutos de ${WEEKDAY_FULL[dayIdx]}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E6EF] bg-black/[0.025] text-[var(--text-primary)] transition-colors hover:bg-black/[0.06] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>

                        <span className="tabular-nums w-16 text-center text-sm font-semibold text-[var(--text-primary)]">
                          {formatMinutesAsHours(minutes)}
                        </span>

                        <button
                          type="button"
                          onClick={() => adjustDayHours(dayIdx, STEP_HOURS)}
                          disabled={hours >= MAX_DAY_HOURS}
                          aria-label={`Aumentar 30 minutos de ${WEEKDAY_FULL[dayIdx]}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E6EF] bg-black/[0.025] text-[var(--text-primary)] transition-colors hover:bg-black/[0.06] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: SISTEMA */}
      {settingsTab === "sistema" && (
        <div className="space-y-6" role="tabpanel" aria-label="Sistema">
          {/* Default Pomodoro durations */}
          <section aria-labelledby="settings-pomodoro-heading" className="space-y-4">
            <div>
              <h3
                id="settings-pomodoro-heading"
                className="font-display text-sm font-semibold text-[var(--text-primary)]"
              >
                Durações padrão do Pomodoro
              </h3>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Minutos carregados automaticamente no Estúdio de foco.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="cs-subcard space-y-1.5 rounded-2xl p-3.5">
                <label
                  htmlFor="settings-pomo-focus"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Foco (min)
                </label>
                <input
                  id="settings-pomo-focus"
                  type="number"
                  inputMode="numeric"
                  min="5"
                  max="120"
                  value={focusMin}
                  onChange={(e) => {
                    setFocusMin(e.target.value);
                    if (errors.focusMin) {
                      setErrors((prev) => ({ ...prev, focusMin: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(errors.focusMin)}
                  className="cs-input tabular-nums w-full rounded-xl px-3 py-2 text-sm"
                />
                {errors.focusMin && (
                  <p
                    role="alert"
                    className="text-xs text-rose-600 dark:text-rose-400"
                  >
                    {errors.focusMin}
                  </p>
                )}
              </div>

              <div className="cs-subcard space-y-1.5 rounded-2xl p-3.5">
                <label
                  htmlFor="settings-pomo-short"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Pausa curta (min)
                </label>
                <input
                  id="settings-pomo-short"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="30"
                  value={shortBreakMin}
                  onChange={(e) => {
                    setShortBreakMin(e.target.value);
                    if (errors.shortBreakMin) {
                      setErrors((prev) => ({
                        ...prev,
                        shortBreakMin: undefined,
                      }));
                    }
                  }}
                  aria-invalid={Boolean(errors.shortBreakMin)}
                  className="cs-input tabular-nums w-full rounded-xl px-3 py-2 text-sm"
                />
                {errors.shortBreakMin && (
                  <p
                    role="alert"
                    className="text-xs text-rose-600 dark:text-rose-400"
                  >
                    {errors.shortBreakMin}
                  </p>
                )}
              </div>

              <div className="cs-subcard space-y-1.5 rounded-2xl p-3.5">
                <label
                  htmlFor="settings-pomo-long"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Pausa longa (min)
                </label>
                <input
                  id="settings-pomo-long"
                  type="number"
                  inputMode="numeric"
                  min="5"
                  max="60"
                  value={longBreakMin}
                  onChange={(e) => {
                    setLongBreakMin(e.target.value);
                    if (errors.longBreakMin) {
                      setErrors((prev) => ({
                        ...prev,
                        longBreakMin: undefined,
                      }));
                    }
                  }}
                  aria-invalid={Boolean(errors.longBreakMin)}
                  className="cs-input tabular-nums w-full rounded-xl px-3 py-2 text-sm"
                />
                {errors.longBreakMin && (
                  <p
                    role="alert"
                    className="text-xs text-rose-600 dark:text-rose-400"
                  >
                    {errors.longBreakMin}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Theme toggle pills */}
          <section
            aria-labelledby="settings-theme-heading"
            className="space-y-3 border-t border-[#E4E6EF] pt-5 dark:border-white/[0.08]"
          >
            <div>
              <h3
                id="settings-theme-heading"
                className="font-display text-sm font-semibold text-[var(--text-primary)]"
              >
                Aparência
              </h3>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Alterne entre o modo escuro atmosférico e o modo claro limpo.
              </p>
            </div>

            <div
              className="flex flex-wrap gap-2"
              role="radiogroup"
              aria-label="Tema da interface"
            >
              <button
                type="button"
                role="radio"
                aria-checked={theme === "dark"}
                onClick={() => setTheme("dark")}
                className={[
                  "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium transition-colors",
                  theme === "dark" ? SELECTED_NEUTRAL_PILL : UNSELECTED_PILL,
                ].join(" ")}
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Escuro</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={theme === "light"}
                onClick={() => setTheme("light")}
                className={[
                  "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium transition-colors",
                  theme === "light" ? SELECTED_NEUTRAL_PILL : UNSELECTED_PILL,
                ].join(" ")}
              >
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Claro</span>
              </button>
            </div>
          </section>

          {/* Cloud sync status */}
          <section
            aria-labelledby="settings-sync-heading"
            className="space-y-3 border-t border-[#E4E6EF] pt-5 dark:border-white/[0.08]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3
                  id="settings-sync-heading"
                  className="font-display text-sm font-semibold text-[var(--text-primary)]"
                >
                  Sincronização na nuvem
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Mantenha seu progresso sincronizado entre computador e celular.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-slate-900/[0.04] px-3 py-1 text-xs font-medium text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.06]">
                {user && isSupabaseEnabled && !isSandbox ? (
                  syncStatus === "syncing" ? (
                    <RefreshCw
                      className="h-3.5 w-3.5 animate-spin text-[var(--accent-lime-text)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Cloud
                      className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                  )
                ) : (
                  <CloudOff
                    className="h-3.5 w-3.5 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                )}
                <span>{syncBadgeLabel}</span>
              </span>
            </div>

            <div className="cs-subcard flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
              <div className="min-w-0 flex-1 space-y-1">
                {isSandbox ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    No modo simulador as alterações ficam apenas em memória.
                    Crie uma conta gratuita para salvar e sincronizar.
                  </p>
                ) : !isSupabaseEnabled ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    Modo local ativo. Seus estudos ficam salvos no navegador e
                    podem ser levados para outro dispositivo via backup JSON.
                  </p>
                ) : user ? (
                  <>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      Conta conectada: {authEmail}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Alterações são salvas localmente e sincronizadas
                      automaticamente na nuvem.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      Salvando apenas neste navegador
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Conecte uma conta gratuita para acessar sua semana em
                      qualquer dispositivo.
                    </p>
                  </>
                )}
              </div>

              {isSupabaseEnabled && !isSandbox && !user && (
                <button
                  type="button"
                  onClick={() => {
                    setIsSettingsOpen(false);
                    openAuthModal("login");
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-slate-900/[0.13] dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white dark:hover:bg-white/[0.18]"
                >
                  <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Conectar conta</span>
                </button>
              )}

              {isSupabaseEnabled && !isSandbox && user && (
                <button
                  type="button"
                  onClick={() => {
                    void signOut();
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-rose-500/25 px-3.5 py-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-400"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Desconectar</span>
                </button>
              )}
            </div>
          </section>

          {/* JSON Backup & Reset */}
          <section
            aria-labelledby="settings-backup-heading"
            className="space-y-4 border-t border-[#E4E6EF] pt-5 dark:border-white/[0.08]"
          >
            <div>
              <h3
                id="settings-backup-heading"
                className="font-display text-sm font-semibold text-[var(--text-primary)]"
              >
                Backup JSON e restauração
              </h3>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Exporte seus dados em JSON a qualquer momento ou restaure um
                arquivo salvo anteriormente.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-2 rounded-full border border-[#E4E6EF] bg-black/[0.025] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-black/[0.06] dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Exportar backup (.json)</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-full border border-[#E4E6EF] bg-black/[0.025] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-black/[0.06] dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Importar backup (.json)</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="sr-only"
                aria-label="Selecionar arquivo JSON de backup"
              />

              {!confirmingReset ? (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingReset(true);
                    setPendingImport(null);
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-rose-500/25 px-4 py-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Resetar espaço</span>
                </button>
              ) : (
                <div className="cs-subcard flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl p-3">
                  <span className="text-xs text-[var(--text-secondary)]">
                    Substituir seus dados atuais pelos iniciais?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmReset}
                      className="rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-rose-500"
                    >
                      Confirmar reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingReset(false)}
                      className="rounded-full border border-[#E4E6EF] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] dark:border-white/[0.10]"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>

            {pendingImport && (
              <div className="cs-subcard space-y-3 rounded-2xl p-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Prévia do backup: {importFilename}
                  </p>
                  <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                    Perfil {pendingImport.profile.name} (
                    {pendingImport.subjects.length} matérias,{" "}
                    {pendingImport.studyBlocks.length} blocos,{" "}
                    {pendingImport.reviews.length} revisões,{" "}
                    {pendingImport.studySessions.length} sessões).
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${SELECTED_NEUTRAL_PILL}`}
                  >
                    Confirmar importação
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingImport(null);
                      setImportFilename("");
                    }}
                    className="rounded-full border border-[#E4E6EF] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:border-white/[0.10]"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            {backupMessage && (
              <div
                role="status"
                className={[
                  "flex items-center gap-2 rounded-xl px-3 py-2 text-xs",
                  backupMessage.kind === "success"
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-500/10 text-rose-600 dark:text-rose-400",
                ].join(" ")}
              >
                {backupMessage.kind === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{backupMessage.text}</span>
              </div>
            )}
          </section>

          <section className="space-y-2.5 border-t border-[#E4E6EF] pt-5 dark:border-white/[0.08]">
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Privacidade e documentos legais
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/privacidade"
                onClick={onClose}
                className="rounded-full border border-[#E4E6EF] bg-black/[0.025] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
              >
                Privacidade
              </Link>
              <Link
                href="/termos"
                onClick={onClose}
                className="rounded-full border border-[#E4E6EF] bg-black/[0.025] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
              >
                Termos de Uso
              </Link>
              <Link
                href="/cookies"
                onClick={onClose}
                className="rounded-full border border-[#E4E6EF] bg-black/[0.025] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
              >
                Cookies
              </Link>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setIsTutorialOpen(true);
                }}
                className="rounded-full border border-[#E4E6EF] bg-black/[0.025] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.08] cursor-pointer"
              >
                Tutorial rápido
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openPreferences();
                }}
                className="rounded-full border border-[#E4E6EF] bg-black/[0.025] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.08] cursor-pointer"
              >
                Preferências de cookies
              </button>
            </div>
          </section>
        </div>
      )}
    </form>
  );
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { isSettingsOpen, setIsSettingsOpen } = useStudy();
  const resolvedOpen = open ?? isSettingsOpen;
  const handleClose = onClose ?? (() => setIsSettingsOpen(false));

  return (
    <GlassModal
      open={resolvedOpen}
      onClose={handleClose}
      title="Configurações"
      description="Ajuste sua rotina semanal, preferências do Pomodoro, tema e backups."
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-full border border-[#E4E6EF] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form={FORM_ID}
            className="rounded-full bg-[#B8FF00] px-5 py-2 text-sm font-semibold text-[#09090B] shadow-none transition-colors hover:bg-[#c5ff29] disabled:bg-slate-900/[0.08] disabled:text-slate-400 disabled:hover:bg-slate-900/[0.08] dark:disabled:bg-white/[0.08] dark:disabled:text-zinc-500 dark:disabled:hover:bg-white/[0.08] disabled:cursor-not-allowed"
          >
            Salvar alterações
          </button>
        </div>
      }
    >
      <SettingsModalForm
        key={resolvedOpen ? "settings-open" : "settings-closed"}
        onClose={handleClose}
      />
    </GlassModal>
  );
}
