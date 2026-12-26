"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart, RefreshCw, Sparkles } from "lucide-react";
import { useAffirmations } from "@/hooks/useAffirmations";

export function AffirmationBanner() {
  const { pool } = useAffirmations();
  const [index, setIndex] = useState(0);

  const current = pool[index % pool.length];

  return (
    <div className="affirmation-pill mb-3.5 flex items-center justify-between gap-3 rounded-full border border-white/80 bg-gradient-to-r from-[#ffeef4]/75 via-white/65 to-[#f3ecfb]/75 px-4 py-1.5 backdrop-blur-xl shadow-[var(--shadow-card)] transition-all">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/85 text-rose-deep shadow-sm">
          {current.is_favorite ? (
            <Heart className="h-3 w-3" fill="currentColor" />
          ) : (
            <Sparkles className="h-3 w-3" />
          )}
        </span>
        <p className="truncate font-display text-sm italic font-medium text-ink sm:text-base">
          &ldquo;{current.text}&rdquo;
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          title="Next affirmation"
          aria-label="Next affirmation"
          onClick={() => setIndex((prev) => (prev + 1) % pool.length)}
          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-muted transition-all hover:bg-white/85 hover:text-rose-deep active:rotate-90 cursor-pointer"
        >
          <RefreshCw className="h-3 w-3" />
        </button>
        <Link
          href="/goals"
          className="hidden sm:inline-flex rounded-full border border-white/85 bg-white/65 px-2.5 py-0.5 text-[10px] font-medium tracking-wider text-rose-deep uppercase transition-colors hover:bg-white"
        >
          {current.category}
        </Link>
      </div>
    </div>
  );
}
