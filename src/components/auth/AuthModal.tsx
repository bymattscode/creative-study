"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import { useAuth, type AuthModalMode } from "@/context/AuthContext";
import { GlassModal } from "@/components/ui/GlassModal";

export interface AuthModalProps {
  open?: boolean;
  onClose?: () => void;
}

interface AuthFormErrors {
  name?: string;
  email?: string;
  password?: string;
  general?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SELECTED_NEUTRAL_TAB =
  "bg-slate-900/[0.08] text-slate-950 border-slate-900/[0.14] dark:bg-white/[0.12] dark:text-white dark:border-white/[0.15]";

function GoogleGlyph() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

function AuthModalContent({
  initialMode,
  onClose,
}: {
  initialMode: AuthModalMode;
  onClose: () => void;
}) {
  const {
    isSupabaseEnabled,
    signInWithGoogle,
    signInWithPassword,
    signUpWithPassword,
  } = useAuth();

  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [errors, setErrors] = useState<AuthFormErrors>({});
  const [confirmationNotice, setConfirmationNotice] = useState<string | null>(
    null
  );

  const isBusy = submitting || googleSubmitting;

  const switchMode = (nextMode: AuthModalMode) => {
    setMode(nextMode);
    setErrors({});
    setConfirmationNotice(null);
  };

  const handleGoogleSignIn = async () => {
    if (!isSupabaseEnabled || isBusy) return;
    setErrors({});
    setConfirmationNotice(null);
    setGoogleSubmitting(true);
    try {
      const result = await signInWithGoogle();
      if (!result.ok) {
        setErrors({
          general:
            result.error ||
            "Não foi possível iniciar o login com Google. Tente novamente.",
        });
      }
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isSupabaseEnabled || isBusy) return;

    const nextErrors: AuthFormErrors = {};
    const cleanName = name.trim();
    const cleanEmail = email.trim();

    if (mode === "signup") {
      if (!cleanName) {
        nextErrors.name = "Informe seu nome para personalizar sua conta.";
      } else if (cleanName.length < 2) {
        nextErrors.name = "Use pelo menos 2 caracteres.";
      } else if (cleanName.length > 80) {
        nextErrors.name = "Use no máximo 80 caracteres.";
      }
    }

    if (!cleanEmail) {
      nextErrors.email = "Informe seu e-mail.";
    } else if (!EMAIL_PATTERN.test(cleanEmail)) {
      nextErrors.email = "Informe um endereço de e-mail válido.";
    }

    if (!password) {
      nextErrors.password = "Informe sua senha.";
    } else if (mode === "signup" && password.length < 8) {
      nextErrors.password = "A senha precisa ter pelo menos 8 caracteres.";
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
        mode === "login"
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
          "Conta criada com sucesso. Verifique sua caixa de entrada para confirmar o e-mail e acessar sua conta."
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
      {!isSupabaseEnabled && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="font-semibold">
              Autenticação real não configurada neste ambiente
            </p>
            <p className="leading-relaxed opacity-90">
              Defina{" "}
              <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px] dark:bg-white/10">
                NEXT_PUBLIC_SUPABASE_URL
              </code>{" "}
              e{" "}
              <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px] dark:bg-white/10">
                NEXT_PUBLIC_SUPABASE_ANON_KEY
              </code>{" "}
              para habilitar o login com Google e e-mail.
            </p>
          </div>
        </div>
      )}

      {/* Primary Google OAuth button */}
      <button
        type="button"
        onClick={() => void handleGoogleSignIn()}
        disabled={!isSupabaseEnabled || isBusy}
        className="flex w-full items-center justify-center gap-2.5 rounded-full border border-[#E4E6EF] bg-white px-4 py-2.5 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-white dark:hover:bg-white/[0.10] cursor-pointer"
      >
        {googleSubmitting ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <GoogleGlyph />
        )}
        <span>
          {googleSubmitting ? "Conectando com Google..." : "Continuar com Google"}
        </span>
      </button>

      {/* Clean email divider */}
      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-[#E4E6EF] dark:bg-white/[0.08]" />
        <span className="text-xs text-[var(--text-muted)]">
          ou use seu e-mail
        </span>
        <span className="h-px flex-1 bg-[#E4E6EF] dark:bg-white/[0.08]" />
      </div>

      {/* Elevated-neutral mode tabs */}
      <div
        className="grid grid-cols-2 rounded-full border border-[#E4E6EF] bg-black/[0.025] p-1 dark:border-white/[0.08] dark:bg-white/[0.03]"
        role="tablist"
        aria-label="Modo de acesso"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "login"}
          onClick={() => switchMode("login")}
          className={[
            "rounded-full border px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer",
            mode === "login"
              ? SELECTED_NEUTRAL_TAB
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
            "rounded-full border px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer",
            mode === "signup"
              ? SELECTED_NEUTRAL_TAB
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
              className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm dark:border-white/[0.08] dark:bg-white/[0.03]"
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
            className="cs-input w-full rounded-xl px-3.5 py-2.5 text-sm dark:border-white/[0.08] dark:bg-white/[0.03]"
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
                mode === "login" ? "current-password" : "new-password"
              }
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password) {
                  setErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              placeholder={
                mode === "signup" ? "Mínimo de 8 caracteres" : "Sua senha"
              }
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password ? "auth-password-error" : undefined
              }
              className="cs-input w-full rounded-xl py-2.5 pl-3.5 pr-10 text-sm dark:border-white/[0.08] dark:bg-white/[0.03]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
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
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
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

        <button
          type="submit"
          disabled={!isSupabaseEnabled || isBusy}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[#B8FF00] px-5 py-2.5 text-sm font-display font-semibold text-[#09090B] shadow-none transition-colors hover:bg-[#c5ff29] active:scale-[0.99] disabled:bg-slate-900/[0.08] disabled:text-slate-400 disabled:hover:bg-slate-900/[0.08] dark:disabled:bg-white/[0.08] dark:disabled:text-zinc-500 dark:disabled:hover:bg-white/[0.08] disabled:cursor-not-allowed cursor-pointer"
        >
          {submitting && (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          )}
          <span>
            {submitting
              ? "Aguarde..."
              : mode === "login"
                ? "Entrar"
                : "Criar conta gratuita"}
          </span>
        </button>
      </form>
    </div>
  );
}

export function AuthModal({ open, onClose }: AuthModalProps = {}) {
  const { isAuthModalOpen, setIsAuthModalOpen, authModalMode } = useAuth();
  const resolvedOpen = open ?? isAuthModalOpen;
  const handleClose = onClose ?? (() => setIsAuthModalOpen(false));

  return (
    <GlassModal
      open={resolvedOpen}
      onClose={handleClose}
      title="Acesse o Creative Study"
      description="Entre com Google ou e-mail para salvar seu cronograma, matérias e revisões na nuvem."
      maxWidthClass="max-w-md"
    >
      <AuthModalContent
        key={`${resolvedOpen ? "open" : "closed"}-${authModalMode}`}
        initialMode={authModalMode}
        onClose={handleClose}
      />
    </GlassModal>
  );
}
