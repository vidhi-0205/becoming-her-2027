"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function SitePreloader() {
  const [phase, setPhase] = useState<"visible" | "fading" | "hidden">("visible");

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setPhase("fading");
    }, 950);

    const hideTimer = window.setTimeout(() => {
      setPhase("hidden");
    }, 1400);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (phase === "hidden") return null;

  return (
    <div
      role="status"
      aria-label="Loading Becoming Her 2027"
      className={cn(
        "site-preloader-bg fixed inset-0 z-[200] flex flex-col items-center justify-center px-6 transition-all duration-450 ease-out",
        phase === "fading"
          ? "pointer-events-none opacity-0 scale-[1.02]"
          : "opacity-100 scale-100"
      )}
    >
      {/* Ambient soft glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-64 w-64 rounded-full bg-rose/20 blur-3xl animate-pulse"
      />

      <div className="relative flex flex-col items-center gap-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/80 bg-white/60 text-rose-deep shadow-[var(--shadow-card)] backdrop-blur-xl dark:border-white/15 dark:bg-white/10">
          <Sparkles className="h-5 w-5 animate-pulse" strokeWidth={1.6} />
        </div>

        <div className="space-y-1">
          <p className="text-[11px] font-semibold tracking-[0.34em] text-rose-deep uppercase">
            2027
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-ink">
            Becoming Her
          </h1>
          <p className="text-xs tracking-[0.14em] text-ink-subtle uppercase">
            Preparing your space
          </p>
        </div>

        <div className="mt-2 h-[3px] w-44 overflow-hidden rounded-full bg-rose/15">
          <div className="preloader-fill-bar h-full w-full rounded-full bg-gradient-to-r from-[#e8a4b8] via-[#c97392] to-[#b59ad6]" />
        </div>
      </div>
    </div>
  );
}
