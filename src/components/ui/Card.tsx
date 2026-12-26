import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
  tone?: "surface" | "champagne" | "blush" | "lavender";
}

const toneClasses: Record<NonNullable<CardProps["tone"]>, string> = {
  surface:
    "glass-tone-surface bg-gradient-to-br from-white/72 via-white/56 to-[#fff5f8]/52",
  champagne:
    "glass-tone-champagne bg-gradient-to-br from-[#fff5f0]/78 via-[#fceee8]/64 to-[#f8e6df]/56",
  blush:
    "glass-tone-blush bg-gradient-to-br from-[#ffeef4]/80 via-[#f9dee7]/66 to-[#f5d5e2]/56",
  lavender:
    "glass-tone-lavender bg-gradient-to-br from-[#f6f1fc]/80 via-[#eee6f9]/66 to-[#e8dcf7]/56",
};

export function Card({
  className,
  hoverable = false,
  tone = "surface",
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-[24px] sm:rounded-[28px] border border-white/85 p-4 sm:p-6 backdrop-blur-2xl backdrop-saturate-[1.65] shadow-[var(--shadow-card)] transition-all duration-300 ease-out",
        toneClasses[tone],
        hoverable &&
          "hover:-translate-y-1 hover:border-white hover:shadow-[var(--shadow-soft)]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("mb-4 flex flex-col gap-1", className)} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(
        "font-display text-xl font-semibold tracking-tight text-ink",
        className
      )}
      {...props}
    >
      {children}
    </h3>
  );
}

export function CardDescription({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn("text-sm leading-relaxed text-ink-muted", className)}
      {...props}
    >
      {children}
    </p>
  );
}

export function CardContent({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("text-sm text-ink", className)} {...props}>
      {children}
    </div>
  );
}
