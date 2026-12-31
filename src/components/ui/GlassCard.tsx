import React, { type HTMLAttributes } from "react";

export type GlassCardPadding = "none" | "sm" | "md" | "lg";

export interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  padding?: GlassCardPadding;
}

const PADDING_CLASSES: Record<GlassCardPadding, string> = {
  none: "",
  sm: "p-4",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
};

export function GlassCard({
  interactive = false,
  padding = "md",
  className = "",
  children,
  ...rest
}: GlassCardProps) {
  return (
    <div
      className={[
        "glass-surface rounded-3xl border border-black/[0.08] dark:border-white/[0.08] backdrop-blur-xl",
        PADDING_CLASSES[padding],
        interactive
          ? "transition-colors duration-200 hover:border-black/[0.16] dark:hover:border-white/[0.16]"
          : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </div>
  );
}
