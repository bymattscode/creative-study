"use client";

import React from "react";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Check,
  Flame,
  Layers,
  LayoutDashboard,
  Timer,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { ProgressRing } from "@/components/ui/ProgressRing";

const HEATMAP_LEVELS = [
  0, 1, 2, 1, 3, 2, 0, 2, 3, 4, 2, 1, 3, 4,
  1, 2, 3, 2, 1, 0, 1, 3, 4, 3, 2, 2, 4, 3,
  2, 0, 1, 3, 4, 3, 2, 2, 1, 3, 4, 3, 2, 4,
  0, 2, 3, 4, 2, 1, 2, 4, 3, 2, 3, 4, 4, 3,
];

function getHeatmapCellClass(level: number): string {
  switch (level) {
    case 1:
      return "bg-[#84CC16]/25 dark:bg-[#BEF264]/20";
    case 2:
      return "bg-[#84CC16]/45 dark:bg-[#BEF264]/40";
    case 3:
      return "bg-[#65A30D]/75 dark:bg-[#BEF264]/70";
    case 4:
      return "bg-[#4D7C0F] dark:bg-[#BEF264]";
    default:
      return "bg-black/[0.06] dark:bg-white/[0.06]";
  }
}

export function LandingBentoGrid() {
  return (
    <section
      id="recursos"
      className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20"
    >
      <div className="mb-8 max-w-2xl space-y-2.5 sm:mb-10">
        <p className="text-xs font-medium text-[var(--accent-lime-text)]">
          Recursos integrados
        </p>
        <h2 className="font-display text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          Seis módulos conectados em uma única rotina.
        </h2>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
          Cada tela conversa com a outra: concluir um bloco ou Pomodoro atualiza
          suas horas líquidas, o progresso das matérias e o mapa anual de
          consistência.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-6 lg:grid-cols-12">
        {/* 1. Início */}
        <GlassCard
          interactive
          padding="md"
          className="flex flex-col justify-between gap-6 md:col-span-6 lg:col-span-7"
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <LayoutDashboard
                className="h-4 w-4 text-[var(--accent-lime-text)]"
                aria-hidden="true"
              />
              <span>Início</span>
            </div>
            <h3 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Painel do dia e sequência ativa
            </h3>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Veja exatamente o que estudar hoje, quanto falta para bater sua
              meta diária e quais provas se aproximam.
            </p>
          </div>

          <div className="space-y-2.5 border-t border-black/[0.07] pt-4 dark:border-white/[0.07]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text-primary)]">
                Blocos de hoje
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums text-[var(--accent-lime-text)]">
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                <span>14 dias de sequência</span>
              </span>
            </div>

            <div className="space-y-2">
              {[
                {
                  subject: "Cálculo II",
                  detail: "Integrais múltiplas · 50 min",
                  color: "#8B5CF6",
                  done: true,
                },
                {
                  subject: "Direito Constitucional",
                  detail: "Revisão de princípios · 30 min",
                  color: "#38BDF8",
                  done: true,
                },
                {
                  subject: "Física Moderna",
                  detail: "Lista de questões · 45 min",
                  color: "#A3E635",
                  done: false,
                },
              ].map((item) => (
                <div
                  key={item.subject}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-black/[0.06] bg-black/[0.02] px-3.5 py-2.5 dark:border-white/[0.06] dark:bg-white/[0.025]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p
                        className={[
                          "truncate text-xs font-medium",
                          item.done
                            ? "line-through text-[var(--text-muted)]"
                            : "text-[var(--text-primary)]",
                        ].join(" ")}
                      >
                        {item.subject}
                      </p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                  <span
                    className={[
                      "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                      item.done
                        ? "border-transparent bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]"
                        : "border-black/[0.12] dark:border-white/[0.14]",
                    ].join(" ")}
                    aria-hidden="true"
                  >
                    {item.done && <Check className="h-3 w-3" />}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </GlassCard>

        {/* 2. Estúdio Pomodoro */}
        <GlassCard
          interactive
          padding="md"
          className="flex flex-col justify-between gap-6 md:col-span-6 lg:col-span-5"
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <Timer
                className="h-4 w-4 text-[var(--accent-lime-text)]"
                aria-hidden="true"
              />
              <span>Estúdio Pomodoro</span>
            </div>
            <h3 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Foco cronometrado com registro automático
            </h3>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Vincule cada ciclo à disciplina e ao tópico atual. Ao concluir, as
              horas líquidas entram direto no seu histórico.
            </p>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-black/[0.07] pt-4 dark:border-white/[0.07]">
            <ProgressRing
              value={72}
              size={92}
              strokeWidth={6}
              label="18:10"
              sublabel="Foco"
            />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-black/[0.03] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] dark:border-white/[0.08] dark:bg-white/[0.04]">
                <span
                  className="h-2 w-2 rounded-full bg-[#8B5CF6]"
                  aria-hidden="true"
                />
                <span className="truncate">Cálculo II</span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Ciclo 25/5 min com registro imediato ao finalizar.
              </p>
              <p className="tabular-nums text-[11px] font-medium text-[var(--accent-lime-text)]">
                +50 min registrados hoje
              </p>
            </div>
          </div>
        </GlassCard>

        {/* 3. Cronograma */}
        <GlassCard
          interactive
          padding="md"
          className="flex flex-col justify-between gap-6 md:col-span-6 lg:col-span-5"
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <CalendarDays
                className="h-4 w-4 text-[var(--accent-lime-text)]"
                aria-hidden="true"
              />
              <span>Cronograma</span>
            </div>
            <h3 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Plano semanal, grade de aulas e calendário
            </h3>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Distribua blocos de segunda a domingo, visualize seus horários de
              aula e acompanhe datas de provas e simulados.
            </p>
          </div>

          <div className="space-y-3 border-t border-black/[0.07] pt-4 dark:border-white/[0.07]">
            <div className="grid grid-cols-5 gap-1.5">
              {[
                { day: "Seg", bars: ["#8B5CF6", "#38BDF8"] },
                { day: "Ter", bars: ["#A3E635", "#FBBF24"] },
                { day: "Qua", bars: ["#8B5CF6", "#34D399"] },
                { day: "Qui", bars: ["#38BDF8", "#FB7185"] },
                { day: "Sex", bars: ["#A3E635"] },
              ].map((col) => (
                <div
                  key={col.day}
                  className="rounded-xl border border-black/[0.06] bg-black/[0.02] p-2 dark:border-white/[0.06] dark:bg-white/[0.025]"
                >
                  <p className="mb-2 text-center text-[11px] font-medium text-[var(--text-muted)]">
                    {col.day}
                  </p>
                  <div className="space-y-1.5">
                    {col.bars.map((color, idx) => (
                      <div
                        key={`${col.day}-${idx}`}
                        className="h-2 rounded-full opacity-85"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Próximo marco</span>
              <span className="tabular-nums font-medium text-[var(--text-primary)]">
                Simulado geral · Sáb
              </span>
            </div>
          </div>
        </GlassCard>

        {/* 4. Matérias */}
        <GlassCard
          interactive
          padding="md"
          className="flex flex-col justify-between gap-6 md:col-span-6 lg:col-span-7"
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <BookOpen
                className="h-4 w-4 text-[var(--accent-lime-text)]"
                aria-hidden="true"
              />
              <span>Matérias</span>
            </div>
            <h3 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Tópicos com progresso automático
            </h3>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Organize o edital ou ementa por disciplina e marque tópicos
              dominados para enxergar o avanço real do conteúdo.
            </p>
          </div>

          <div className="space-y-3.5 border-t border-black/[0.07] pt-4 dark:border-white/[0.07]">
            {[
              {
                name: "Cálculo II",
                done: 8,
                total: 10,
                pct: 80,
                color: "#8B5CF6",
              },
              {
                name: "Direito Constitucional",
                done: 6,
                total: 8,
                pct: 75,
                color: "#38BDF8",
              },
              {
                name: "Física Moderna",
                done: 4,
                total: 7,
                pct: 57,
                color: "#A3E635",
              },
            ].map((subject) => (
              <div key={subject.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: subject.color }}
                      aria-hidden="true"
                    />
                    {subject.name}
                  </span>
                  <span className="tabular-nums text-[var(--text-muted)]">
                    {subject.done}/{subject.total} tópicos ({subject.pct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/[0.07]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${subject.pct}%`,
                      backgroundColor: subject.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* 5. Revisões & Flashcards */}
        <GlassCard
          interactive
          padding="md"
          className="flex flex-col justify-between gap-6 md:col-span-6 lg:col-span-6"
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <Layers
                className="h-4 w-4 text-[var(--accent-lime-text)]"
                aria-hidden="true"
              />
              <span>Revisões & Flashcards</span>
            </div>
            <h3 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Revisão espaçada 1/7/30/90 e flashcards liberados
            </h3>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Mantenha o conteúdo fresco com intervalos automáticos ou
              personalizados e baralhos de flashcards ilimitados.
            </p>
          </div>

          <div className="space-y-3 border-t border-black/[0.07] pt-4 dark:border-white/[0.07]">
            <div className="flex flex-wrap items-center gap-1.5">
              {["D+1", "D+7", "D+30", "D+90"].map((step, idx) => (
                <span
                  key={step}
                  className={[
                    "tabular-nums rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                    idx === 1
                      ? "border-[var(--accent-lime-border)] bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]"
                      : "border-black/[0.08] bg-black/[0.025] text-[var(--text-secondary)] dark:border-white/[0.08] dark:bg-white/[0.03]",
                  ].join(" ")}
                >
                  {step}
                </span>
              ))}
            </div>

            <div className="rounded-2xl border border-black/[0.07] bg-black/[0.02] p-3.5 dark:border-white/[0.07] dark:bg-white/[0.025]">
              <p className="text-xs font-medium text-[var(--text-primary)]">
                Qual a condição para uma série geométrica convergir?
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {["Errei", "Difícil", "Bom", "Fácil"].map((rating, idx) => (
                  <span
                    key={rating}
                    className={[
                      "rounded-full border px-2.5 py-0.5 text-[11px]",
                      idx === 2
                        ? "border-slate-900/[0.14] bg-slate-900/[0.08] font-medium text-slate-950 dark:border-white/[0.15] dark:bg-white/[0.12] dark:text-white"
                        : "border-black/[0.07] text-[var(--text-muted)] dark:border-white/[0.08]",
                    ].join(" ")}
                  >
                    {rating}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </GlassCard>

        {/* 6. Desempenho */}
        <GlassCard
          interactive
          padding="md"
          className="flex flex-col justify-between gap-6 md:col-span-6 lg:col-span-6"
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <BarChart3
                className="h-4 w-4 text-[var(--accent-lime-text)]"
                aria-hidden="true"
              />
              <span>Desempenho</span>
            </div>
            <h3 className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Mapa anual de 365 dias e taxa de acerto
            </h3>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Acompanhe sua constância diária ao longo do ano, horas por
              matéria e evolução real nas questões resolvidas.
            </p>
          </div>

          <div className="space-y-3 border-t border-black/[0.07] pt-4 dark:border-white/[0.07]">
            <div
              className="grid grid-cols-14 gap-1"
              aria-hidden="true"
            >
              {HEATMAP_LEVELS.map((level, idx) => (
                <span
                  key={idx}
                  className={`aspect-square rounded-[4px] ${getHeatmapCellClass(level)}`}
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[var(--text-secondary)]">
                Taxa global de acerto
              </span>
              <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                84% em 240 questões
              </span>
            </div>
          </div>
        </GlassCard>
      </div>
    </section>
  );
}
