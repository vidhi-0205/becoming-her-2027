"use client";

import { useMemo, useState } from "react";
import { Check, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Textarea,
} from "@/components/ui";
import { createJournalEntry } from "@/lib/queries/goals";
import { createClient } from "@/lib/supabase/client";
import { addDaysIso, formatShortDate } from "@/lib/utils/habits";
import type { JournalEntryRow, TaskRow } from "@/types";

interface SundayResetSectionProps {
  userId: string;
  todayIso: string;
  tasks: TaskRow[];
  pastResets: JournalEntryRow[];
  onResetSaved: (entry: JournalEntryRow) => void;
}

export function SundayResetSection({
  userId,
  todayIso,
  tasks,
  pastResets,
  onResetSaved,
}: SundayResetSectionProps) {
  const [reflection, setReflection] = useState("");
  const [nextWeekPlan, setNextWeekPlan] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sevenDaysAgo = todayIso ? addDaysIso(todayIso, -7) : "";
  const sevenDaysAhead = todayIso ? addDaysIso(todayIso, 7) : "";

  const completedThisWeek = useMemo(() => {
    return tasks.filter((t) => {
      if (t.status !== "completed") return false;
      const dateStr = (t.completed_at ?? t.updated_at).slice(0, 10);
      return !sevenDaysAgo || dateStr >= sevenDaysAgo;
    });
  }, [tasks, sevenDaysAgo]);

  const upcomingPriorities = useMemo(() => {
    return tasks
      .filter((t) => {
        if (t.status === "completed") return false;
        if (!t.due_date) return t.priority === "high";
        return t.due_date >= todayIso && (!sevenDaysAhead || t.due_date <= sevenDaysAhead);
      })
      .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"))
      .slice(0, 6);
  }, [tasks, todayIso, sevenDaysAhead]);

  const handleSaveReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!reflection.trim() && !nextWeekPlan.trim()) {
      setError("Write a quick reflection or next week's plan to save your reset.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const combined = [
        reflection.trim() ? `Weekly Reflection:\n${reflection.trim()}` : "",
        nextWeekPlan.trim() ? `Next Week's Plan:\n${nextWeekPlan.trim()}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      const res = await createJournalEntry(supabase, {
        user_id: userId,
        entry_date: todayIso,
        entry_type: "scripting",
        prompt: `Sunday Reset · ${formatShortDate(todayIso)}`,
        reflection: combined,
        gratitude: [],
      });

      if (res.error || !res.data) {
        setError(res.error ?? "Could not save Sunday Reset.");
        return;
      }

      onResetSaved(res.data);
      setReflection("");
      setNextWeekPlan("");
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <div className="grid min-w-0 gap-5 sm:gap-6 lg:grid-cols-12">
        {/* Completed Tasks This Week */}
        <Card tone="surface" className="min-w-0 overflow-hidden lg:col-span-6">
          <CardHeader>
            <CardTitle>Completed This Week ({completedThisWeek.length})</CardTitle>
            <CardDescription>
              Celebrate every finished task from the past 7 days.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {completedThisWeek.length === 0 ? (
              <p className="text-sm text-ink-muted">
                No completed tasks recorded in the last 7 days yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {completedThisWeek.slice(0, 8).map((t) => (
                  <li
                    key={t.id}
                    className="flex min-w-0 items-center gap-2.5 text-sm text-ink"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-sage" />
                    <span className="min-w-0 flex-1 truncate">{t.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Upcoming Priorities */}
        <Card tone="champagne" className="min-w-0 overflow-hidden lg:col-span-6">
          <CardHeader>
            <CardTitle>Upcoming Priorities</CardTitle>
            <CardDescription>
              Due in the next 7 days or marked high priority.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {upcomingPriorities.length === 0 ? (
              <p className="text-sm text-ink-muted">
                Your next week is open. Add tasks in Daily Planner anytime.
              </p>
            ) : (
              <ul className="space-y-2">
                {upcomingPriorities.map((t) => (
                  <li
                    key={t.id}
                    className="flex min-w-0 items-center justify-between gap-2 text-sm"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium text-ink">
                      {t.title}
                    </span>
                    <Badge tone={t.priority === "high" ? "rose" : "neutral"} className="shrink-0">
                      {t.due_date ? formatShortDate(t.due_date) : t.priority}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Reset Reflection & Next Week Plan Form */}
      <Card tone="blush" className="min-w-0 overflow-hidden">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-rose-deep" />
              <CardTitle>Sunday Reset Reflection</CardTitle>
            </div>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-sage">
                <Check className="h-3.5 w-3.5" />
                Saved to Journal
              </span>
            )}
          </div>
          <CardDescription>
            Stored privately in your existing Supabase `journal_entries` table.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveReset} className="space-y-4">
            {error && (
              <p role="alert" className="text-xs text-rose-deep">
                {error}
              </p>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              <Textarea
                id="sr-reflection"
                label="Weekly Reflection"
                placeholder="What went well? What drained my energy? What am I proud of?"
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                className="min-h-[120px]"
              />
              <Textarea
                id="sr-next-week"
                label="Next Week's Plan & Intentions"
                placeholder="My top 3 themes for next week, deadlines to prepare for, and self-care commitments..."
                value={nextWeekPlan}
                onChange={(e) => setNextWeekPlan(e.target.value)}
                className="min-h-[120px]"
              />
            </div>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Saving Reset...</span>
                </>
              ) : (
                <span>Save Sunday Reset</span>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {pastResets.length > 0 && (
        <Card tone="surface" className="min-w-0 overflow-hidden">
          <CardHeader>
            <CardTitle>Past Sunday Resets</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 divide-y divide-border/70">
            {pastResets.slice(0, 6).map((entry) => (
              <div key={entry.id} className="pt-4 first:pt-0 space-y-1.5">
                <p className="text-xs font-medium tracking-wider text-rose-deep uppercase">
                  {entry.prompt}
                </p>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-muted">
                  {entry.reflection}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
