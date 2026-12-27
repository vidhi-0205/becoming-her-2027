import type { ReactNode } from "react";
import { AlertCircle, Loader2, Sparkles } from "lucide-react";
import { Button } from "./Button";
import { Card } from "./Card";

interface LoadingStateProps {
  message?: string;
  compact?: boolean;
}

export function LoadingState({
  message = "Gently loading your space...",
  compact = false,
}: LoadingStateProps) {
  if (compact) {
    return (
      <Card className="flex flex-col items-center justify-center gap-3 py-10 text-center">
        <div className="relative flex h-11 w-11 items-center justify-center rounded-full border border-rose/25 bg-blush/50">
          <span className="absolute inset-0 animate-ping rounded-full bg-rose/15" />
          <Loader2 className="relative h-5 w-5 animate-spin text-rose-deep" />
        </div>
        <p className="text-sm font-medium text-ink-muted">{message}</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4" role="status" aria-live="polite">
      <Card className="flex flex-col items-center justify-center gap-3 py-9 text-center">
        <div className="relative flex h-12 w-12 items-center justify-center rounded-full border border-rose/25 bg-blush/55 shadow-[var(--shadow-card)]">
          <span className="absolute inset-0 animate-ping rounded-full bg-rose/15" />
          <Loader2 className="relative h-5 w-5 animate-spin text-rose-deep" />
        </div>
        <p className="text-sm font-medium text-ink-muted">{message}</p>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i} className="space-y-3 p-4 sm:p-5">
            <div className="skeleton-shimmer h-3 w-20 rounded-full" />
            <div className="skeleton-shimmer h-6 w-3/4 rounded-xl" />
            <div className="skeleton-shimmer h-2.5 w-full rounded-full" />
            <div className="skeleton-shimmer h-2.5 w-2/3 rounded-full" />
          </Card>
        ))}
      </div>
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <Card tone="blush" className="flex flex-col items-center gap-3 py-10 text-center">
      <AlertCircle className="h-5 w-5 text-rose-deep" />
      <div className="space-y-1">
        <p className="font-display text-lg font-semibold text-ink">{title}</p>
        <p className="max-w-md text-sm text-ink-muted">{message}</p>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </Card>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <Card tone="champagne" className="flex flex-col items-center gap-3 py-12 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-rose-deep">
        <Sparkles className="h-4 w-4" />
      </div>
      <div className="space-y-1">
        <p className="font-display text-xl font-semibold text-ink">{title}</p>
        <p className="max-w-md text-sm text-ink-muted">{description}</p>
      </div>
      {action && <div className="pt-2">{action}</div>}
    </Card>
  );
}
