"use client";

import { cn } from "@/lib/utils/cn";

interface ProgressRingProps {
  value: number; // 0 - 100
  size?: number;
  strokeWidth?: number;
  tone?: "rose" | "lavender" | "sage";
  centerText: string;
  subText?: string;
  className?: string;
}

const GRADIENT_IDS = {
  rose: { from: "#e589a5", to: "#c46286" },
  lavender: { from: "#cfa3e8", to: "#e084a4" },
  sage: { from: "#95c8a6", to: "#6fa684" },
};

export function ProgressRing({
  value,
  size = 92,
  strokeWidth = 8,
  tone = "rose",
  centerText,
  subText,
  className,
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const gradId = `ring-grad-${tone}`;
  const colors = GRADIENT_IDS[tone];

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center",
        className
      )}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={colors.from} />
            <stop offset="100%" stopColor={colors.to} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(217, 124, 152, 0.16)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display text-xl font-semibold leading-none text-ink">
          {centerText}
        </span>
        {subText && (
          <span className="mt-0.5 text-[9px] font-medium tracking-wider text-ink-subtle uppercase">
            {subText}
          </span>
        )}
      </div>
    </div>
  );
}
