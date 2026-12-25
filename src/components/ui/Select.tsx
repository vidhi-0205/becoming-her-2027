import type { SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
}

export function Select({
  className,
  label,
  id,
  children,
  ...props
}: SelectProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={id}
          className="text-[11px] font-medium tracking-wider text-ink-muted uppercase"
        >
          {label}
        </label>
      )}
      <select
        id={id}
        className={cn(
          "h-10 w-full rounded-2xl border border-white/80 bg-white/65 px-3 text-sm text-ink backdrop-blur-md transition-all duration-200 focus:border-rose/60 focus:bg-white/90 focus:outline-none focus:ring-2 focus:ring-rose/20",
          className
        )}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}
