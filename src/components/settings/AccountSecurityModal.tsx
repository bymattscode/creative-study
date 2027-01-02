"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Cloud,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useStudy } from "@/context/StudyContext";
import { useCookieConsent } from "@/context/CookieConsentContext";
import { toDateKey } from "@/lib/date-utils";
import { studyRepository } from "@/lib/storage";
import { GlassModal } from "@/components/ui/GlassModal";
import { UserAvatar } from "@/components/ui/UserAvatar";

const ELEVATED_NEUTRAL_BTN =
  "border border-slate-900/[0.14] bg-slate-900/[0.08] text-slate-950 hover:bg-slate-900/[0.13] dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white dark:hover:bg-white/[0.18]";

function getProviderLabel(providers: string[]): string {
  const hasGoogle = providers.includes("google");
  const hasEmail = providers.includes("email");
  if (hasGoogle && hasEmail) return "Google + E-mail";
  if (hasGoogle) return "Google";
  return "E-mail";
}

function AccountSecurityContent({ onClose }: { onClose: () => void }) {
  const { state, syncStatus, retryCloudSync, updateProfile } = useStudy();
  const {
    authDisplayName,
    authEmail,
    authAvatarUrl,
    authProviders,
    updateDisplayName,
    updatePassword,
  } = useAuth();
  const { openPreferences } = useCookieConsent();

  const initialName = authDisplayName || state.profile.name || "Creativo";
  const providerLabel = getProviderLabel(authProviders);
  const supportsPassword = authProviders.includes("email");

  const [displayName, setDisplayName] = useState(initialName);
  const [nameSaving, setNameSaving] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameFeedback, setNameFeedback] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<{
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
    general?: string;
  }>({});
  const [passwordFeedback, setPasswordFeedback] = useState<string | null>(null);

  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  const handleSaveName = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = displayName.trim();
    setNameFeedback(null);

    if (!clean) {
      setNameError("Informe seu nome para exibir na conta.");
      return;
    }
    if (clean.length < 2) {
      setNameError("Use pelo menos 2 caracteres.");
      return;
    }
    if (clean.length > 80) {
      setNameError("Use no máximo 80 caracteres.");
      return;
    }

    setNameError(null);
    setNameSaving(true);
    try {
      const result = await updateDisplayName(clean);
      if (!result.ok) {
        setNameError(
          result.error || "Não foi possível atualizar seu nome agora."
        );
        return;
      }
      updateProfile({ name: clean });
      setDisplayName(clean);
      setNameFeedback(result.info || "Nome atualizado com sucesso.");
    } finally {
      setNameSaving(false);
    }
  };

  const handleSavePassword = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setPasswordFeedback(null);

    const nextErrors: {
      currentPassword?: string;
      newPassword?: string;
      confirmPassword?: string;
      general?: string;
    } = {};

    if (!currentPassword) {
      nextErrors.currentPassword = "Informe sua senha atual.";
    }

    if (!newPassword) {
      nextErrors.newPassword = "Informe a nova senha.";
    } else if (newPassword.length < 8 || newPassword.length > 128) {
      nextErrors.newPassword =
        "A nova senha precisa ter entre 8 e 128 caracteres.";
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = "Confirme a nova senha.";
    } else if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = "As senhas não coincidem.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setPasswordErrors(nextErrors);
      return;
    }

    setPasswordErrors({});
    setPasswordSaving(true);
    try {
      const result = await updatePassword(currentPassword, newPassword);
      if (!result.ok) {
        setPasswordErrors({
          general:
            result.error || "Não foi possível alterar sua senha no momento.",
        });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordFeedback(result.info || "Senha atualizada com sucesso.");
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleExportJson = () => {
    const raw = studyRepository.exportJson(state);
    const blob = new Blob([raw], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `creative-study-dados-${toDateKey(new Date())}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setExportFeedback("Dados exportados em JSON com sucesso.");
  };

  return (
    <div className="space-y-6">
      {/* Account summary card */}
      <section
        aria-label="Resumo da conta"
        className="cs-subcard flex flex-col gap-4 rounded-2xl p-4 sm:flex-row sm:items-center"
      >
        <UserAvatar
          name={initialName}
          avatarUrl={authAvatarUrl}
          size="lg"
        />

        <div className="min-w-0 flex-1 space-y-2">
          <div className="min-w-0">
            <p className="truncate font-display text-base font-semibold text-[var(--text-primary)]">
              {initialName}
            </p>
            <p className="truncate text-xs text-[var(--text-secondary)]">
              {authEmail || "E-mail indisponível"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-[#E4E6EF] bg-black/[0.03] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] dark:border-white/[0.10] dark:bg-white/[0.05]">
              {providerLabel}
            </span>

            {syncStatus === "syncing" ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EF] bg-black/[0.03] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] dark:border-white/[0.10] dark:bg-white/[0.05]">
                <Loader2
                  className="h-3 w-3 animate-spin"
                  aria-hidden="true"
                />
                <span>Salvando...</span>
              </span>
            ) : syncStatus === "error" ? (
              <button
                type="button"
                onClick={() => void retryCloudSync()}
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/25 bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-medium text-rose-600 transition-colors hover:bg-rose-500/15 dark:text-rose-400 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Tentar sincronizar novamente</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <Cloud className="h-3 w-3" aria-hidden="true" />
                <Check className="h-3 w-3 -ml-1" aria-hidden="true" />
                <span>Sincronizado na nuvem</span>
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Display name form */}
      <section
        aria-labelledby="account-name-heading"
        className="space-y-3 border-t border-[#E4E6EF] pt-5 dark:border-white/[0.08]"
      >
        <div>
          <h3
            id="account-name-heading"
            className="font-display text-sm font-semibold text-[var(--text-primary)]"
          >
            Nome de exibição
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Atualiza como seu nome aparece na conta e no painel de estudos.
          </p>
        </div>

        <form noValidate onSubmit={handleSaveName} className="space-y-3">
          <div className="space-y-1.5">
            <label
              htmlFor="account-display-name"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Nome
            </label>
            <input
              id="account-display-name"
              type="text"
              autoComplete="name"
              maxLength={80}
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                if (nameError) setNameError(null);
                if (nameFeedback) setNameFeedback(null);
              }}
              placeholder="Seu nome"
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? "account-name-error" : undefined}
              className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm dark:border-white/[0.08] dark:bg-white/[0.03]"
            />
            {nameError && (
              <p
                id="account-name-error"
                role="alert"
                className="text-xs text-rose-600 dark:text-rose-400"
              >
                {nameError}
              </p>
            )}
          </div>

          {nameFeedback && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
            >
              <CheckCircle2
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>{nameFeedback}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={nameSaving || displayName.trim() === initialName}
              className="inline-flex items-center gap-2 rounded-full bg-[#B8FF00] px-4 py-2 text-xs font-display font-semibold text-[#09090B] shadow-none transition-colors hover:bg-[#c5ff29] disabled:bg-slate-900/[0.08] disabled:text-slate-400 disabled:hover:bg-slate-900/[0.08] dark:disabled:bg-white/[0.08] dark:disabled:text-zinc-500 dark:disabled:hover:bg-white/[0.08] disabled:cursor-not-allowed cursor-pointer"
            >
              {nameSaving && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>{nameSaving ? "Salvando..." : "Salvar nome"}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Security / Password section */}
      <section
        aria-labelledby="account-password-heading"
        className="space-y-3 border-t border-[#E4E6EF] pt-5 dark:border-white/[0.08]"
      >
        <div>
          <h3
            id="account-password-heading"
            className="font-display text-sm font-semibold text-[var(--text-primary)]"
          >
            Segurança e senha
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Mantenha o acesso à sua conta protegido.
          </p>
        </div>

        {supportsPassword ? (
          <form noValidate onSubmit={handleSavePassword} className="space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="account-current-password"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Senha atual
              </label>
              <div className="relative">
                <input
                  id="account-current-password"
                  type={showCurrentPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (
                      passwordErrors.currentPassword ||
                      passwordErrors.general
                    ) {
                      setPasswordErrors((prev) => ({
                        ...prev,
                        currentPassword: undefined,
                        general: undefined,
                      }));
                    }
                    if (passwordFeedback) setPasswordFeedback(null);
                  }}
                  placeholder="Digite sua senha atual"
                  aria-invalid={Boolean(passwordErrors.currentPassword)}
                  aria-describedby={
                    passwordErrors.currentPassword
                      ? "account-current-password-error"
                      : undefined
                  }
                  className="cs-input w-full rounded-xl py-2.5 pl-3.5 pr-10 text-sm dark:border-white/[0.08] dark:bg-white/[0.03]"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword((prev) => !prev)}
                  aria-label={
                    showCurrentPassword
                      ? "Ocultar senha atual"
                      : "Mostrar senha atual"
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showCurrentPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {passwordErrors.currentPassword && (
                <p
                  id="account-current-password-error"
                  role="alert"
                  className="text-xs text-rose-600 dark:text-rose-400"
                >
                  {passwordErrors.currentPassword}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="account-new-password"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Nova senha
              </label>
              <div className="relative">
                <input
                  id="account-new-password"
                  type={showNewPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (passwordErrors.newPassword || passwordErrors.general) {
                      setPasswordErrors((prev) => ({
                        ...prev,
                        newPassword: undefined,
                        general: undefined,
                      }));
                    }
                    if (passwordFeedback) setPasswordFeedback(null);
                  }}
                  placeholder="Mínimo de 8 caracteres"
                  aria-invalid={Boolean(passwordErrors.newPassword)}
                  aria-describedby={
                    passwordErrors.newPassword
                      ? "account-new-password-error"
                      : undefined
                  }
                  className="cs-input w-full rounded-xl py-2.5 pl-3.5 pr-10 text-sm dark:border-white/[0.08] dark:bg-white/[0.03]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={
                    showNewPassword ? "Ocultar nova senha" : "Mostrar nova senha"
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showNewPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {passwordErrors.newPassword && (
                <p
                  id="account-new-password-error"
                  role="alert"
                  className="text-xs text-rose-600 dark:text-rose-400"
                >
                  {passwordErrors.newPassword}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="account-confirm-password"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Confirmar nova senha
              </label>
              <div className="relative">
                <input
                  id="account-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (
                      passwordErrors.confirmPassword ||
                      passwordErrors.general
                    ) {
                      setPasswordErrors((prev) => ({
                        ...prev,
                        confirmPassword: undefined,
                        general: undefined,
                      }));
                    }
                    if (passwordFeedback) setPasswordFeedback(null);
                  }}
                  placeholder="Repita a nova senha"
                  aria-invalid={Boolean(passwordErrors.confirmPassword)}
                  aria-describedby={
                    passwordErrors.confirmPassword
                      ? "account-confirm-password-error"
                      : undefined
                  }
                  className="cs-input w-full rounded-xl py-2.5 pl-3.5 pr-10 text-sm dark:border-white/[0.08] dark:bg-white/[0.03]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword
                      ? "Ocultar confirmação de senha"
                      : "Mostrar confirmação de senha"
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {passwordErrors.confirmPassword && (
                <p
                  id="account-confirm-password-error"
                  role="alert"
                  className="text-xs text-rose-600 dark:text-rose-400"
                >
                  {passwordErrors.confirmPassword}
                </p>
              )}
            </div>

            {passwordErrors.general && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400"
              >
                <AlertCircle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{passwordErrors.general}</span>
              </div>
            )}

            {passwordFeedback && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
              >
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{passwordFeedback}</span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={
                  passwordSaving ||
                  (!currentPassword && !newPassword && !confirmPassword)
                }
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-display font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${ELEVATED_NEUTRAL_BTN}`}
              >
                {passwordSaving && (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>
                  {passwordSaving ? "Atualizando..." : "Atualizar senha"}
                </span>
              </button>
            </div>
          </form>
        ) : (
          <div className="cs-subcard flex items-start gap-3 rounded-2xl p-4">
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#E4E6EF] bg-black/[0.03] text-[var(--text-secondary)] dark:border-white/[0.08] dark:bg-white/[0.04]">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </span>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Seu acesso é gerenciado pela sua conta Google. Para alterar senha
              ou verificação em duas etapas, ajuste diretamente nas
              configurações de segurança do Google.
            </p>
          </div>
        )}
      </section>

      {/* Data portability & legal */}
      <section
        aria-labelledby="account-portability-heading"
        className="space-y-3 border-t border-[#E4E6EF] pt-5 dark:border-white/[0.08]"
      >
        <div>
          <h3
            id="account-portability-heading"
            className="font-display text-sm font-semibold text-[var(--text-primary)]"
          >
            Portabilidade de dados e privacidade
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Baixe uma cópia completa dos seus estudos ou gerencie documentos
            legais e cookies.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${ELEVATED_NEUTRAL_BTN}`}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exportar meus dados (.json)</span>
          </button>
        </div>

        {exportFeedback && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
          >
            <CheckCircle2
              className="h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>{exportFeedback}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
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
              openPreferences();
            }}
            className="rounded-full border border-[#E4E6EF] bg-black/[0.025] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.06] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:bg-white/[0.04] dark:hover:bg-white/[0.08] cursor-pointer"
          >
            Preferências de cookies
          </button>
        </div>
      </section>
    </div>
  );
}

export function AccountSecurityModal() {
  const { isAccountModalOpen, setIsAccountModalOpen } = useStudy();
  const handleClose = () => setIsAccountModalOpen(false);

  return (
    <GlassModal
      open={isAccountModalOpen}
      onClose={handleClose}
      title="Minha conta e segurança"
      description="Gerencie seus dados de perfil, senha, exportação e privacidade."
      maxWidthClass="max-w-lg"
    >
      <AccountSecurityContent
        key={isAccountModalOpen ? "account-open" : "account-closed"}
        onClose={handleClose}
      />
    </GlassModal>
  );
}
