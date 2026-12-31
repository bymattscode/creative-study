"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  RotateCcw,
  Upload,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { toDateKey, WEEKDAY_SHORT } from "@/lib/date-utils";
import {
  CLASSIC_REVIEW_INTERVALS,
  parseBackupJson,
  STUDENT_TYPE_LABELS,
  studyRepository,
  type ReviewModelMode,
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
  "livre",
];

const FORM_ID = "creative-study-settings-form";

interface FormErrors {
  name?: string;
  dailyGoalHours?: string;
  focusMin?: string;
  shortBreakMin?: string;
  longBreakMin?: string;
  customIntervals?: string;
}

function parseIntervalsString(raw: string): number[] | null {
  const tokens = raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  if (tokens.length === 0 || tokens.length > 8) return null;

  const numbers: number[] = [];
  for (const token of tokens) {
    if (!/^\d+$/.test(token)) return null;
    const n = Number(token);
    if (!Number.isInteger(n) || n < 1 || n > 365) return null;
    numbers.push(n);
  }
  return numbers;
}

function SettingsModalForm({ onClose }: { onClose: () => void }) {
  const {
    state,
    isSandbox,
    updateProfile,
    importBackupState,
    resetWorkspace,
  } = useStudy();

  const [name, setName] = useState(state.profile.name);
  const [studentType, setStudentType] = useState<StudentType>(
    state.profile.studentType
  );
  const [dailyGoalInputs, setDailyGoalInputs] = useState<string[]>(() =>
    state.profile.dailyGoalHours.map((h) => String(h))
  );
  const [focusMin, setFocusMin] = useState(String(state.profile.pomodoro.focusMin));
  const [shortBreakMin, setShortBreakMin] = useState(
    String(state.profile.pomodoro.shortBreakMin)
  );
  const [longBreakMin, setLongBreakMin] = useState(
    String(state.profile.pomodoro.longBreakMin)
  );
  const [reviewModel, setReviewModel] = useState<ReviewModelMode>(
    state.profile.reviewModel
  );
  const [customIntervalsInput, setCustomIntervalsInput] = useState(
    state.profile.customReviewIntervals.join(", ")
  );
  const [errors, setErrors] = useState<FormErrors>({});

  // Backup & reset state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<StudyAppState | null>(null);
  const [importFilename, setImportFilename] = useState<string>("");
  const [backupMessage, setBackupMessage] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const weeklyGoalTotal = useMemo(() => {
    return dailyGoalInputs.reduce((sum, raw) => {
      const n = Number(raw.replace(",", "."));
      return Number.isFinite(n) && n >= 0 ? sum + n : sum;
    }, 0);
  }, [dailyGoalInputs]);

  const parsedCustomPreview = useMemo(
    () => parseIntervalsString(customIntervalsInput),
    [customIntervalsInput]
  );

  const handleDailyGoalChange = (index: number, nextValue: string) => {
    setDailyGoalInputs((prev) =>
      prev.map((item, idx) => (idx === index ? nextValue : item))
    );
    if (errors.dailyGoalHours) {
      setErrors((prev) => ({ ...prev, dailyGoalHours: undefined }));
    }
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

    const parsedGoals: number[] = [];
    for (let i = 0; i < 7; i++) {
      const val = Number((dailyGoalInputs[i] ?? "").replace(",", "."));
      if (!Number.isFinite(val) || val < 0 || val > 16) {
        nextErrors.dailyGoalHours =
          "Informe valores entre 0 e 16 horas para cada dia da semana.";
        break;
      }
      parsedGoals.push(Math.round(val * 10) / 10);
    }

    const parsedFocus = Number(focusMin);
    if (!Number.isInteger(parsedFocus) || parsedFocus < 5 || parsedFocus > 120) {
      nextErrors.focusMin = "Entre 5 e 120 min.";
    }

    const parsedShort = Number(shortBreakMin);
    if (!Number.isInteger(parsedShort) || parsedShort < 1 || parsedShort > 30) {
      nextErrors.shortBreakMin = "Entre 1 e 30 min.";
    }

    const parsedLong = Number(longBreakMin);
    if (!Number.isInteger(parsedLong) || parsedLong < 5 || parsedLong > 60) {
      nextErrors.longBreakMin = "Entre 5 e 60 min.";
    }

    let finalCustomIntervals = state.profile.customReviewIntervals;
    if (reviewModel === "custom") {
      const parsed = parseIntervalsString(customIntervalsInput);
      if (!parsed) {
        nextErrors.customIntervals =
          "Use de 1 a 8 números inteiros (entre 1 e 365) separados por vírgula. Ex: 1, 3, 7, 15, 30.";
      } else {
        finalCustomIntervals = parsed;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    updateProfile({
      name: cleanName,
      studentType,
      dailyGoalHours: parsedGoals as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ],
      pomodoro: {
        focusMin: parsedFocus,
        shortBreakMin: parsedShort,
        longBreakMin: parsedLong,
      },
      reviewModel,
      customReviewIntervals: finalCustomIntervals,
    });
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
    setDailyGoalInputs(pendingImport.profile.dailyGoalHours.map(String));
    setFocusMin(String(pendingImport.profile.pomodoro.focusMin));
    setShortBreakMin(String(pendingImport.profile.pomodoro.shortBreakMin));
    setLongBreakMin(String(pendingImport.profile.pomodoro.longBreakMin));
    setReviewModel(pendingImport.profile.reviewModel);
    setCustomIntervalsInput(
      pendingImport.profile.customReviewIntervals.join(", ")
    );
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

  return (
    <form
      id={FORM_ID}
      noValidate
      onSubmit={handleSubmit}
      className="space-y-6"
    >
      {/* Section 1: Profile */}
      <section aria-labelledby="settings-profile-heading" className="space-y-4">
        <div>
          <h3
            id="settings-profile-heading"
            className="font-display text-sm font-semibold text-[var(--text-primary)]"
          >
            Perfil
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Como você gostaria de ser chamado e qual é o seu foco atual.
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
              if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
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
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Tipo de estudante">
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
                    selected
                      ? "bg-slate-900/[0.08] text-slate-950 border-slate-900/[0.14] dark:bg-white/[0.12] dark:text-white dark:border-white/[0.15]"
                      : "border-black/[0.08] text-[var(--text-secondary)] hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.08] dark:hover:bg-white/[0.05]",
                  ].join(" ")}
                >
                  {STUDENT_TYPE_LABELS[typeKey]}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 2: Daily hours goal */}
      <section
        aria-labelledby="settings-goals-heading"
        className="space-y-4 border-t border-black/[0.08] pt-5 dark:border-white/[0.08]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3
              id="settings-goals-heading"
              className="font-display text-sm font-semibold text-[var(--text-primary)]"
            >
              Meta de horas por dia da semana
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Defina quantas horas líquidas pretende estudar de segunda a domingo.
            </p>
          </div>
          <span className="tabular-nums rounded-full border border-black/[0.08] bg-slate-900/[0.05] px-3 py-1 text-xs font-medium text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.07]">
            Total semanal: {Number(weeklyGoalTotal.toFixed(1))}h
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {WEEKDAY_SHORT.map((dayLabel, idx) => (
            <div key={dayLabel} className="space-y-1">
              <label
                htmlFor={`settings-goal-${idx}`}
                className="block text-center text-xs font-medium text-[var(--text-secondary)]"
              >
                {dayLabel}
              </label>
              <input
                id={`settings-goal-${idx}`}
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0"
                max="16"
                value={dailyGoalInputs[idx] ?? "0"}
                onChange={(e) => handleDailyGoalChange(idx, e.target.value)}
                aria-invalid={Boolean(errors.dailyGoalHours)}
                className="cs-input tabular-nums w-full rounded-xl px-2 py-2 text-center text-sm"
              />
            </div>
          ))}
        </div>
        {errors.dailyGoalHours && (
          <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
            {errors.dailyGoalHours}
          </p>
        )}
      </section>

      {/* Section 3: Pomodoro defaults */}
      <section
        aria-labelledby="settings-pomodoro-heading"
        className="space-y-4 border-t border-black/[0.08] pt-5 dark:border-white/[0.08]"
      >
        <div>
          <h3
            id="settings-pomodoro-heading"
            className="font-display text-sm font-semibold text-[var(--text-primary)]"
          >
            Duração padrão do Pomodoro
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Minutos aplicados automaticamente ao abrir o Estúdio de foco.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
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
                if (errors.focusMin)
                  setErrors((prev) => ({ ...prev, focusMin: undefined }));
              }}
              aria-invalid={Boolean(errors.focusMin)}
              className="cs-input tabular-nums w-full rounded-xl px-3.5 py-2 text-sm"
            />
            {errors.focusMin && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {errors.focusMin}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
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
                if (errors.shortBreakMin)
                  setErrors((prev) => ({ ...prev, shortBreakMin: undefined }));
              }}
              aria-invalid={Boolean(errors.shortBreakMin)}
              className="cs-input tabular-nums w-full rounded-xl px-3.5 py-2 text-sm"
            />
            {errors.shortBreakMin && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {errors.shortBreakMin}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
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
                if (errors.longBreakMin)
                  setErrors((prev) => ({ ...prev, longBreakMin: undefined }));
              }}
              aria-invalid={Boolean(errors.longBreakMin)}
              className="cs-input tabular-nums w-full rounded-xl px-3.5 py-2 text-sm"
            />
            {errors.longBreakMin && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {errors.longBreakMin}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Section 4: Spaced repetition model */}
      <section
        aria-labelledby="settings-review-heading"
        className="space-y-4 border-t border-black/[0.08] pt-5 dark:border-white/[0.08]"
      >
        <div>
          <h3
            id="settings-review-heading"
            className="font-display text-sm font-semibold text-[var(--text-primary)]"
          >
            Modelo de revisão espaçada
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Intervalos em dias utilizados ao agendar novas revisões.
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Modelo de revisão">
          <button
            type="button"
            role="radio"
            aria-checked={reviewModel === "classic"}
            onClick={() => {
              setReviewModel("classic");
              setErrors((prev) => ({ ...prev, customIntervals: undefined }));
            }}
            className={[
              "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
              reviewModel === "classic"
                ? "bg-slate-900/[0.08] text-slate-950 border-slate-900/[0.14] dark:bg-white/[0.12] dark:text-white dark:border-white/[0.15]"
                : "border-black/[0.08] text-[var(--text-secondary)] hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.08] dark:hover:bg-white/[0.05]",
            ].join(" ")}
          >
            Clássico ({CLASSIC_REVIEW_INTERVALS.join(" / ")} dias)
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={reviewModel === "custom"}
            onClick={() => setReviewModel("custom")}
            className={[
              "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
              reviewModel === "custom"
                ? "bg-slate-900/[0.08] text-slate-950 border-slate-900/[0.14] dark:bg-white/[0.12] dark:text-white dark:border-white/[0.15]"
                : "border-black/[0.08] text-[var(--text-secondary)] hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.08] dark:hover:bg-white/[0.05]",
            ].join(" ")}
          >
            Personalizado
          </button>
        </div>

        {reviewModel === "custom" && (
          <div className="space-y-2">
            <label
              htmlFor="settings-custom-intervals"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Intervalos em dias (separados por vírgula)
            </label>
            <input
              id="settings-custom-intervals"
              type="text"
              value={customIntervalsInput}
              onChange={(e) => {
                setCustomIntervalsInput(e.target.value);
                if (errors.customIntervals)
                  setErrors((prev) => ({ ...prev, customIntervals: undefined }));
              }}
              placeholder="1, 3, 7, 15, 30"
              aria-invalid={Boolean(errors.customIntervals)}
              className="cs-input tabular-nums w-full rounded-xl px-3.5 py-2 text-sm"
            />
            {parsedCustomPreview && !errors.customIntervals && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <span>Ciclo ativo:</span>
                {parsedCustomPreview.map((days, idx) => (
                  <span
                    key={`${days}-${idx}`}
                    className="tabular-nums rounded-full border border-black/[0.08] bg-black/[0.03] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] dark:border-white/[0.08] dark:bg-white/[0.04]"
                  >
                    D+{days}
                  </span>
                ))}
              </div>
            )}
            {errors.customIntervals && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {errors.customIntervals}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Section 5: JSON Backup & Reset */}
      <section
        aria-labelledby="settings-backup-heading"
        className="space-y-4 border-t border-black/[0.08] pt-5 dark:border-white/[0.08]"
      >
        <div>
          <h3
            id="settings-backup-heading"
            className="font-display text-sm font-semibold text-[var(--text-primary)]"
          >
            Backup JSON e dados locais
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Seus estudos ficam salvos localmente no navegador. Exporte uma cópia sempre que quiser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 rounded-full border border-black/[0.10] bg-black/[0.03] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-black/[0.06] dark:border-white/[0.10] dark:bg-white/[0.05] dark:hover:bg-white/[0.09]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exportar backup (.json)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-full border border-black/[0.10] bg-black/[0.03] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-black/[0.06] dark:border-white/[0.10] dark:bg-white/[0.05] dark:hover:bg-white/[0.09]"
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
              <span>Restaurar dados padrão</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[var(--text-secondary)]">
                Substituir seus dados atuais pelos iniciais?
              </span>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-rose-500"
              >
                Confirmar restauração
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="rounded-full border border-black/[0.10] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] dark:border-white/[0.10]"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>

        {pendingImport && (
          <div className="space-y-3 rounded-2xl border border-black/[0.10] bg-black/[0.025] p-3.5 dark:border-white/[0.10] dark:bg-white/[0.03]">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Prévia do backup: {importFilename}
              </p>
              <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                Perfil {pendingImport.profile.name} ({pendingImport.subjects.length} matérias,{" "}
                {pendingImport.studyBlocks.length} blocos,{" "}
                {pendingImport.reviews.length} revisões,{" "}
                {pendingImport.flashcards.length} flashcards,{" "}
                {pendingImport.studySessions.length} sessões).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleConfirmImport}
                className="rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-slate-900/[0.12] dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white dark:hover:bg-white/[0.18]"
              >
                Confirmar importação
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingImport(null);
                  setImportFilename("");
                }}
                className="rounded-full border border-black/[0.08] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:border-white/[0.08]"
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
      description="Personalize seu perfil, metas semanais, ciclos Pomodoro e backup local."
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form={FORM_ID}
            className="rounded-full bg-[#BEF264] px-5 py-2 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Salvar alterações
          </button>
        </div>
      }
    >
      <SettingsModalForm key={resolvedOpen ? "open" : "closed"} onClose={handleClose} />
    </GlassModal>
  );
}
