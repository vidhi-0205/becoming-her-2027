import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-b from-[#e48fa8] via-[#d77593] to-[#c46080] text-white border border-white/40 shadow-[0_10px_24px_-8px_rgba(190,90,122,0.58),inset_0_1px_0_rgba(255,255,255,0.48)] hover:brightness-105 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-8px_rgba(190,90,122,0.68),inset_0_1px_0_rgba(255,255,255,0.6)]",
  secondary:
    "bg-gradient-to-b from-white/85 to-white/60 text-ink border border-white/90 backdrop-blur-xl shadow-[0_8px_20px_-10px_rgba(154,82,108,0.22),inset_0_1px_0_rgba(255,255,255,0.95)] hover:from-white hover:to-white/80 hover:-translate-y-0.5",
  outline:
    "bg-white/35 text-ink border border-[#e3a8bb]/55 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] hover:bg-white/75 hover:border-rose/60 hover:-translate-y-0.5",
  ghost:
    "bg-transparent text-ink-muted hover:text-rose-deep hover:bg-white/60 border border-transparent hover:border-white/70",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-3.5 text-xs rounded-full gap-1.5 tracking-[0.01em]",
  md: "h-10 px-5 text-sm rounded-full gap-2 tracking-[0.01em]",
  lg: "h-11 px-6 text-sm rounded-full gap-2 tracking-[0.01em]",
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "relative inline-flex items-center justify-center font-medium transition-all duration-200 ease-out active:scale-[0.96] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/45 focus-visible:ring-offset-1 focus-visible:ring-offset-transparent disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none",
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
