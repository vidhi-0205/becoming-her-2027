import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

type BadgeTone = "neutral" | "rose" | "lavender" | "champagne" | "sage";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-champagne/60 text-ink-muted border-border",
  rose: "bg-blush text-rose-deep border-rose/25",
  lavender: "bg-lavender-soft text-ink border-lavender/35",
  champagne: "bg-champagne text-ink border-border-strong",
  sage: "bg-sage/15 text-ink border-sage/30",
};

export function Badge({
  className,
  tone = "neutral",
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-wide",
        toneClasses[tone],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
