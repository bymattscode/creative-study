"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  sanitizeHttpsUrl,
  studyRepository,
} from "@/lib/storage";

export type AuthModalMode = "login" | "signup";

interface AuthResult {
  ok: boolean;
  error?: string;
  info?: string;
  needsEmailConfirmation?: boolean;
}

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isSupabaseEnabled: boolean;
  authDisplayName: string | null;
  authEmail: string | null;
  authAvatarUrl: string | null;
  authProviders: string[];
  isAuthModalOpen: boolean;
  authModalMode: AuthModalMode;
  openAuthModal: (mode?: AuthModalMode) => void;
  setIsAuthModalOpen: (open: boolean) => void;
  signInWithGoogle: () => Promise<AuthResult>;
  signInWithPassword: (email: string, password: string) => Promise<AuthResult>;
  signUpWithPassword: (
    name: string,
    email: string,
    password: string
  ) => Promise<AuthResult>;
  updateDisplayName: (name: string) => Promise<AuthResult>;
  updatePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function extractSafeAvatarUrl(user: User | null): string | null {
  const raw =
    (user?.user_metadata?.avatar_url as string | undefined) ??
    (user?.user_metadata?.picture as string | undefined) ??
    null;
  return sanitizeHttpsUrl(raw);
}

function extractProviders(user: User | null): string[] {
  if (!user) return [];
  const metaProviders = user.app_metadata?.providers;
  if (Array.isArray(metaProviders)) {
    return metaProviders.filter((p): p is string => typeof p === "string");
  }
  const single = user.app_metadata?.provider;
  return typeof single === "string" ? [single] : [];
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("login");

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    let mounted = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      setUser(data.user ?? null);
      setIsLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setUser(session?.user ?? null);
      setIsLoading(false);
      if (session?.user) {
        setIsAuthModalOpen(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const openAuthModal = useCallback((mode: AuthModalMode = "login") => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<AuthResult> => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return {
        ok: false,
        error:
          "Autenticação na nuvem não configurada neste ambiente. Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY.",
      };
    }
    const redirectTo =
      typeof window !== "undefined" ? `${window.location.origin}/` : undefined;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: redirectTo ? { redirectTo } : undefined,
    });
    if (error) {
      return {
        ok: false,
        error: "Não foi possível iniciar o login com Google. Tente novamente.",
      };
    }
    return { ok: true };
  }, []);

  const signInWithPassword = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        return {
          ok: false,
          error:
            "Autenticação na nuvem não configurada neste ambiente. Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY.",
        };
      }
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        return {
          ok: false,
          error: "E-mail ou senha inválidos. Verifique e tente novamente.",
        };
      }
      return { ok: true };
    },
    []
  );

  const signUpWithPassword = useCallback(
    async (
      name: string,
      email: string,
      password: string
    ): Promise<AuthResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        return {
          ok: false,
          error:
            "Autenticação na nuvem não configurada neste ambiente.",
        };
      }
      if (password.length < 8 || password.length > 128) {
        return {
          ok: false,
          error: "A senha precisa ter entre 8 e 128 caracteres.",
        };
      }
      const cleanName = name.trim().slice(0, 80) || "Creativo";
      const redirectTo =
        typeof window !== "undefined"
          ? `${window.location.origin}/`
          : undefined;
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: redirectTo,
          data: { full_name: cleanName },
        },
      });
      if (error) {
        return {
          ok: false,
          error:
            "Não foi possível criar a conta agora. Verifique o e-mail informado ou tente novamente.",
        };
      }
      return {
        ok: true,
        needsEmailConfirmation: !data.session,
      };
    },
    []
  );

  const updateDisplayName = useCallback(
    async (name: string): Promise<AuthResult> => {
      const supabase = getSupabaseClient();
      if (!supabase || !user) {
        return { ok: false, error: "Sessão indisponível." };
      }
      const clean = name.trim().slice(0, 80);
      if (!clean) {
        return { ok: false, error: "Informe um nome válido." };
      }
      const { data, error } = await supabase.auth.updateUser({
        data: { full_name: clean },
      });
      if (error) {
        return {
          ok: false,
          error: "Não foi possível atualizar seu nome agora.",
        };
      }
      if (data.user) setUser(data.user);
      return { ok: true, info: "Nome atualizado com sucesso." };
    },
    [user]
  );

  const updatePassword = useCallback(
    async (
      currentPassword: string,
      newPassword: string
    ): Promise<AuthResult> => {
      const supabase = getSupabaseClient();
      if (!supabase || !user?.email) {
        return { ok: false, error: "Sessão indisponível." };
      }
      if (!currentPassword) {
        return { ok: false, error: "Informe sua senha atual." };
      }
      if (newPassword.length < 8 || newPassword.length > 128) {
        return {
          ok: false,
          error: "A nova senha precisa ter entre 8 e 128 caracteres.",
        };
      }
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
      if (verifyError) {
        return {
          ok: false,
          error: "Senha atual incorreta. Verifique e tente novamente.",
        };
      }
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        return {
          ok: false,
          error: "Não foi possível alterar sua senha no momento.",
        };
      }
      return { ok: true, info: "Senha atualizada com sucesso." };
    },
    [user]
  );

  const signOut = useCallback(async () => {
    const supabase = getSupabaseClient();
    const currentUserId = user?.id;
    if (supabase) {
      await supabase.auth.signOut();
    }
    studyRepository.clearUserCache(currentUserId);
    setUser(null);
  }, [user?.id]);

  const authDisplayName = useMemo(() => {
    const metaName =
      (user?.user_metadata?.full_name as string | undefined) ??
      (user?.user_metadata?.name as string | undefined);
    if (metaName && metaName.trim()) return metaName.trim();
    if (user?.email) return user.email.split("@")[0] ?? null;
    return null;
  }, [user]);

  const authAvatarUrl = useMemo(() => extractSafeAvatarUrl(user), [user]);
  const authProviders = useMemo(() => extractProviders(user), [user]);

  const value: AuthContextValue = {
    user,
    isLoading,
    isSupabaseEnabled: isSupabaseConfigured,
    authDisplayName,
    authEmail: user?.email ?? null,
    authAvatarUrl,
    authProviders,
    isAuthModalOpen,
    authModalMode,
    openAuthModal,
    setIsAuthModalOpen,
    signInWithGoogle,
    signInWithPassword,
    signUpWithPassword,
    updateDisplayName,
    updatePassword,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider.");
  }
  return ctx;
}
