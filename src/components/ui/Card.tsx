import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
  tone?: "surface" | "champagne" | "blush" | "lavender";
}

const toneClasses: Record<NonNullable<CardProps["tone"]>, string> = {
  surface: "bg-white/60",
  champagne: "bg-[#fceee8]/65",
  blush: "bg-[#f9dee7]/68",
  lavender: "bg-[#eee6f9]/68",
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
        "rounded-3xl border border-white/80 p-6 backdrop-blur-2xl backdrop-saturate-150 shadow-[var(--shadow-card)] transition-all duration-300 ease-out",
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
