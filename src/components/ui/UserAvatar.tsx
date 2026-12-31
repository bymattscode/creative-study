"use client";

import React, { useState } from "react";
import { sanitizeHttpsUrl } from "@/lib/storage/local-storage-repo";

export type UserAvatarSize = "xs" | "sm" | "nav" | "md" | "lg";

export interface UserAvatarProps {
  name?: string | null;
  avatarUrl?: string | null;
  size?: UserAvatarSize;
  className?: string;
}

const SIZE_CLASSES: Record<UserAvatarSize, string> = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-7 w-7 text-[11px]",
  nav: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-base",
};

export function getUserAvatarInitials(name?: string | null): string {
  const clean = (name ?? "").trim();
  if (!clean) return "CR";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  const first = parts[0].charAt(0);
  const last = parts[parts.length - 1].charAt(0);
  return `${first}${last}`.toUpperCase();
}

export function UserAvatar({
  name = "Creativo",
  avatarUrl,
  size = "md",
  className = "",
}: UserAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const cleanUrl = sanitizeHttpsUrl(avatarUrl);
  const showImage = Boolean(cleanUrl && failedUrl !== cleanUrl);
  const initials = getUserAvatarInitials(name);

  return (
    <span
      className={[
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full",
        "border border-black/[0.10] bg-slate-900/[0.08] font-display font-semibold text-slate-900 select-none",
        "dark:border-white/[0.14] dark:bg-white/[0.10] dark:text-zinc-100",
        SIZE_CLASSES[size],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {showImage && cleanUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cleanUrl}
          alt={`Avatar de ${name || "Creativo"}`}
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(cleanUrl)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </span>
  );
}
