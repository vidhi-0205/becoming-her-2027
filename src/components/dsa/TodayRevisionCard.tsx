"use client";

import { useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  SkipForward,
  Sparkles,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from "@/components/ui";
import { formatShortDate } from "@/lib/utils/habits";
import type { RevisionCandidate } from "@/lib/utils/dailyRevision";
import type { DsaDailyRevisionRow, DsaProblemRow } from "@/types";

interface TodayRevisionCardProps {
  assignment: DsaDailyRevisionRow | null;
  problem: DsaProblemRow | null;
  lastRevisedDate: string | null;
  busy: boolean;
  hasEligibleProblems: boolean;
  upcomingCandidates?: RevisionCandidate[];
  onAssignToday: () => Promise<void>;
  onSwap?: () => Promise<void>;
  onComplete: (confidence: 1 | 2 | 3 | 4 | 5) => Promise<void>;
  onSkip: () => Promise<void>;
  onReschedule: (targetDate: string) => Promise<void>;
  onAddProblemClick: () => void;
}

export function TodayRevisionCard({
  assignment,
  problem,
  lastRevisedDate,
  busy,
  hasEligibleProblems,
  upcomingCandidates = [],
  onAssignToday,
  onSwap,
  onComplete,
  onSkip,
  onReschedule,
  onAddProblemClick,
}: TodayRevisionCardProps) {
  const [confidence, setConfidence] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [showReschedule, setShowReschedule] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState("");

  if (!hasEligibleProblems) {
    return (
      <Card tone="blush" className="min-w-0 overflow-hidden p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-medium tracking-[0.2em] text-rose-deep uppercase">
              <Sparkles className="h-3 w-3" />
              Today&apos;s Revision
            </p>
            <h3 className="font-display text-xl font-semibold text-ink">
              No eligible problems yet
            </h3>
            <p className="text-xs text-ink-muted">
              Add or import solved/attempted LeetCode questions to activate smart daily revisions.
            </p>
          </div>
          <Button size="sm" onClick={onAddProblemClick}>
            <Plus className="h-4 w-4" />
            <span>Add Question</span>
          </Button>
        </div>
      </Card>
    );
  }

  if (!assignment || !problem) {
    return (
      <Card tone="lavender" className="min-w-0 overflow-hidden p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-medium tracking-[0.2em] text-rose-deep uppercase">
              <Sparkles className="h-3 w-3" />
              Today&apos;s Revision
            </p>
            <h3 className="font-display text-xl font-semibold text-ink">
              Ready to pick today&apos;s smart revision
            </h3>
            <p className="text-xs text-ink-muted">
              Automatically rotates across different questions every day using cooldown tracking.
            </p>
          </div>
          <Button size="sm" disabled={busy} onClick={onAssignToday}>
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>Assign Today&apos;s Revision</span>
              </>
            )}
          </Button>
        </div>

        {upcomingCandidates.length > 0 && (
          <div className="border-t border-border/60 pt-3 space-y-2">
            <p className="text-[10px] font-semibold tracking-wider text-ink-subtle uppercase">
              Next in Smart Rotation
            </p>
            <div className="flex flex-wrap gap-1.5">
              {upcomingCandidates.slice(0, 3).map((c) => (
                <span
                  key={c.problem.id}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border/70 bg-surface/65 px-2.5 py-1 text-xs text-ink"
                >
                  <span className="truncate font-medium">{c.problem.title}</span>
                  <span className="text-[10px] text-ink-subtle capitalize shrink-0">
                    {c.problem.difficulty}
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}
      </Card>
    );
  }

  const isDone = assignment.status === "completed";
  const isSkipped = assignment.status === "skipped";
  const nextUp = upcomingCandidates
    .filter((c) => c.problem.id !== problem.id)
    .slice(0, 3);

  return (
    <Card tone={isDone ? "champagne" : "blush"} className="min-w-0 overflow-hidden p-4 sm:p-5 space-y-4">
      <CardHeader className="mb-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-[10px] font-medium tracking-[0.2em] text-rose-deep uppercase">
            <Sparkles className="h-3 w-3" />
            Today&apos;s Revision
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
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
            <Badge tone="neutral">{problem.topic}</Badge>
            {isDone && <Badge tone="sage">Completed</Badge>}
            {isSkipped && <Badge tone="champagne">Skipped</Badge>}
          </div>
        </div>

        <CardTitle className="text-xl sm:text-2xl">{problem.title}</CardTitle>
        <CardDescription>
          <span className="font-medium text-ink">Why selected:</span>{" "}
          {assignment.selection_reason || "Spaced-repetition rotation"}
          {lastRevisedDate && (
            <> · Last revised {formatShortDate(lastRevisedDate)}</>
          )}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        {!isDone && !isSkipped && (
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-40 sm:w-44">
              <Select
                id="daily-rev-conf"
                label="Confidence After"
                value={String(confidence)}
                onChange={(e) =>
                  setConfidence(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)
                }
                className="h-9 text-xs"
              >
                <option value="1">1 · Needs revisit</option>
                <option value="2">2 · Shaky</option>
                <option value="3">3 · Okay</option>
                <option value="4">4 · Confident</option>
                <option value="5">5 · Mastered</option>
              </Select>
            </div>

            <Button
              size="sm"
              disabled={busy}
              onClick={() => onComplete(confidence)}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Mark Completed</span>
            </Button>

            {onSwap && nextUp.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={onSwap}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Swap Question</span>
              </Button>
            )}

            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={onSkip}
            >
              <SkipForward className="h-3.5 w-3.5" />
              <span>Skip</span>
            </Button>

            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => setShowReschedule((prev) => !prev)}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              <span>Reschedule</span>
            </Button>

            {problem.problem_url && (
              <a
                href={problem.problem_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1 rounded-full border border-white/80 bg-white/60 px-3 text-xs font-medium text-rose-deep hover:bg-white transition-colors"
              >
                <span>Open LeetCode</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        )}

        {showReschedule && !isDone && !isSkipped && (
          <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-white/75 bg-white/50 p-3">
            <div className="w-44">
              <Input
                id="reschedule-date"
                type="date"
                label="Reschedule To"
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
                className="h-9"
              />
            </div>
            <Button
              size="sm"
              disabled={busy || !rescheduleDate}
              onClick={async () => {
                await onReschedule(rescheduleDate);
                setShowReschedule(false);
                setRescheduleDate("");
              }}
            >
              Confirm
            </Button>
          </div>
        )}

        {/* Next distinct questions queued in rotation */}
        {nextUp.length > 0 && (
          <div className="border-t border-border/50 pt-3 space-y-1.5">
            <p className="text-[10px] font-semibold tracking-wider text-ink-subtle uppercase">
              Up Next in Rotation (Different Each Day)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {nextUp.map((c) => (
                <span
                  key={c.problem.id}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border/70 bg-surface/65 px-2.5 py-1 text-[11px] text-ink"
                >
                  <span className="truncate font-medium">{c.problem.title}</span>
                  <span className="text-[10px] text-ink-subtle shrink-0">
                    {c.problem.topic}
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
