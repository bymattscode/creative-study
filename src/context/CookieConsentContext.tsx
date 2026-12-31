"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";

export const COOKIE_CONSENT_STORAGE_KEY = "creative-study:cookie-consent";

export interface CookieConsentRecord {
  version: 1;
  essential: true;
  analytics: boolean;
  updatedAt: string;
}

export interface CookieConsentContextValue {
  consent: CookieConsentRecord | null;
  hasMadeChoice: boolean;
  hasAnalyticsConsent: boolean;
  isPreferencesOpen: boolean;
  acceptAll: () => void;
  acceptEssentialOnly: () => void;
  saveCustomConsent: (analytics: boolean) => void;
  openPreferences: () => void;
  closePreferences: () => void;
}

interface ConsentStoreSnapshot {
  hydrated: boolean;
  consent: CookieConsentRecord | null;
}

const SERVER_SNAPSHOT: ConsentStoreSnapshot = {
  hydrated: false,
  consent: null,
};

let cachedRaw: string | null | undefined = undefined;
let cachedSnapshot: ConsentStoreSnapshot = {
  hydrated: true,
  consent: null,
};

const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

function parseConsent(raw: string | null): CookieConsentRecord | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    const record = parsed as Record<string, unknown>;
    if (
      record.version === 1 &&
      record.essential === true &&
      typeof record.analytics === "boolean" &&
      typeof record.updatedAt === "string"
    ) {
      return {
        version: 1,
        essential: true,
        analytics: record.analytics,
        updatedAt: record.updatedAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function readClientSnapshot(): ConsentStoreSnapshot {
  if (typeof window === "undefined") {
    return SERVER_SNAPSHOT;
  }
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
  } catch {
    raw = null;
  }

  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSnapshot = {
      hydrated: true,
      consent: parseConsent(raw),
    };
  }
  return cachedSnapshot;
}

function subscribeConsent(callback: () => void): () => void {
  listeners.add(callback);

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === COOKIE_CONSENT_STORAGE_KEY) {
      cachedRaw = undefined;
      callback();
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }

  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function writeConsentRecord(analytics: boolean): void {
  const record: CookieConsentRecord = {
    version: 1,
    essential: true,
    analytics,
    updatedAt: new Date().toISOString(),
  };
  const serialized = JSON.stringify(record);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, serialized);
    } catch {
      // Ignore quota errors cleanly
    }
  }
  cachedRaw = serialized;
  cachedSnapshot = {
    hydrated: true,
    consent: record,
  };
  notifyListeners();
}

const CookieConsentContext = createContext<CookieConsentContextValue | null>(
  null
);

export function CookieConsentProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const snapshot = useSyncExternalStore(
    subscribeConsent,
    readClientSnapshot,
    () => SERVER_SNAPSHOT
  );
  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false);

  const acceptAll = useCallback(() => {
    writeConsentRecord(true);
    setIsPreferencesOpen(false);
  }, []);

  const acceptEssentialOnly = useCallback(() => {
    writeConsentRecord(false);
    setIsPreferencesOpen(false);
  }, []);

  const saveCustomConsent = useCallback((analytics: boolean) => {
    writeConsentRecord(analytics);
    setIsPreferencesOpen(false);
  }, []);

  const openPreferences = useCallback(() => {
    setIsPreferencesOpen(true);
  }, []);

  const closePreferences = useCallback(() => {
    setIsPreferencesOpen(false);
  }, []);

  // Until client hydrates, treat choice as made so SSR never flashes the banner
  const hasMadeChoice = !snapshot.hydrated || snapshot.consent !== null;
  const hasAnalyticsConsent = Boolean(snapshot.consent?.analytics);

  const value = useMemo<CookieConsentContextValue>(
    () => ({
      consent: snapshot.consent,
      hasMadeChoice,
      hasAnalyticsConsent,
      isPreferencesOpen,
      acceptAll,
      acceptEssentialOnly,
      saveCustomConsent,
      openPreferences,
      closePreferences,
    }),
    [
      snapshot.consent,
      hasMadeChoice,
      hasAnalyticsConsent,
      isPreferencesOpen,
      acceptAll,
      acceptEssentialOnly,
      saveCustomConsent,
      openPreferences,
      closePreferences,
    ]
  );

  return (
    <CookieConsentContext.Provider value={value}>
      {children}
    </CookieConsentContext.Provider>
  );
}

export function useCookieConsent(): CookieConsentContextValue {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) {
    throw new Error(
      "useCookieConsent must be used inside a CookieConsentProvider."
    );
  }
  return ctx;
}
