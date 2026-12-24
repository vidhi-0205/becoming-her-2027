import type { ReactNode } from "react";
import { AlertCircle, Loader2, Sparkles } from "lucide-react";
import { Button } from "./Button";
import { Card } from "./Card";

interface LoadingStateProps {
  message?: string;
}

export function LoadingState({
  message = "Gently loading your space...",
}: LoadingStateProps) {
  return (
    <Card className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <Loader2 className="h-5 w-5 animate-spin text-rose-deep" />
      <p className="text-sm text-ink-muted">{message}</p>
    </Card>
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
