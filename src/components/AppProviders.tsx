"use client";

import React from "react";
import { ThemeProvider } from "@/context/ThemeContext";
import { AuthProvider } from "@/context/AuthContext";
import { CookieConsentProvider } from "@/context/CookieConsentContext";
import { InteractiveBackground } from "@/components/ui/InteractiveBackground";
import { CookieConsentBanner } from "@/components/legal/CookieConsentBanner";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <CookieConsentProvider>
        <AuthProvider>
          <InteractiveBackground />
          {children}
          <CookieConsentBanner />
        </AuthProvider>
      </CookieConsentProvider>
    </ThemeProvider>
  );
}
