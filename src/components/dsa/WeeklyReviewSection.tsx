"use client";

import { Sparkles } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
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
  return (
    <div className="space-y-6">
      {/* Weekly Question Collection — cleanly separated metrics */}
      <Card tone="surface">
        <CardHeader>
          <CardTitle>
            Weekly Question Collection · {formatShortDate(collection.weekStartIso)} –{" "}
            {formatShortDate(collection.weekEndIso)}
          </CardTitle>
          <CardDescription>
            Clearly distinguishes tracked/added, attempted, solved, and revised problems.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/75 bg-white/50 p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
              Added / Tracked
            </p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink">
              {collection.added.length}
            </p>
          </div>
          <div className="rounded-2xl border border-white/75 bg-white/50 p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
              Attempted
            </p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink">
              {collection.attempted.length}
            </p>
          </div>
          <div className="rounded-2xl border border-white/75 bg-white/50 p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-rose-deep">
              Solved ({weeklyTarget} target)
            </p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink">
              {collection.solved.length}
            </p>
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
                : "No daily revisions resolved yet"}
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Status & Topics Covered */}
        <Card tone="champagne" className="lg:col-span-5 space-y-3">
          <CardHeader className="mb-0">
            <CardTitle>Week Snapshot</CardTitle>
          </CardHeader>
          <div className="space-y-2 text-sm text-ink">
            <div className="flex justify-between">
              <span className="text-ink-muted">Pending / Unfinished</span>
              <span className="font-semibold">{collection.pendingCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Needs Further Revision</span>
              <span className="font-semibold">{collection.needsRevisionCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Skipped Daily Revisions</span>
              <span className="font-semibold">{insights.missedRevisions}</span>
            </div>
          </div>

          {collection.topicsCovered.length > 0 && (
            <div className="space-y-1.5 border-t border-white/70 pt-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
                Topics Covered
              </p>
              <div className="flex flex-wrap gap-1.5">
                {collection.topicsCovered.map((t) => (
                  <Badge key={t} tone="lavender">
                    {t}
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
        <Card tone="blush" className="lg:col-span-7 space-y-3">
          <CardHeader className="mb-0">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-rose-deep" />
              <CardTitle>Recommendations for Next Week</CardTitle>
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
