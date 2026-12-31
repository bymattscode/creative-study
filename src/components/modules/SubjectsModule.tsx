"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  BookOpen,
  Check,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useStudy } from "@/context/StudyContext";
import { SUBJECT_COLORS, type Subject } from "@/lib/storage";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassModal } from "@/components/ui/GlassModal";

const SUBJECT_FORM_ID = "creative-study-subject-form";

interface SubjectFormErrors {
  name?: string;
}

interface SubjectModalFormProps {
  initialSubject: Subject | null;
  onSave: (payload: { name: string; color: string }) => void;
}

function SubjectModalForm({ initialSubject, onSave }: SubjectModalFormProps) {
  const [name, setName] = useState(initialSubject?.name ?? "");
  const [color, setColor] = useState<string>(
    initialSubject?.color ?? SUBJECT_COLORS[0].hex
  );
  const [errors, setErrors] = useState<SubjectFormErrors>({});

  const selectedColorMeta = useMemo(
    () => SUBJECT_COLORS.find((item) => item.hex === color) ?? SUBJECT_COLORS[0],
    [color]
  );

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = name.trim();
    const nextErrors: SubjectFormErrors = {};

    if (!cleanName) {
      nextErrors.name = "Informe o nome da matéria.";
    } else if (cleanName.length > 60) {
      nextErrors.name = "Use no máximo 60 caracteres.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave({ name: cleanName, color });
  };

  return (
    <form
      id={SUBJECT_FORM_ID}
      noValidate
      onSubmit={handleSubmit}
      className="space-y-5"
    >
      <div className="space-y-1.5">
        <label
          htmlFor="subject-name-input"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Nome da matéria
        </label>
        <input
          id="subject-name-input"
          type="text"
          value={name}
          maxLength={70}
          placeholder="Ex: Cálculo II, Direito Constitucional"
          onChange={(event) => {
            setName(event.target.value);
            if (errors.name) setErrors({});
          }}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "subject-name-error" : undefined}
          className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm"
        />
        {errors.name && (
          <p
            id="subject-name-error"
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.name}</span>
          </p>
        )}
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-[var(--text-primary)]">
            Cor de identificação
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: color }}
              aria-hidden="true"
            />
            {selectedColorMeta.label}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Cor da matéria"
          className="flex flex-wrap items-center gap-2.5"
        >
          {SUBJECT_COLORS.map((swatch) => {
            const isSelected = swatch.hex === color;
            return (
              <button
                key={swatch.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={swatch.label}
                onClick={() => setColor(swatch.hex)}
                className={[
                  "relative flex h-9 w-9 items-center justify-center rounded-full border transition-transform duration-150 hover:scale-105",
                  isSelected
                    ? "border-slate-950/35 ring-2 ring-slate-950/20 dark:border-white/50 dark:ring-white/25"
                    : "border-black/[0.08] dark:border-white/[0.12]",
                ].join(" ")}
                style={{ backgroundColor: swatch.hex }}
              >
                {isSelected && (
                  <Check
                    className="h-4 w-4 text-[#09090B]"
                    strokeWidth={2.5}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </form>
  );
}

interface SubjectCardProps {
  subject: Subject;
  onEdit: (subject: Subject) => void;
  onRequestDelete: (subject: Subject) => void;
  onFocus: (subjectId: string) => void;
  onAddTopic: (subjectId: string, title: string) => void;
  onToggleTopic: (subjectId: string, topicId: string) => void;
  onDeleteTopic: (subjectId: string, topicId: string) => void;
}

function SubjectCard({
  subject,
  onEdit,
  onRequestDelete,
  onFocus,
  onAddTopic,
  onToggleTopic,
  onDeleteTopic,
}: SubjectCardProps) {
  const [newTopic, setNewTopic] = useState("");
  const [topicError, setTopicError] = useState<string | null>(null);

  const totalTopics = subject.topics.length;
  const completedTopics = subject.topics.filter((t) => t.completed).length;
  const masteryPct =
    totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  const handleAddTopicSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = newTopic.trim();
    if (!clean) {
      setTopicError("Digite o nome do tópico para adicionar.");
      return;
    }
    if (clean.length > 100) {
      setTopicError("Use no máximo 100 caracteres.");
      return;
    }
    onAddTopic(subject.id, clean);
    setNewTopic("");
    setTopicError(null);
  };

  return (
    <GlassCard className="flex flex-col justify-between gap-5">
      <div className="space-y-4">
        {/* Card header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="mt-0.5 h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: subject.color }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-semibold tracking-tight text-[var(--text-primary)]">
                {subject.name}
              </h2>
              <p className="tabular-nums text-xs text-[var(--text-secondary)]">
                {completedTopics} de {totalTopics}{" "}
                {totalTopics === 1 ? "tópico dominado" : "tópicos dominados"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onFocus(subject.id)}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-black/[0.03] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-black/[0.16] hover:bg-black/[0.06] dark:border-white/[0.10] dark:bg-white/[0.05] dark:hover:border-white/[0.18] dark:hover:bg-white/[0.10]"
            >
              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
              <span>Focar</span>
            </button>

            <button
              type="button"
              onClick={() => onEdit(subject)}
              aria-label={`Editar ${subject.name}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] dark:hover:bg-white/[0.07]"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onRequestDelete(subject)}
              aria-label={`Excluir ${subject.name}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Mastery bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-secondary)]">Domínio</span>
            <span className="tabular-nums font-medium text-[var(--text-primary)]">
              {masteryPct}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={masteryPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Domínio em ${subject.name}`}
            className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]"
          >
            <motion.div
              initial={false}
              animate={{ width: `${masteryPct}%` }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="h-full rounded-full"
              style={{ backgroundColor: subject.color }}
            />
          </div>
        </div>

        {/* Topic checklist */}
        <div className="border-t border-black/[0.06] pt-3 dark:border-white/[0.07]">
          {subject.topics.length === 0 ? (
            <p className="py-2 text-xs text-[var(--text-muted)]">
              Nenhum tópico listado ainda. Adicione o primeiro abaixo para acompanhar seu domínio.
            </p>
          ) : (
            <ul className="space-y-1" aria-label={`Tópicos de ${subject.name}`}>
              <AnimatePresence initial={false}>
                {subject.topics.map((topic) => (
                  <motion.li
                    key={topic.id}
                    layout
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.16 }}
                    className="group flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTopic(subject.id, topic.id)}
                      aria-pressed={topic.completed}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <span
                        className={[
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition-colors",
                          topic.completed
                            ? "border-transparent text-[#09090B]"
                            : "border-black/[0.18] bg-transparent dark:border-white/[0.22]",
                        ].join(" ")}
                        style={
                          topic.completed
                            ? { backgroundColor: subject.color }
                            : undefined
                        }
                        aria-hidden="true"
                      >
                        {topic.completed && (
                          <Check className="h-3 w-3" strokeWidth={2.75} />
                        )}
                      </span>
                      <span
                        className={[
                          "truncate text-sm transition-colors",
                          topic.completed
                            ? "text-[var(--text-muted)] line-through"
                            : "text-[var(--text-primary)]",
                        ].join(" ")}
                      >
                        {topic.title}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteTopic(subject.id, topic.id)}
                      aria-label={`Remover tópico ${topic.title}`}
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] opacity-70 transition-all hover:bg-rose-500/10 hover:text-rose-600 hover:opacity-100 focus-visible:opacity-100 dark:hover:text-rose-400 sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </div>

      {/* Inline quick-add topic form */}
      <form
        noValidate
        onSubmit={handleAddTopicSubmit}
        className="space-y-1.5 border-t border-black/[0.06] pt-3.5 dark:border-white/[0.07]"
      >
        <div className="flex items-center gap-2">
          <label htmlFor={`add-topic-${subject.id}`} className="sr-only">
            Novo tópico para {subject.name}
          </label>
          <input
            id={`add-topic-${subject.id}`}
            type="text"
            value={newTopic}
            maxLength={110}
            placeholder="Adicionar tópico..."
            onChange={(event) => {
              setNewTopic(event.target.value);
              if (topicError) setTopicError(null);
            }}
            aria-invalid={Boolean(topicError)}
            aria-describedby={
              topicError ? `add-topic-error-${subject.id}` : undefined
            }
            className="cs-input min-w-0 flex-1 rounded-xl px-3 py-2 text-sm"
          />
          <button
            type="submit"
            aria-label={`Adicionar tópico em ${subject.name}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-3.5 py-2 text-xs font-medium text-slate-950 transition-colors hover:bg-slate-900/[0.12] dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white dark:hover:bg-white/[0.18]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Adicionar</span>
          </button>
        </div>
        {topicError && (
          <p
            id={`add-topic-error-${subject.id}`}
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{topicError}</span>
          </p>
        )}
      </form>
    </GlassCard>
  );
}

export function SubjectsModule() {
  const {
    state,
    addSubject,
    updateSubject,
    deleteSubject,
    addTopic,
    toggleTopic,
    deleteTopic,
    launchFocusSession,
  } = useStudy();

  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [deletingSubject, setDeletingSubject] = useState<Subject | null>(null);

  const masterySummary = useMemo(() => {
    let completed = 0;
    let total = 0;
    for (const subject of state.subjects) {
      total += subject.topics.length;
      completed += subject.topics.filter((t) => t.completed).length;
    }
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { completed, total, percent };
  }, [state.subjects]);

  const openCreateModal = () => {
    setEditingSubject(null);
    setSubjectModalOpen(true);
  };

  const openEditModal = (subject: Subject) => {
    setEditingSubject(subject);
    setSubjectModalOpen(true);
  };

  const handleSaveSubject = (payload: { name: string; color: string }) => {
    if (editingSubject) {
      updateSubject(editingSubject.id, payload);
    } else {
      addSubject(payload);
    }
    setSubjectModalOpen(false);
    setEditingSubject(null);
  };

  const handleConfirmDelete = () => {
    if (!deletingSubject) return;
    deleteSubject(deletingSubject.id);
    setDeletingSubject(null);
  };

  return (
    <section className="space-y-6" aria-label="Matérias">
      {/* Module Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Matérias
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--text-secondary)]">
            <span className="tabular-nums">
              {masterySummary.completed} de {masterySummary.total} tópicos dominados
            </span>
            {masterySummary.total > 0 && (
              <span className="inline-flex items-center rounded-full border border-slate-900/[0.12] bg-slate-900/[0.06] px-2.5 py-0.5 text-xs font-medium tabular-nums text-[var(--text-primary)] dark:border-white/[0.12] dark:bg-white/[0.08]">
                {masterySummary.percent}% geral
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-full bg-[#BEF264] px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a] sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Nova matéria</span>
        </button>
      </div>

      {/* Subject Grid or Empty State */}
      {state.subjects.length === 0 ? (
        <GlassCard className="flex flex-col items-center justify-center py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-black/[0.08] bg-black/[0.03] text-[var(--text-secondary)] dark:border-white/[0.10] dark:bg-white/[0.05]">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-base font-semibold text-[var(--text-primary)]">
            Nenhuma matéria cadastrada
          </h2>
          <p className="mt-1 max-w-sm text-sm text-[var(--text-secondary)]">
            Organize suas disciplinas e marque os tópicos dominados para acompanhar seu progresso real.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-slate-900/[0.14] bg-slate-900/[0.08] px-4 py-2 text-sm font-medium text-slate-950 transition-colors hover:bg-slate-900/[0.12] dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white dark:hover:bg-white/[0.18]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Criar primeira matéria</span>
          </button>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {state.subjects.map((subject) => (
            <SubjectCard
              key={subject.id}
              subject={subject}
              onEdit={openEditModal}
              onRequestDelete={setDeletingSubject}
              onFocus={(subjectId) =>
                launchFocusSession({ subjectId, type: "teoria" })
              }
              onAddTopic={addTopic}
              onToggleTopic={toggleTopic}
              onDeleteTopic={deleteTopic}
            />
          ))}
        </div>
      )}

      {/* Create / Edit Subject Modal */}
      <GlassModal
        open={subjectModalOpen}
        onClose={() => {
          setSubjectModalOpen(false);
          setEditingSubject(null);
        }}
        title={editingSubject ? "Editar matéria" : "Nova matéria"}
        description={
          editingSubject
            ? "Atualize o nome ou a cor de identificação desta disciplina."
            : "Crie uma disciplina para acompanhar seus tópicos, revisões e sessões."
        }
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setSubjectModalOpen(false);
                setEditingSubject(null);
              }}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form={SUBJECT_FORM_ID}
              className="rounded-full bg-[#BEF264] px-5 py-2 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#c9f67a]"
            >
              {editingSubject ? "Salvar alterações" : "Criar matéria"}
            </button>
          </div>
        }
      >
        <SubjectModalForm
          key={editingSubject?.id ?? "new-subject"}
          initialSubject={editingSubject}
          onSave={handleSaveSubject}
        />
      </GlassModal>

      {/* Delete Confirmation Modal */}
      <GlassModal
        open={Boolean(deletingSubject)}
        onClose={() => setDeletingSubject(null)}
        title="Excluir matéria"
        description="Esta ação remove a disciplina e os itens vinculados a ela."
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setDeletingSubject(null)}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              className="rounded-full bg-rose-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-500"
            >
              Excluir matéria
            </button>
          </div>
        }
      >
        {deletingSubject && (
          <div className="space-y-3 text-sm text-[var(--text-secondary)]">
            <p>
              Tem certeza que deseja excluir{" "}
              <span className="font-semibold text-[var(--text-primary)]">
                {deletingSubject.name}
              </span>
              ?
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Todos os tópicos, blocos semanais, revisões e flashcards associados a esta matéria também serão removidos.
            </p>
          </div>
        )}
      </GlassModal>
    </section>
  );
}
