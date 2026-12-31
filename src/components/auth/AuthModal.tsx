"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  LogOut,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { GlassModal } from "@/components/ui/GlassModal";
import { UserAvatar } from "@/components/ui/UserAvatar";

export interface AuthModalProps {
  open?: boolean;
  onClose?: () => void;
}

type AuthMode = "signin" | "signup";

interface AuthFormErrors {
  name?: string;
  email?: string;
  password?: string;
  general?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function AuthModalContent({ onClose }: { onClose: () => void }) {
  const {
    user,
    isSupabaseEnabled,
    authDisplayName,
    authEmail,
    authAvatarUrl,
    signInWithPassword,
    signUpWithPassword,
    signOut,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<AuthFormErrors>({});
  const [confirmationNotice, setConfirmationNotice] = useState<string | null>(
    null
  );

  if (!isSupabaseEnabled) {
    return (
      <div className="space-y-4">
        <div className="cs-subcard flex items-start gap-3 rounded-2xl p-4">
          <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E4E6EF] bg-slate-900/[0.05] text-[var(--text-secondary)] dark:border-white/[0.10] dark:bg-white/[0.06]">
            <CloudOff className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Sincronização em nuvem desativada neste ambiente
            </p>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              As variáveis do Supabase não foram configuradas nesta instância.
              Todo o seu cronograma, matérias e histórico continuam salvos
              localmente no navegador, e você pode exportar ou importar backups
              em JSON em Configurações.
            </p>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#BEF264] px-5 py-2 text-sm font-semibold text-[#050507] shadow-none transition-colors hover:bg-[#D9F99D]"
          >
            Entendi
          </button>
        </div>
      </div>
    );
  }

  if (user) {
    const label = authDisplayName || "Creativo";
    return (
      <div className="space-y-5">
        <div className="cs-subcard flex items-center justify-between gap-3 rounded-2xl p-4">
          <div className="flex min-w-0 items-center gap-3">
            <UserAvatar name={label} avatarUrl={authAvatarUrl} size="md" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                {label}
              </p>
              <p className="truncate text-xs text-[var(--text-muted)]">
                {authEmail}
              </p>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ativa</span>
          </span>
        </div>

        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          Suas alterações no cronograma, matérias, revisões e sessões são
          sincronizadas automaticamente na nuvem sem custo.
        </p>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              void signOut().then(() => onClose());
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/25 px-4 py-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-400"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sair da conta</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#BEF264] px-5 py-2 text-sm font-semibold text-[#050507] shadow-none transition-colors hover:bg-[#D9F99D]"
          >
            Concluir
          </button>
        </div>
      </div>
    );
  }

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrors({});
    setConfirmationNotice(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: AuthFormErrors = {};

    const cleanName = name.trim();
    const cleanEmail = email.trim();

    if (mode === "signup") {
      if (!cleanName) {
        nextErrors.name = "Informe seu nome para personalizar sua conta.";
      } else if (cleanName.length < 2) {
        nextErrors.name = "Use pelo menos 2 caracteres.";
      } else if (cleanName.length > 60) {
        nextErrors.name = "Use no máximo 60 caracteres.";
      }
    }

    if (!cleanEmail) {
      nextErrors.email = "Informe seu e-mail.";
    } else if (!EMAIL_PATTERN.test(cleanEmail)) {
      nextErrors.email = "Informe um endereço de e-mail válido.";
    }

    if (!password) {
      nextErrors.password = "Informe sua senha.";
    } else if (password.length < 6) {
      nextErrors.password = "A senha precisa ter pelo menos 6 caracteres.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setConfirmationNotice(null);
    setSubmitting(true);

    try {
      const result =
        mode === "signin"
          ? await signInWithPassword(cleanEmail, password)
          : await signUpWithPassword(cleanName, cleanEmail, password);

      if (!result.ok) {
        setErrors({
          general:
            result.error ||
            "Não foi possível concluir a autenticação. Tente novamente.",
        });
        return;
      }

      if (result.needsEmailConfirmation) {
        setConfirmationNotice(
          "Conta criada com sucesso. Verifique sua caixa de entrada para confirmar o e-mail e ativar a sincronização."
        );
        return;
      }

      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div
        className="inline-flex rounded-full border border-[#E4E6EF] bg-black/[0.025] p-1 dark:border-white/[0.08] dark:bg-white/[0.03]"
        role="tablist"
        aria-label="Modo de acesso"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          onClick={() => switchMode("signin")}
          className={[
            "rounded-full border px-4 py-1.5 text-xs font-medium transition-colors",
            mode === "signin"
              ? "bg-slate-900/[0.08] text-slate-950 border-slate-900/[0.14] dark:bg-white/[0.12] dark:text-white dark:border-white/[0.15]"
              : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
          ].join(" ")}
        >
          Entrar
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          onClick={() => switchMode("signup")}
          className={[
            "rounded-full border px-4 py-1.5 text-xs font-medium transition-colors",
            mode === "signup"
              ? "bg-slate-900/[0.08] text-slate-950 border-slate-900/[0.14] dark:bg-white/[0.12] dark:text-white dark:border-white/[0.15]"
              : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
          ].join(" ")}
        >
          Criar conta
        </button>
      </div>

      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        {mode === "signup" && (
          <div className="space-y-1.5">
            <label
              htmlFor="auth-name"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Nome
            </label>
            <input
              id="auth-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) {
                  setErrors((prev) => ({ ...prev, name: undefined }));
                }
              }}
              placeholder="Como você quer ser chamado"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "auth-name-error" : undefined}
              className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
            {errors.name && (
              <p
                id="auth-name-error"
                role="alert"
                className="text-xs text-rose-600 dark:text-rose-400"
              >
                {errors.name}
              </p>
            )}
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="auth-email"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            E-mail
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) {
                setErrors((prev) => ({ ...prev, email: undefined }));
              }
            }}
            placeholder="voce@exemplo.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "auth-email-error" : undefined}
            className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
          {errors.email && (
            <p
              id="auth-email-error"
              role="alert"
              className="text-xs text-rose-600 dark:text-rose-400"
            >
              {errors.email}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="auth-password"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            Senha
          </label>
          <div className="relative">
            <input
              id="auth-password"
              type={showPassword ? "text" : "password"}
              autoComplete={
                mode === "signin" ? "current-password" : "new-password"
              }
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password) {
                  setErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              placeholder="Mínimo de 6 caracteres"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password ? "auth-password-error" : undefined
              }
              className="cs-input w-full rounded-xl py-2.5 pl-3.5 pr-10 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {errors.password && (
            <p
              id="auth-password-error"
              role="alert"
              className="text-xs text-rose-600 dark:text-rose-400"
            >
              {errors.password}
            </p>
          )}
        </div>

        {errors.general && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errors.general}</span>
          </div>
        )}

        {confirmationNotice && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-700 dark:text-emerald-300"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{confirmationNotice}</span>
          </div>
        )}

        <div className="cs-subcard rounded-2xl px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
          Sincronização na nuvem 100% gratuita. Seu progresso local será
          preservado ao conectar a conta.
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#E4E6EF] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] dark:border-white/[0.10] dark:hover:bg-white/[0.06]"
          >
            Agora não
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-full bg-[#BEF264] px-5 py-2 text-sm font-semibold text-[#050507] shadow-none transition-colors hover:bg-[#D9F99D] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting
              ? "Aguarde..."
              : mode === "signin"
                ? "Entrar e sincronizar"
                : "Criar conta gratuita"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const { isAuthModalOpen, setIsAuthModalOpen } = useAuth();
  const resolvedOpen = open ?? isAuthModalOpen;
  const handleClose = onClose ?? (() => setIsAuthModalOpen(false));

  return (
    <GlassModal
      open={resolvedOpen}
      onClose={handleClose}
      title="Sincronização na nuvem"
      description="Acesse seus estudos em qualquer dispositivo com uma conta gratuita."
      maxWidthClass="max-w-md"
    >
      <AuthModalContent
        key={resolvedOpen ? "auth-open" : "auth-closed"}
        onClose={handleClose}
      />
    </GlassModal>
  );
}
