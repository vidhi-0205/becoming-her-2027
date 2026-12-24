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
          className="text-xs font-medium tracking-wide text-ink-muted uppercase"
        >
          {label}
        </label>
      )}
      <select
        id={id}
        className={cn(
          "h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink transition-colors duration-200 focus:border-rose focus:outline-none focus:ring-2 focus:ring-blush",
          className
        )}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}
