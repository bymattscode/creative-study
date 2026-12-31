"use client";

import React from "react";
import { ThemeProvider } from "@/context/ThemeContext";
import { AuthProvider } from "@/context/AuthContext";
import { InteractiveBackground } from "@/components/ui/InteractiveBackground";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <AuthProvider>
        <InteractiveBackground />
        {children}
      </AuthProvider>
    </ThemeProvider>
  );
}
