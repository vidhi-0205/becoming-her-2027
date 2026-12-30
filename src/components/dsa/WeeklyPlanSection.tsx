"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  Flame,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardTitle,
  EmptyState,
} from "@/components/ui";
import { getWeekDates } from "@/lib/utils/calendar";
import { cn } from "@/lib/utils/cn";
import { formatShortDate, formatShortDayLabel } from "@/lib/utils/habits";
import { DAILY_POTD_TOPIC } from "@/lib/utils/weeklyPlan";
import type {
  DsaProblemRow,
  DsaWeeklyPlanItemRow,
  DsaWeeklyPlanRow,
} from "@/types";

interface WeeklyPlanSectionProps {
  weekStartIso: string;
  activePlan: DsaWeeklyPlanRow | null;
  items: DsaWeeklyPlanItemRow[];
  problems: DsaProblemRow[];
  dailyTarget: number;
  weeklyTarget: number;
  busy: boolean;
  onGeneratePlan: (regenerate: boolean) => Promise<void>;
  onToggleItem: (item: DsaWeeklyPlanItemRow) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
}

const KIND_BADGE: Record<
  DsaWeeklyPlanItemRow["task_kind"],
  { label: string; tone: "rose" | "lavender" | "champagne" | "neutral" }
> = {
  revision: { label: "Revision", tone: "rose" },
  new: { label: "New", tone: "lavender" },
  pending: { label: "Pending", tone: "champagne" },
  topic_practice: { label: "Topic", tone: "neutral" },
};

export function WeeklyPlanSection({
  weekStartIso,
  activePlan,
  items,
  problems,
  dailyTarget,
  weeklyTarget,
  busy,
  onGeneratePlan,
  onToggleItem,
  onDeleteItem,
}: WeeklyPlanSectionProps) {
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);

  const problemMap = new Map(problems.map((p) => [p.id, p]));
  const weekDates = getWeekDates(weekStartIso);
  const completedCount = items.filter((i) => i.completed).length;
  const pct =
    items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  return (
    <div className="min-w-0 space-y-6">
      <Card tone="lavender" className="min-w-0 overflow-hidden p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <CardTitle>
              Weekly Study Plan · {formatShortDate(weekStartIso)} –{" "}
              {formatShortDate(weekDates[6])}
            </CardTitle>
            <CardDescription>
              {activePlan
                ? `Version ${activePlan.generation_version} · Includes Daily POTD + distinct revisions · ${completedCount}/${items.length} done`
                : `Includes a daily LeetCode POTD, a different revision question each day, and weak-topic practice (${dailyTarget}/day · ${weeklyTarget}/week target).`}
            </CardDescription>
          </div>

          <div className="flex items-center gap-2">
            {activePlan ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => setConfirmRegenerate((prev) => !prev)}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Regenerate Plan</span>
              </Button>
            ) : (
              <Button
                size="sm"
                disabled={busy}
                onClick={() => onGeneratePlan(false)}
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Generate Weekly Plan</span>
                  </>
                )}
              </Button>
            )}
          </div>
        </div>

        {activePlan && (
          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-ink-muted">Weekly Progress</span>
              <span className="font-semibold text-rose-deep">{pct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/70">
              <div
                className="progress-shimmer h-full rounded-full bg-gradient-to-r from-[#e286a2] to-[#be8cd8] transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}

        {confirmRegenerate && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose/30 bg-white/70 px-4 py-3 text-xs">
            <p className="text-ink">
              Regenerating will safely <strong>archive</strong> your current
              plan (preserving its history) and create a fresh version with
              daily POTD and distinct revisions. Continue?
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setConfirmRegenerate(false)}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={busy}
                onClick={async () => {
                  await onGeneratePlan(true);
                  setConfirmRegenerate(false);
                }}
              >
                Confirm &amp; Archive Old
              </Button>
            </div>
          </div>
        )}
      </Card>

      {!activePlan ? (
        <EmptyState
          title="No weekly study plan generated yet"
          description="Generate a realistic 7-day plan with daily LeetCode POTD, a different revision question each day, pending tracked problems, and your weakest topics."
          action={
            <Button size="sm" disabled={busy} onClick={() => onGeneratePlan(false)}>
              <Sparkles className="h-4 w-4" />
              <span>Generate Weekly Plan</span>
            </Button>
          }
        />
      ) : (
        <div className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {weekDates.map((dateIso) => {
            const dayItems = items.filter((i) => i.planned_date === dateIso);
            const dayDone = dayItems.filter((i) => i.completed).length;

            return (
              <Card
                key={dateIso}
                tone="surface"
                className="min-w-0 overflow-hidden p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 border-b border-white/70 pb-2">
                  <h4 className="truncate font-display text-lg font-semibold text-ink">
                    {formatShortDayLabel(dateIso)} · {formatShortDate(dateIso)}
                  </h4>
                  <Badge tone="neutral" className="shrink-0">
                    {dayDone}/{dayItems.length}
                  </Badge>
                </div>

                {dayItems.length === 0 ? (
                  <p className="text-xs text-ink-subtle">Rest / buffer day</p>
                ) : (
                  <div className="space-y-2">
                    {dayItems.map((item) => {
                      const problem = item.problem_id
                        ? problemMap.get(item.problem_id)
                        : null;
                      const isPotd =
                        item.recommended_topic === DAILY_POTD_TOPIC ||
                        Boolean(item.title_override?.toLowerCase().includes("potd"));
                      const label =
                        problem?.title ??
                        item.title_override ??
                        `${item.recommended_topic} practice`;
                      const badge = isPotd
                        ? { label: "POTD", tone: "rose" as const }
                        : KIND_BADGE[item.task_kind];

                      return (
                        <div
                          key={item.id}
                          className={cn(
                            "rounded-2xl border p-2.5 space-y-1.5 transition-all",
                            isPotd
                              ? "border-rose/35 bg-blush/35 dark:bg-rose/10"
                              : "border-white/75 bg-white/50",
                            item.completed && "opacity-60"
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onToggleItem(item)}
                              className="flex min-w-0 flex-1 items-start gap-2 text-left cursor-pointer"
                            >
                              {item.completed ? (
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sage" />
                              ) : isPotd ? (
                                <Flame className="mt-0.5 h-4 w-4 shrink-0 text-rose-deep" />
                              ) : (
                                <Circle className="mt-0.5 h-4 w-4 shrink-0 text-rose/60" />
                              )}
                              <span
                                className={cn(
                                  "text-xs font-medium leading-snug text-ink",
                                  item.completed && "line-through"
                                )}
                              >
                                {label}
                              </span>
                            </button>
                            <button
                              type="button"
                              aria-label="Remove planned item"
                              disabled={busy}
                              onClick={() => onDeleteItem(item.id)}
                              className="shrink-0 text-ink-subtle hover:text-rose-deep cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-1 pl-6">
                            <Badge tone={badge.tone}>{badge.label}</Badge>
                            {!isPotd && (
                              <Badge tone="neutral" className="capitalize">
                                {item.target_difficulty}
                              </Badge>
                            )}
                            {isPotd && (
                              <a
                                href="https://leetcode.com/problemset/"
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-0.5 text-[10px] font-medium text-rose-deep hover:underline"
                              >
                                <span>Open</span>
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            )}
                            {problem?.problem_url && !isPotd && (
                              <a
                                href={problem.problem_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-0.5 text-[10px] font-medium text-rose-deep hover:underline"
                              >
                                <span>LeetCode</span>
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            )}
                          </div>
                          {item.notes && (
                            <p className="pl-6 text-[10px] text-ink-subtle">
                              {item.notes}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
