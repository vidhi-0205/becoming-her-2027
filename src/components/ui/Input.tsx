import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
}

export function Input({
  className,
  label,
  hint,
  id,
  ...props
}: InputProps) {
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
      <input
        id={id}
        className={cn(
          "h-10 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-subtle transition-colors duration-200 focus:border-rose focus:outline-none focus:ring-2 focus:ring-blush",
          className
        )}
        {...props}
      />
      {hint && <p className="text-xs text-ink-subtle">{hint}</p>}
    </div>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
}

export function Textarea({
  className,
  label,
  hint,
  id,
  ...props
}: TextareaProps) {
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
      <textarea
        id={id}
        className={cn(
          "min-h-[88px] w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle transition-colors duration-200 focus:border-rose focus:outline-none focus:ring-2 focus:ring-blush",
          className
        )}
        {...props}
      />
      {hint && <p className="text-xs text-ink-subtle">{hint}</p>}
    </div>
  );
}
