import React from "react";
import type { Metadata } from "next";
import { CreativeStudyApp } from "@/components/CreativeStudyApp";

export const metadata: Metadata = {
  title: "Painel",
  description:
    "Seu espaço completo de estudos: cronograma automático por dificuldade, matérias com caderno de erros, revisões 1/7/30d, estúdio Pomodoro e desempenho anual.",
};

export default function AppPage() {
  return <CreativeStudyApp />;
}
