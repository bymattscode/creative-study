import React from "react";
import type { Metadata } from "next";
import { CreativeStudyApp } from "@/components/CreativeStudyApp";

export const metadata: Metadata = {
  title: "Painel",
  description:
    "Seu espaço completo de estudos: cronograma semanal, matérias, revisões espaçadas, flashcards, estúdio Pomodoro e desempenho anual.",
};

export default function AppPage() {
  return <CreativeStudyApp />;
}
