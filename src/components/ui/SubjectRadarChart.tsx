"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Radar } from "lucide-react";

export interface SubjectRadarDatum {
  id: string;
  label: string;
  shortLabel: string;
  value: number; // normalized 0..100
  displayValue: string;
  color: string;
}

export interface SubjectRadarChartProps {
  data: SubjectRadarDatum[];
  emptyLabel?: string;
}

const LEVELS = [0.25, 0.5, 0.75, 1] as const;
const CENTER_X = 210;
const CENTER_Y = 154;
const BASE_RADIUS = 84;
const BASE_LABEL_RADIUS = 114;

function polarToCartesian(
  angleRad: number,
  distance: number
): { x: number; y: number } {
  return {
    x: CENTER_X + Math.cos(angleRad) * distance,
    y: CENTER_Y + Math.sin(angleRad) * distance,
  };
}

export function SubjectRadarChart({
  data,
  emptyLabel = "Cadastre matérias para visualizar o equilíbrio no radar.",
}: SubjectRadarChartProps) {
  const [focusedId, setFocusedId] = useState<string | null>(null);

  if (data.length === 0) {
    return (
      <div className="cs-subcard flex flex-1 flex-col items-center justify-center rounded-2xl border-dashed px-5 py-12 text-center">
        <Radar
          className="mb-2.5 h-5 w-5 text-[var(--text-muted)]"
          aria-hidden="true"
        />
        <p className="max-w-xs text-sm font-medium text-[var(--text-primary)]">
          Sem dados para o radar
        </p>
        <p className="mt-1 max-w-xs text-xs text-[var(--text-secondary)]">
          {emptyLabel}
        </p>
      </div>
    );
  }

  // Graceful horizontal summary bars when fewer than 3 subjects exist
  if (data.length < 3) {
    return (
      <div className="flex flex-1 flex-col justify-between gap-4">
        <ul className="space-y-3.5 pt-1" aria-label="Resumo por matéria">
          {data.map((item) => {
            const clamped = Math.max(0, Math.min(100, item.value));
            return (
              <li
                key={item.id}
                className="cs-subcard space-y-2 rounded-2xl px-4 py-3.5"
              >
                <div className="flex items-center justify-between gap-3 text-sm">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium text-[var(--text-primary)]">
                      {item.label}
                    </span>
                  </div>
                  <span className="shrink-0 tabular-nums text-xs font-semibold text-[var(--accent-lime-text)]">
                    {item.displayValue}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={Math.round(clamped)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${item.label}: ${item.displayValue}`}
                  className="h-2 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]"
                >
                  <motion.div
                    initial={false}
                    animate={{ width: `${clamped > 0 ? Math.max(4, clamped) : 0}%` }}
                    transition={{ type: "spring", stiffness: 165, damping: 22 }}
                    className="h-full rounded-full bg-[#65A30D] dark:bg-[#B8FF00]"
                  />
                </div>
              </li>
            );
          })}
        </ul>

        <p className="text-center text-xs text-[var(--text-muted)]">
          Cadastre 3 ou mais matérias para exibir o polígono completo do gráfico radar.
        </p>
      </div>
    );
  }

  const count = data.length;
  const isDense = count >= 7;
  const radius = isDense ? 76 : BASE_RADIUS;
  const labelRadius = isDense ? 106 : BASE_LABEL_RADIUS;

  const angles = data.map(
    (_, idx) => -Math.PI / 2 + (idx * 2 * Math.PI) / count
  );

  const hasAnyValue = data.some((item) => item.value > 0);

  const polygonPoints = data
    .map((item, idx) => {
      const ratio = Math.max(0, Math.min(1, item.value / 100));
      const pt = polarToCartesian(angles[idx], radius * ratio);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(" ");

  const activeDatum =
    focusedId !== null
      ? (data.find((item) => item.id === focusedId) ?? null)
      : null;

  return (
    <div className="flex flex-1 flex-col items-center justify-between gap-2">
      {/* Interactive top readout pill */}
      <div className="flex min-h-[28px] w-full items-center justify-end">
        {activeDatum ? (
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-900/[0.12] bg-slate-900/[0.06] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] tabular-nums dark:border-white/[0.14] dark:bg-white/[0.08]">
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: activeDatum.color }}
            />
            <span className="max-w-[160px] truncate">{activeDatum.label}:</span>
            <span className="font-semibold text-[var(--accent-lime-text)]">
              {activeDatum.displayValue}
            </span>
          </span>
        ) : (
          <span className="text-[11px] text-[var(--text-muted)]">
            Passe o mouse ou toque em uma matéria para detalhar
          </span>
        )}
      </div>

      {/* Responsive SVG Radar */}
      <div className="mx-auto w-full max-w-[430px] px-1">
        <svg
          viewBox="0 0 420 308"
          role="img"
          aria-label={`Gráfico radar de desempenho em ${data.length} matérias`}
          className="h-auto w-full select-none overflow-visible"
        >
          {/* Concentric N-gon web levels */}
          {LEVELS.map((level) => {
            const pts = angles
              .map((angle) => {
                const pt = polarToCartesian(angle, radius * level);
                return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
              })
              .join(" ");
            return (
              <polygon
                key={level}
                points={pts}
                fill="none"
                stroke={
                  level === 1 ? "var(--border-strong)" : "var(--border-glass)"
                }
                strokeWidth={level === 1 ? 1.2 : 1}
              />
            );
          })}

          {/* Radial spokes */}
          {angles.map((angle, idx) => {
            const end = polarToCartesian(angle, radius);
            return (
              <line
                key={data[idx].id}
                x1={CENTER_X}
                y1={CENTER_Y}
                x2={end.x}
                y2={end.y}
                stroke="var(--border-glass)"
                strokeWidth="1"
              />
            );
          })}

          {/* Subtle center dot when all values are 0, or animated lime polygon */}
          {!hasAnyValue ? (
            <circle
              cx={CENTER_X}
              cy={CENTER_Y}
              r={3}
              fill="var(--text-muted)"
              opacity={0.45}
            />
          ) : (
            <motion.polygon
              key={data.length}
              initial={false}
              animate={{ points: polygonPoints }}
              transition={{ type: "spring", stiffness: 165, damping: 22 }}
              strokeWidth={2}
              strokeLinejoin="round"
              className="fill-[#65A30D]/[0.18] stroke-[#65A30D] dark:fill-[#B8FF00]/[0.20] dark:stroke-[#B8FF00]"
            />
          )}

          {/* Vertices & Interactive Outer Axis Labels */}
          {data.map((item, idx) => {
            const ratio = Math.max(0, Math.min(1, item.value / 100));
            const vertex = polarToCartesian(angles[idx], radius * ratio);
            const labelPos = polarToCartesian(angles[idx], labelRadius);
            const isFocused = focusedId === item.id;

            let textAnchor: "start" | "middle" | "end" = "middle";
            let labelX = labelPos.x;
            if (labelPos.x < CENTER_X - 20) {
              textAnchor = "end";
              labelX = labelPos.x - 4;
            } else if (labelPos.x > CENTER_X + 20) {
              textAnchor = "start";
              labelX = labelPos.x + 4;
            }

            const labelYOffset =
              labelPos.y < CENTER_Y - 56
                ? -6
                : labelPos.y > CENTER_Y + 56
                  ? 11
                  : 2;

            return (
              <g key={item.id}>
                {item.value > 0 && (
                  <g
                    onMouseEnter={() => setFocusedId(item.id)}
                    onMouseLeave={() => setFocusedId(null)}
                    onClick={() =>
                      setFocusedId((prev) => (prev === item.id ? null : item.id))
                    }
                    className="cursor-pointer"
                  >
                    <circle
                      cx={vertex.x}
                      cy={vertex.y}
                      r={14}
                      fill="transparent"
                    />
                    {isFocused && (
                      <circle
                        cx={vertex.x}
                        cy={vertex.y}
                        r={9}
                        fill="none"
                        stroke="var(--border-strong)"
                        strokeWidth={1.5}
                      />
                    )}
                    <motion.circle
                      initial={false}
                      animate={{
                        cx: vertex.x,
                        cy: vertex.y,
                        r: isFocused ? 5.5 : 4,
                      }}
                      transition={{
                        type: "spring",
                        stiffness: 260,
                        damping: 22,
                      }}
                      fill={item.color}
                      stroke="var(--bg-canvas)"
                      strokeWidth={2}
                    />
                  </g>
                )}

                <g
                  role="button"
                  tabIndex={0}
                  aria-label={`${item.label}: ${item.displayValue}`}
                  onMouseEnter={() => setFocusedId(item.id)}
                  onMouseLeave={() => setFocusedId(null)}
                  onFocus={() => setFocusedId(item.id)}
                  onBlur={() => setFocusedId(null)}
                  onClick={() =>
                    setFocusedId((prev) => (prev === item.id ? null : item.id))
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setFocusedId((prev) =>
                        prev === item.id ? null : item.id
                      );
                    }
                  }}
                  className="cursor-pointer outline-none"
                >
                  <text
                    x={labelX}
                    y={labelPos.y + labelYOffset}
                    textAnchor={textAnchor}
                    className={`font-display ${
                      isDense ? "text-[11.5px]" : "text-[12.5px]"
                    } font-semibold transition-colors ${
                      isFocused
                        ? "fill-[var(--accent-lime-text)]"
                        : "fill-[var(--text-primary)]"
                    }`}
                  >
                    {item.shortLabel}
                  </text>
                  <text
                    x={labelX}
                    y={labelPos.y + labelYOffset + 14}
                    textAnchor={textAnchor}
                    className={`${
                      isDense ? "text-[10.5px]" : "text-[11px]"
                    } font-semibold tabular-nums ${
                      item.value > 0
                        ? "fill-[var(--accent-lime-text)]"
                        : "fill-[var(--text-secondary)]"
                    }`}
                  >
                    {item.displayValue}
                  </text>
                </g>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
