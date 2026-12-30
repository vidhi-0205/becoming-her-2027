"use client";

import { Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { cn } from "@/lib/utils/cn";
import { formatShortDate } from "@/lib/utils/habits";
import type {
  WeeklyCollectionSummary,
  WeeklyReviewInsights,
} from "@/lib/utils/weeklyPlan";

interface WeeklyReviewSectionProps {
  collection: WeeklyCollectionSummary;
  insights: WeeklyReviewInsights;
  revisionCompletionRate: number | null;
  weeklyTarget: number;
}

export function WeeklyReviewSection({
  collection,
  insights,
  revisionCompletionRate,
  weeklyTarget,
}: WeeklyReviewSectionProps) {
  const targetPct = Math.min(
    100,
    Math.max(0, insights.solvedVsTargetPct ?? 0)
  );
  const statusTone =
    (insights.solvedVsTargetPct ?? 0) >= 100
      ? "sage"
      : (insights.solvedVsTargetPct ?? 0) >= 60
      ? "lavender"
      : "rose";
  const statusLabel =
    (insights.solvedVsTargetPct ?? 0) >= 100
      ? "Target Exceeded"
      : (insights.solvedVsTargetPct ?? 0) >= 60
      ? "On Track"
      : "Building Momentum";

  return (
    <div className="min-w-0 space-y-6">
      {/* Weekly Question Collection — cleanly separated smart metrics */}
      <Card tone="surface" className="min-w-0 overflow-hidden">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>
              Weekly Review · {formatShortDate(collection.weekStartIso)} –{" "}
              {formatShortDate(collection.weekEndIso)}
            </CardTitle>
            <Badge tone={statusTone}>{statusLabel}</Badge>
          </div>
          <CardDescription>
            Live progress, difficulty balance, revision discipline, and week-over-week momentum.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-white/75 bg-white/50 p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                Added / Tracked
              </p>
              <p className="mt-1 font-display text-3xl font-semibold text-ink">
                {collection.added.length}
              </p>
              <p className="text-[11px] text-ink-muted">
                Attempted: {collection.attempted.length}
              </p>
            </div>

            <div className="rounded-2xl border border-white/75 bg-white/50 p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-rose-deep">
                Solved ({weeklyTarget} target)
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <p className="font-display text-3xl font-semibold text-ink">
                  {collection.solved.length}
                </p>
                {insights.previousWeekSolvedCount > 0 &&
                  insights.weekOverWeekDelta !== 0 && (
                    <span
                      className={cn(
                        "inline-flex items-center gap-0.5 text-xs font-semibold",
                        insights.weekOverWeekDelta > 0
                          ? "text-sage"
                          : "text-rose-deep"
                      )}
                    >
                      {insights.weekOverWeekDelta > 0 ? (
                        <TrendingUp className="h-3.5 w-3.5" />
                      ) : (
                        <TrendingDown className="h-3.5 w-3.5" />
                      )}
                      {insights.weekOverWeekDelta > 0 ? "+" : ""}
                      {insights.weekOverWeekDelta} vs last wk
                    </span>
                  )}
              </div>
              <p className="text-[11px] text-ink-muted">
                {collection.difficultyCounts.easy}E ·{" "}
                {collection.difficultyCounts.medium}M ·{" "}
                {collection.difficultyCounts.hard}H
              </p>
            </div>

            <div className="rounded-2xl border border-white/75 bg-white/50 p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                Revised
              </p>
              <p className="mt-1 font-display text-3xl font-semibold text-ink">
                {collection.revisedCount}
              </p>
              <p className="text-[11px] text-ink-muted">
                {revisionCompletionRate !== null
                  ? `Daily rate: ${revisionCompletionRate}%`
                  : `${insights.completedRevisions} done · ${insights.missedRevisions} skipped`}
              </p>
            </div>

            <div className="rounded-2xl border border-white/75 bg-white/50 p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                Overdue Revisions
              </p>
              <p
                className={cn(
                  "mt-1 font-display text-3xl font-semibold",
                  insights.overdueCount > 0 ? "text-rose-deep" : "text-sage"
                )}
              >
                {insights.overdueCount}
              </p>
              <p className="text-[11px] text-ink-muted">
                {insights.overdueCount === 0
                  ? "All caught up"
                  : "Queue via Daily Revision"}
              </p>
            </div>
          </div>

          {/* Weekly Target Attainment Bar */}
          <div className="space-y-1.5 rounded-2xl border border-border/60 bg-surface/50 px-4 py-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-ink-muted">
                Weekly Solve Target Attainment
              </span>
              <span className="font-semibold text-ink">
                {collection.solved.length} / {weeklyTarget} (
                {insights.solvedVsTargetPct ?? 0}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-champagne/70">
              <div
                className="progress-shimmer h-full rounded-full bg-gradient-to-r from-[#e286a2] to-[#be8cd8] transition-all duration-500"
                style={{ width: `${targetPct}%` }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid min-w-0 gap-6 lg:grid-cols-12">
        {/* Difficulty Balance + Topics Snapshot */}
        <Card tone="champagne" className="min-w-0 overflow-hidden lg:col-span-5 space-y-4">
          <CardHeader className="mb-0">
            <CardTitle>Difficulty &amp; Topic Balance</CardTitle>
          </CardHeader>

          {/* Difficulty Mix Bars */}
          <div className="space-y-2.5 text-xs">
            {(
              [
                {
                  label: "Easy",
                  count: collection.difficultyCounts.easy,
                  pct: insights.difficultyShare.easyPct,
                  color: "bg-sage",
                },
                {
                  label: "Medium",
                  count: collection.difficultyCounts.medium,
                  pct: insights.difficultyShare.mediumPct,
                  color: "bg-rose",
                },
                {
                  label: "Hard",
                  count: collection.difficultyCounts.hard,
                  pct: insights.difficultyShare.hardPct,
                  color: "bg-lavender",
                },
              ] as const
            ).map((d) => (
              <div key={d.label} className="space-y-1">
                <div className="flex justify-between text-ink-muted">
                  <span className="font-medium text-ink">{d.label}</span>
                  <span>
                    {d.count} ({d.pct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/70">
                  <div
                    className={cn("h-full rounded-full transition-all duration-300", d.color)}
                    style={{ width: `${d.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 border-t border-white/70 pt-3 text-xs text-ink">
            <div className="flex justify-between">
              <span className="text-ink-muted">Pending / Unfinished</span>
              <span className="font-semibold">{collection.pendingCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Needs Further Revision</span>
              <span className="font-semibold">{collection.needsRevisionCount}</span>
            </div>
            {insights.planTotalCount > 0 && (
              <div className="flex justify-between">
                <span className="text-ink-muted">Weekly Plan Done</span>
                <span className="font-semibold">
                  {insights.planCompletedCount}/{insights.planTotalCount}
                </span>
              </div>
            )}
          </div>

          {insights.strongTopics.length > 0 && (
            <div className="space-y-1.5 border-t border-white/70 pt-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                Strongest Topics
              </p>
              <div className="flex flex-wrap gap-1.5">
                {insights.strongTopics.map((t) => (
                  <Badge key={t.topic} tone="sage">
                    {t.topic} ({t.solved})
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {insights.weakTopics.length > 0 && (
            <div className="space-y-1.5 border-t border-white/70 pt-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-rose-deep">
                Weak Topics to Prioritize
              </p>
              <div className="flex flex-wrap gap-1.5">
                {insights.weakTopics.map((t) => (
                  <Badge key={t} tone="rose">
                    {t}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Actionable Data-Driven Recommendations */}
        <Card tone="blush" className="min-w-0 overflow-hidden lg:col-span-7 space-y-3">
          <CardHeader className="mb-0">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-rose-deep" />
              <CardTitle>Smart Recommendations for Next Week</CardTitle>
            </div>
            <CardDescription>
              Explainable insights generated strictly from your actual Supabase data.
            </CardDescription>
          </CardHeader>

          <ul className="space-y-2.5">
            {insights.recommendations.map((rec, i) => (
              <li
                key={i}
                className="flex items-start gap-2.5 rounded-2xl border border-white/80 bg-white/55 px-4 py-3 text-sm leading-relaxed text-ink"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-deep" />
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
