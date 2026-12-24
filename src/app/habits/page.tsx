"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  Archive,
  ArchiveRestore,
  Check,
  Flame,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { HabitForm, type HabitFormValues } from "@/components/habits/HabitForm";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  PageHeader,
} from "@/components/ui";
import { useAuthUser } from "@/hooks/useAuthUser";
import {
  createHabit,
  deleteHabit,
  listHabitLogs,
  listHabits,
  logHabitCompletion,
  removeHabitCompletion,
  updateHabit,
} from "@/lib/queries/habits";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { getTodayIsoDate } from "@/lib/utils/date";
import {
  computeHabitStats,
  formatShortDate,
  formatShortDayLabel,
  getRecentIsoDates,
} from "@/lib/utils/habits";
import type { HabitLogRow, HabitRow } from "@/types";

const CATEGORY_TONE: Record<
  HabitRow["category"],
  "rose" | "sage" | "lavender" | "champagne" | "neutral"
> = {
  mindset: "lavender",
  health: "sage",
  career: "rose",
  study: "champagne",
  lifestyle: "neutral",
};

const emptySubscribe = () => () => {};

export default function HabitsPage() {
  const { user, loading: authLoading } = useAuthUser();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const todayIso = isClient ? getTodayIsoDate() : "";

  const [habits, setHabits] = useState<HabitRow[]>([]);
  const [logs, setLogs] = useState<HabitLogRow[]>([]);
  const [selectedDateOverride, setSelectedDateOverride] = useState<string | null>(null);
  const selectedDate = selectedDateOverride ?? todayIso;
  const [showArchived, setShowArchived] = useState(false);

  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitRow | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const recent7Days = useMemo(
    () => (todayIso ? getRecentIsoDates(7, todayIso) : []),
    [todayIso]
  );

  const fetchAll = useCallback(async () => {
    try {
      const supabase = createClient();
      const [habitsRes, logsRes] = await Promise.all([
        listHabits(supabase, { includeArchived: true }),
        listHabitLogs(supabase),
      ]);
      const error = habitsRes.error || logsRes.error;
      if (error) {
        return { habits: [], logs: [], error };
      }
      return {
        habits: habitsRes.data ?? [],
        logs: logsRes.data ?? [],
        error: null,
      };
    } catch (err) {
      return {
        habits: [],
        logs: [],
        error: err instanceof Error ? err.message : "Failed to load habits.",
      };
    }
  }, []);

  const handleRetry = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    const result = await fetchAll();
    setHabits(result.habits);
    setLogs(result.logs);
    setFetchError(result.error);
    setLoading(false);
  }, [fetchAll]);

  useEffect(() => {
    let active = true;
    if (authLoading) return;

    if (!user) {
      Promise.resolve().then(() => {
        if (active) setLoading(false);
      });
      return;
    }

    fetchAll().then((result) => {
      if (!active) return;
      setHabits(result.habits);
      setLogs(result.logs);
      setFetchError(result.error);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [authLoading, user, fetchAll]);

  // Map habit_id -> list of completed_date strings
  const logsByHabit = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const log of logs) {
      const list = map.get(log.habit_id);
      if (list) {
        list.push(log.completed_date);
      } else {
        map.set(log.habit_id, [log.completed_date]);
      }
    }
    return map;
  }, [logs]);

  const activeHabits = useMemo(
    () => habits.filter((h) => !h.archived),
    [habits]
  );
  const archivedHabits = useMemo(
    () => habits.filter((h) => h.archived),
    [habits]
  );
  const displayedHabits = showArchived ? archivedHabits : activeHabits;

  // Overall real stats across active habits
  const summaryStats = useMemo(() => {
    if (activeHabits.length === 0 || !todayIso) {
      return {
        completedOnSelectedDate: 0,
        avgWeeklyRate: null as number | null,
        avgMonthlyRate: null as number | null,
        bestCurrentStreak: 0,
      };
    }

    let completedOnSelectedDate = 0;
    let weeklySum = 0;
    let monthlySum = 0;
    let bestCurrentStreak = 0;

    for (const habit of activeHabits) {
      const dates = logsByHabit.get(habit.id) ?? [];
      if (dates.includes(selectedDate)) {
        completedOnSelectedDate += 1;
      }
      const stats = computeHabitStats(dates, todayIso);
      weeklySum += stats.weeklyRate;
      monthlySum += stats.monthlyRate;
      if (stats.currentStreak > bestCurrentStreak) {
        bestCurrentStreak = stats.currentStreak;
      }
    }

    return {
      completedOnSelectedDate,
      avgWeeklyRate: Math.round(weeklySum / activeHabits.length),
      avgMonthlyRate: Math.round(monthlySum / activeHabits.length),
      bestCurrentStreak,
    };
  }, [activeHabits, logsByHabit, selectedDate, todayIso]);

  const handleCreateHabit = async (values: HabitFormValues) => {
    if (!user) return;
    setSubmitting(true);
    setActionError(null);

    try {
      const supabase = createClient();
      const result = await createHabit(supabase, {
        user_id: user.id,
        ...values,
      });

      if (result.error) {
        setActionError(result.error);
      } else if (result.data) {
        setHabits((prev) => [result.data!, ...prev]);
        setShowCreateForm(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateHabit = async (values: HabitFormValues) => {
    if (!editingHabit) return;
    setSubmitting(true);
    setActionError(null);

    try {
      const supabase = createClient();
      const result = await updateHabit(supabase, editingHabit.id, values);

      if (result.error) {
        setActionError(result.error);
      } else if (result.data) {
        setHabits((prev) =>
          prev.map((h) => (h.id === editingHabit.id ? result.data! : h))
        );
        setEditingHabit(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleArchive = async (habit: HabitRow) => {
    setBusyKey(`archive-${habit.id}`);
    setActionError(null);

    try {
      const supabase = createClient();
      const result = await updateHabit(supabase, habit.id, {
        archived: !habit.archived,
      });

      if (result.error) {
        setActionError(result.error);
      } else if (result.data) {
        setHabits((prev) =>
          prev.map((h) => (h.id === habit.id ? result.data! : h))
        );
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteHabit = async (habitId: string) => {
    setBusyKey(`delete-${habitId}`);
    setActionError(null);

    try {
      const supabase = createClient();
      const result = await deleteHabit(supabase, habitId);
      if (result.error) {
        setActionError(result.error);
      } else {
        setHabits((prev) => prev.filter((h) => h.id !== habitId));
        setLogs((prev) => prev.filter((l) => l.habit_id !== habitId));
        if (editingHabit?.id === habitId) setEditingHabit(null);
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleDateLog = async (habitId: string, dateIso: string) => {
    if (!user) return;
    const key = `${habitId}:${dateIso}`;
    setBusyKey(key);
    setActionError(null);

    const existingDates = logsByHabit.get(habitId) ?? [];
    const isLogged = existingDates.includes(dateIso);

    try {
      const supabase = createClient();
      if (isLogged) {
        const result = await removeHabitCompletion(supabase, habitId, dateIso);
        if (result.error) {
          setActionError(result.error);
        } else {
          setLogs((prev) =>
            prev.filter(
              (l) => !(l.habit_id === habitId && l.completed_date === dateIso)
            )
          );
        }
      } else {
        const result = await logHabitCompletion(
          supabase,
          user.id,
          habitId,
          dateIso
        );
        if (result.error) {
          setActionError(result.error);
        } else if (result.data) {
          setLogs((prev) => {
            const exists = prev.some(
              (l) => l.habit_id === habitId && l.completed_date === dateIso
            );
            return exists ? prev : [result.data!, ...prev];
          });
        }
      }
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Daily & Vision"
        title="Habits"
        description="Build gentle, repeatable rituals. Track daily completions, streaks, and your real weekly & monthly consistency."
        action={
          <Button
            onClick={() => {
              setEditingHabit(null);
              setActionError(null);
              setShowCreateForm((prev) => !prev);
            }}
          >
            {showCreateForm ? (
              <>
                <X className="h-4 w-4" />
                <span>Close Form</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                <span>New Habit</span>
              </>
            )}
          </Button>
        }
      />

      {actionError && !showCreateForm && !editingHabit && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-xl border border-rose/30 bg-blush/70 px-4 py-3 text-sm text-rose-deep"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs font-medium underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {showCreateForm && (
        <Card tone="champagne">
          <CardHeader>
            <CardTitle>Create a New Habit</CardTitle>
            <CardDescription>
              Saved directly to Supabase with duplicate-safe daily logs.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <HabitForm
              submitting={submitting}
              errorMessage={actionError}
              onSubmit={handleCreateHabit}
              onCancel={() => {
                setShowCreateForm(false);
                setActionError(null);
              }}
            />
          </CardContent>
        </Card>
      )}

      {authLoading || loading ? (
        <LoadingState message="Loading your habits and streaks..." />
      ) : fetchError ? (
        <ErrorState
          title="Could not load habits"
          message={fetchError}
          onRetry={handleRetry}
        />
      ) : (
        <>
          {/* 1. Real Consistency Summary */}
          <section aria-label="Habit Summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                {selectedDate === todayIso
                  ? "Completed Today"
                  : `Completed ${formatShortDate(selectedDate)}`}
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-ink">
                {activeHabits.length === 0
                  ? "—"
                  : `${summaryStats.completedOnSelectedDate}/${activeHabits.length}`}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Active daily rituals
              </p>
            </Card>

            <Card>
              <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                7-Day Consistency
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-ink">
                {summaryStats.avgWeeklyRate === null
                  ? "—"
                  : `${summaryStats.avgWeeklyRate}%`}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Rolling weekly average
              </p>
            </Card>

            <Card>
              <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                30-Day Consistency
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-ink">
                {summaryStats.avgMonthlyRate === null
                  ? "—"
                  : `${summaryStats.avgMonthlyRate}%`}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Rolling monthly average
              </p>
            </Card>

            <Card>
              <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                Best Active Streak
              </p>
              <p className="mt-2 inline-flex items-center gap-1.5 font-display text-3xl font-semibold text-ink">
                {activeHabits.length === 0 ? (
                  "—"
                ) : (
                  <>
                    <Flame className="h-5 w-5 text-rose-deep" />
                    {summaryStats.bestCurrentStreak}d
                  </>
                )}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Consecutive days logged
              </p>
            </Card>
          </section>

          {/* 2. Date Selector & Active/Archived Toggle */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-center gap-2">
              <Button
                variant={!showArchived ? "primary" : "outline"}
                size="sm"
                onClick={() => setShowArchived(false)}
              >
                Active ({activeHabits.length})
              </Button>
              <Button
                variant={showArchived ? "primary" : "outline"}
                size="sm"
                onClick={() => setShowArchived(true)}
              >
                Archived ({archivedHabits.length})
              </Button>
            </div>

            {!showArchived && (
              <div className="flex items-end gap-2">
                <Input
                  id="habit-log-date"
                  type="date"
                  label="Checklist Date"
                  max={todayIso}
                  value={selectedDate}
                  onChange={(e) => setSelectedDateOverride(e.target.value || null)}
                  className="h-9"
                />
                {selectedDate && selectedDate !== todayIso && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedDateOverride(null)}
                  >
                    Today
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* 3. Habit Checklist & 7-Day Consistency Matrix */}
          {displayedHabits.length === 0 ? (
            <EmptyState
              title={
                showArchived
                  ? "No archived habits"
                  : "Start your first ritual"
              }
              description={
                showArchived
                  ? "Habits you archive will stay safely preserved here along with their history."
                  : "Add a small, sustainable daily habit to begin building streaks and real consistency metrics."
              }
              action={
                !showArchived ? (
                  <Button size="sm" onClick={() => setShowCreateForm(true)}>
                    <Plus className="h-4 w-4" />
                    <span>Create First Habit</span>
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-4">
              {displayedHabits.map((habit) => {
                const isEditing = editingHabit?.id === habit.id;
                const dates = logsByHabit.get(habit.id) ?? [];
                const stats = todayIso
                  ? computeHabitStats(dates, todayIso)
                  : {
                      completedToday: false,
                      currentStreak: 0,
                      longestStreak: 0,
                      weeklyCompleted: 0,
                      weeklyTotal: 7,
                      weeklyRate: 0,
                      monthlyCompleted: 0,
                      monthlyTotal: 30,
                      monthlyRate: 0,
                    };
                const isSelectedDateDone = dates.includes(selectedDate);
                const toggleKey = `${habit.id}:${selectedDate}`;

                return (
                  <Card
                    key={habit.id}
                    tone={isEditing ? "champagne" : "surface"}
                    className="p-5"
                  >
                    {isEditing ? (
                      <HabitForm
                        initialHabit={habit}
                        submitting={submitting}
                        errorMessage={actionError}
                        onSubmit={handleUpdateHabit}
                        onCancel={() => {
                          setEditingHabit(null);
                          setActionError(null);
                        }}
                      />
                    ) : (
                      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                        {/* Left: Checklist toggle + title + metadata */}
                        <div className="flex min-w-0 items-start gap-3.5">
                          {!habit.archived && (
                            <button
                              type="button"
                              aria-label={
                                isSelectedDateDone
                                  ? `Unmark "${habit.title}" for ${selectedDate}`
                                  : `Mark "${habit.title}" complete for ${selectedDate}`
                              }
                              disabled={busyKey === toggleKey}
                              onClick={() =>
                                handleToggleDateLog(habit.id, selectedDate)
                              }
                              className={cn(
                                "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-all disabled:opacity-50 cursor-pointer",
                                isSelectedDateDone
                                  ? "border-sage bg-sage text-surface"
                                  : "border-border-strong bg-cream text-transparent hover:border-rose-deep"
                              )}
                            >
                              <Check className="h-4 w-4" strokeWidth={2.5} />
                            </button>
                          )}

                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-xl font-semibold text-ink">
                                {habit.title}
                              </h3>
                              <Badge tone={CATEGORY_TONE[habit.category]}>
                                {habit.category}
                              </Badge>
                              <Badge tone="neutral">{habit.frequency}</Badge>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                              <span className="inline-flex items-center gap-1 font-medium text-ink">
                                <Flame className="h-3.5 w-3.5 text-rose-deep" />
                                Current: {stats.currentStreak}d
                              </span>
                              <span>Longest: {stats.longestStreak}d</span>
                              <span>Target: {habit.target_streak}d</span>
                              <span>
                                7d: {stats.weeklyCompleted}/7 ({stats.weeklyRate}%)
                              </span>
                              <span>
                                30d: {stats.monthlyCompleted}/30 ({stats.monthlyRate}%)
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Right: 7-day interactive grid + actions */}
                        <div className="flex flex-wrap items-center justify-between gap-4 lg:justify-end">
                          <div className="flex items-center gap-1.5">
                            {recent7Days.map((dayIso) => {
                              const done = dates.includes(dayIso);
                              const cellKey = `${habit.id}:${dayIso}`;
                              return (
                                <button
                                  key={dayIso}
                                  type="button"
                                  title={`${habit.title} — ${formatShortDate(dayIso)}`}
                                  disabled={habit.archived || busyKey === cellKey}
                                  onClick={() =>
                                    handleToggleDateLog(habit.id, dayIso)
                                  }
                                  className={cn(
                                    "flex h-10 w-8 flex-col items-center justify-center rounded-lg border text-[10px] font-medium transition-colors disabled:opacity-60 cursor-pointer",
                                    done
                                      ? "border-rose/30 bg-blush text-rose-deep"
                                      : "border-border bg-cream/60 text-ink-subtle hover:border-border-strong",
                                    dayIso === selectedDate &&
                                      "ring-2 ring-rose/30"
                                  )}
                                >
                                  <span>{formatShortDayLabel(dayIso)}</span>
                                  <span
                                    className={cn(
                                      "mt-0.5 h-1.5 w-1.5 rounded-full",
                                      done ? "bg-rose-deep" : "bg-border-strong"
                                    )}
                                  />
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Edit "${habit.title}"`}
                              onClick={() => {
                                setShowCreateForm(false);
                                setActionError(null);
                                setEditingHabit(habit);
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-champagne/60 hover:text-ink cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={
                                habit.archived
                                  ? `Restore "${habit.title}"`
                                  : `Archive "${habit.title}"`
                              }
                              disabled={busyKey === `archive-${habit.id}`}
                              onClick={() => handleToggleArchive(habit)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-champagne/60 hover:text-ink disabled:opacity-50 cursor-pointer"
                            >
                              {habit.archived ? (
                                <ArchiveRestore className="h-3.5 w-3.5" />
                              ) : (
                                <Archive className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete "${habit.title}"`}
                              disabled={busyKey === `delete-${habit.id}`}
                              onClick={() => handleDeleteHabit(habit.id)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-blush/70 hover:text-rose-deep disabled:opacity-50 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
