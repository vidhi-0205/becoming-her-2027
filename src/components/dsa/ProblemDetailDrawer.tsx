"use client";

import { ExternalLink, Flame, RotateCcw, X } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { formatShortDate } from "@/lib/utils/habits";
import type { DsaProblemRow, DsaRevisionRow } from "@/types";

interface ProblemDetailDrawerProps {
  problem: DsaProblemRow;
  revisions: DsaRevisionRow[];
  onClose: () => void;
  onLogRevision: () => void;
}

export function ProblemDetailDrawer({
  problem,
  revisions,
  onClose,
  onLogRevision,
}: ProblemDetailDrawerProps) {
  const history = revisions.filter((r) => r.problem_id === problem.id);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/25 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="h-full w-full max-w-md overflow-y-auto p-4 sm:p-6"
      >
        <Card tone="surface" className="min-h-full space-y-5 p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[10px] font-medium tracking-[0.2em] text-rose-deep uppercase">
                {problem.platform} · {problem.topic}
              </p>
              <h2 className="font-display text-2xl font-semibold text-ink">
                {problem.title}
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close detail view"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/70 text-ink-muted hover:text-ink cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge
              tone={
                problem.difficulty === "easy"
                  ? "sage"
                  : problem.difficulty === "medium"
                  ? "rose"
                  : "lavender"
              }
              className="capitalize"
            >
              {problem.difficulty}
            </Badge>
            <Badge tone="champagne" className="capitalize">
              {problem.status === "review" ? "Revision Needed" : problem.status}
            </Badge>
            {problem.is_difficult && (
              <Badge tone="rose">
                <Flame className="h-3 w-3" />
                Difficult
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/75 bg-white/45 p-3.5 text-xs">
            <div>
              <p className="text-ink-subtle">Solved Date</p>
              <p className="font-medium text-ink">
                {problem.solved_date ? formatShortDate(problem.solved_date) : "—"}
              </p>
            </div>
            <div>
              <p className="text-ink-subtle">Attempted Date</p>
              <p className="font-medium text-ink">
                {problem.attempted_date
                  ? formatShortDate(problem.attempted_date)
                  : "—"}
              </p>
            </div>
            <div className="col-span-2">
              <p className="text-ink-subtle">Normalized Slug</p>
              <p className="font-mono text-[11px] text-ink">
                {problem.problem_slug ?? "—"}
              </p>
            </div>
          </div>

          {(problem.problem_url || problem.solution_url) && (
            <div className="flex flex-wrap gap-2">
              {problem.problem_url && (
                <a
                  href={problem.problem_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-rose px-4 text-xs font-medium text-white hover:bg-rose-deep transition-colors"
                >
                  <span>Open on LeetCode</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              {problem.solution_url && (
                <a
                  href={problem.solution_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/80 bg-white/60 px-4 text-xs font-medium text-ink hover:bg-white/90 transition-colors"
                >
                  <span>My Solution</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          )}

          {problem.notes && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium tracking-wider text-ink-subtle uppercase">
                Personal Notes &amp; Approach
              </p>
              <p className="whitespace-pre-wrap rounded-2xl border border-white/75 bg-white/45 p-3.5 text-sm leading-relaxed text-ink">
                {problem.notes}
              </p>
            </div>
          )}

          <div className="space-y-2.5 border-t border-white/70 pt-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium tracking-wider text-ink-subtle uppercase">
                Revision History ({history.length})
              </p>
              <Button size="sm" variant="outline" onClick={onLogRevision}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Log Revision</span>
              </Button>
            </div>

            {history.length === 0 ? (
              <p className="text-xs text-ink-muted">No revisions logged yet.</p>
            ) : (
              <div className="space-y-2">
                {history.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-white/75 bg-white/50 p-3 text-xs"
                  >
                    <p className="font-medium text-ink">
                      {formatShortDate(rev.revised_at.slice(0, 10))} · Confidence{" "}
                      {rev.confidence_after}/5
                    </p>
                    {rev.next_review_date && (
                      <p className="text-ink-subtle">
                        Next due: {formatShortDate(rev.next_review_date)}
                      </p>
                    )}
                    {rev.notes && (
                      <p className="mt-1 text-ink-muted">{rev.notes}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
