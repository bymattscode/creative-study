"use client";

import React from "react";
import { ThemeProvider } from "@/context/ThemeContext";
import { InteractiveBackground } from "@/components/ui/InteractiveBackground";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <InteractiveBackground />
      {children}
    </ThemeProvider>
  );
}
