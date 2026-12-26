"use client";

import { useState } from "react";
import { cn } from "@/lib/utils/cn";

interface FlipDigitCardProps {
  value: string;
  label?: string;
  size?: "sm" | "md" | "lg";
}

const sizeClasses: Record<
  NonNullable<FlipDigitCardProps["size"]>,
  { card: string; text: string; hinge: string }
> = {
  sm: {
    card: "h-10 w-10 sm:h-12 sm:w-12 rounded-xl",
    text: "text-lg sm:text-xl",
    hinge: "h-1.5 w-1",
  },
  md: {
    card: "h-14 w-14 sm:h-16 sm:w-16 rounded-2xl",
    text: "text-2xl sm:text-3xl",
    hinge: "h-2 w-1",
  },
  lg: {
    card: "h-16 w-16 sm:h-24 sm:w-24 rounded-2xl",
    text: "text-3xl sm:text-5xl",
    hinge: "h-2.5 w-1.5",
  },
};

export function FlipDigitCard({
  value,
  label,
  size = "lg",
}: FlipDigitCardProps) {
  const s = sizeClasses[size];
  const [state, setState] = useState({
    prevValue: value,
    currentValue: value,
    flipKey: 0,
  });

  // React-recommended render-time derived state update (no useEffect cascade)
  if (value !== state.currentValue) {
    setState({
      prevValue: state.currentValue,
      currentValue: value,
      flipKey: state.flipKey + 1,
    });
  }

  const isFlipping = state.prevValue !== state.currentValue;

  return (
    <div className="flex flex-col items-center gap-1">
      <div
        className={cn(
          "flip-card-perspective relative overflow-hidden border border-white/90 bg-[#f9e1ea] shadow-[0_14px_28px_-10px_rgba(190,90,122,0.38),0_2px_0_rgba(255,255,255,0.8)] select-none",
          s.card
        )}
      >
        {/* Static TOP half (shows NEW value behind flipping top) */}
        <div className="absolute inset-x-0 top-0 h-1/2 overflow-hidden bg-gradient-to-b from-white to-[#fff2f6]">
          <span
            className={cn(
              "absolute inset-x-0 top-0 flex h-[200%] items-center justify-center font-mono font-semibold text-ink tabular-nums",
              s.text
            )}
          >
            {state.currentValue}
          </span>
        </div>

        {/* Static BOTTOM half (shows OLD value until new bottom flips down) */}
        <div className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden bg-gradient-to-b from-[#fbe6ee] to-[#f4d4e0]">
          <span
            className={cn(
              "absolute inset-x-0 bottom-0 flex h-[200%] items-center justify-center font-mono font-semibold text-ink tabular-nums",
              s.text
            )}
          >
            {isFlipping ? state.prevValue : state.currentValue}
          </span>
        </div>

        {/* Animated TOP Flap (old value flips down from 0deg -> -90deg) */}
        {isFlipping && (
          <div
            key={`top-${state.flipKey}`}
            className="flip-animate-top absolute inset-x-0 top-0 z-20 h-1/2 overflow-hidden bg-gradient-to-b from-white to-[#fff0f5] shadow-md"
          >
            <span
              className={cn(
                "absolute inset-x-0 top-0 flex h-[200%] items-center justify-center font-mono font-semibold text-ink tabular-nums",
                s.text
              )}
            >
              {state.prevValue}
            </span>
          </div>
        )}

        {/* Animated BOTTOM Flap (new value flips down from 90deg -> 0deg) */}
        {isFlipping && (
          <div
            key={`bot-${state.flipKey}`}
            className="flip-animate-bottom absolute inset-x-0 bottom-0 z-20 h-1/2 overflow-hidden bg-gradient-to-b from-[#fbe6ee] to-[#f4d4e0] shadow-inner"
            onAnimationEnd={() =>
              setState((prev) => ({ ...prev, prevValue: prev.currentValue }))
            }
          >
            <span
              className={cn(
                "absolute inset-x-0 bottom-0 flex h-[200%] items-center justify-center font-mono font-semibold text-ink tabular-nums",
                s.text
              )}
            >
              {state.currentValue}
            </span>
          </div>
        )}

        {/* Split-flap center hinge line & notches */}
        <div className="pointer-events-none absolute inset-x-0 top-1/2 z-30 h-[2px] -translate-y-1/2 bg-[#d99fb4]/50 shadow-[0_1px_0_rgba(255,255,255,0.8)]" />
        <span
          className={cn(
            "pointer-events-none absolute left-0 top-1/2 z-30 -translate-y-1/2 rounded-r-full bg-[#c9849e]/45",
            s.hinge
          )}
        />
        <span
          className={cn(
            "pointer-events-none absolute right-0 top-1/2 z-30 -translate-y-1/2 rounded-l-full bg-[#c9849e]/45",
            s.hinge
          )}
        />
      </div>

      {label && (
        <span className="text-[9px] font-medium tracking-[0.2em] text-ink-subtle uppercase">
          {label}
        </span>
      )}
    </div>
  );
}

interface FlipClockProps {
  left: string;
  right: string;
  seconds?: string;
  leftLabel?: string;
  rightLabel?: string;
  secondsLabel?: string;
  size?: "sm" | "md" | "lg";
  suffix?: string;
}

export function FlipClock({
  left,
  right,
  seconds,
  leftLabel,
  rightLabel,
  secondsLabel,
  size = "lg",
  suffix,
}: FlipClockProps) {
  return (
    <div className="inline-flex max-w-full flex-nowrap items-center gap-1 sm:gap-2">
      <FlipDigitCard value={left} label={leftLabel} size={size} />
      <div
        className={cn("flex flex-col gap-1.5", leftLabel && "pb-4")}
        aria-hidden="true"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-rose/80" />
        <span className="h-1.5 w-1.5 rounded-full bg-rose/80" />
      </div>
      <FlipDigitCard value={right} label={rightLabel} size={size} />
      {seconds !== undefined && (
        <>
          <div
            className={cn("flex flex-col gap-1.5", leftLabel && "pb-4")}
            aria-hidden="true"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-rose/80" />
            <span className="h-1.5 w-1.5 rounded-full bg-rose/80" />
          </div>
          <FlipDigitCard value={seconds} label={secondsLabel} size={size} />
        </>
      )}
      {suffix && (
        <span
          className={cn(
            "ml-1 rounded-full border border-white/90 bg-white/75 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-rose-deep shadow-sm",
            leftLabel && "mb-4"
          )}
        >
          {suffix}
        </span>
      )}
    </div>
  );
}
