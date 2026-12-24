"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Calendar,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Code2,
  Compass,
  Loader2,
  Sparkles,
} from "lucide-react";
import { NavIcon } from "@/components/layout/NavIcon";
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
import { NAVIGATION_ITEMS } from "@/lib/constants/navigation";
import {
  getDashboardSnapshot,
  type DashboardSnapshot,
} from "@/lib/queries/dashboard";
import { upsertDailyIntention } from "@/lib/queries/intentions";
import { createClient } from "@/lib/supabase/client";
import {
  formatEditorialDate,
  getGreeting,
  getTodayIsoDate,
} from "@/lib/utils/date";
import type { NavSectionId } from "@/types";

const DEFAULT_FOCUS_WORD = "Clarity";
const DEFAULT_AFFIRMATION =
  "I move through 2027 with calm focus, grace, and self-trust.";
const DEFAULT_PRIORITY = "Set my intention for today.";

const QUICK_ACTION_IDS: NavSectionId[] = [
  "planner",
  "placements",
  "dsa",
  "habits",
  "glow-up",
  "calendar",
];

const emptySubscribe = () => () => {};

function formatShortDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return isoDate;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(year, month - 1, day));
}

export default function DashboardPage() {
  const { user, profile, loading: authLoading } = useAuthUser();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [loadingSnapshot, setLoadingSnapshot] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [editingIntention, setEditingIntention] = useState(false);
  const [focusWord, setFocusWord] = useState("");
  const [topPriority, setTopPriority] = useState("");
  const [savingIntention, setSavingIntention] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const loadSnapshot = useCallback(async () => {
    try {
      const supabase = createClient();
      return await getDashboardSnapshot(supabase, getTodayIsoDate());
    } catch (err) {
      return {
        data: null,
        error:
          err instanceof Error
            ? err.message
            : "Failed to load dashboard data.",
        isEmpty: true,
      };
    }
  }, []);

  const handleRetry = useCallback(async () => {
    setLoadingSnapshot(true);
    setFetchError(null);
    const result = await loadSnapshot();
    setSnapshot(result.data);
    setFetchError(result.error);
    setLoadingSnapshot(false);
  }, [loadSnapshot]);

  useEffect(() => {
    let active = true;
    if (authLoading) return;

    if (!user) {
      Promise.resolve().then(() => {
        if (active) setLoadingSnapshot(false);
      });
      return;
    }

    loadSnapshot().then((result) => {
      if (!active) return;
      setSnapshot(result.data);
      setFetchError(result.error);
      setLoadingSnapshot(false);
    });

    return () => {
      active = false;
    };
  }, [authLoading, user, loadSnapshot]);

  const handleSaveIntention = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setSaveError(null);
    setSavedNotice(false);
    setSavingIntention(true);

    try {
      const supabase = createClient();
      const current = snapshot?.intention;
      const result = await upsertDailyIntention(supabase, {
        user_id: user.id,
        intention_date: getTodayIsoDate(),
        focus_word: focusWord.trim() || current?.focus_word || DEFAULT_FOCUS_WORD,
        affirmation: current?.affirmation || DEFAULT_AFFIRMATION,
        top_priority:
          topPriority.trim() || current?.top_priority || DEFAULT_PRIORITY,
      });

      if (result.error) {
        setSaveError(result.error);
      } else if (result.data) {
        setSnapshot((prev) =>
          prev ? { ...prev, intention: result.data } : prev
        );
        setFocusWord("");
        setTopPriority("");
        setEditingIntention(false);
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 2500);
      }
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Could not save your intention."
      );
    } finally {
      setSavingIntention(false);
    }
  };

  const quickActions = NAVIGATION_ITEMS.filter((item) =>
    QUICK_ACTION_IDS.includes(item.id)
  );
  const firstName = profile?.full_name?.trim().split(/\s+/)[0];
  const todayLabel = isClient
    ? formatEditorialDate()
    : "Personal Life OS · 2027";
  const greeting = isClient ? getGreeting() : "Welcome";

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow={todayLabel}
        title={firstName ? `${greeting}, ${firstName}` : "Becoming Her — 2027"}
        description={
          profile?.year_theme ||
          "Your quiet, intentional workspace for career, placements, DSA, college, wellness, habits, and the woman you are becoming."
        }
        action={<Badge tone="sage">Cloud Synced</Badge>}
      />

      {authLoading || loadingSnapshot ? (
        <LoadingState message="Gathering your 2027 dashboard..." />
      ) : fetchError ? (
        <ErrorState
          title="Could not load your dashboard"
          message={fetchError}
          onRetry={handleRetry}
        />
      ) : (
        <>
          {/* 1. Summary Widgets */}
          <section aria-label="Today's Summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Link href="/planner" className="group block">
              <Card hoverable className="h-full">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                    Today&apos;s Tasks
                  </span>
                  <CalendarCheck2 className="h-4 w-4 text-rose-deep" strokeWidth={1.75} />
                </div>
                {snapshot && (snapshot.tasks.dueTodayCount > 0 || snapshot.tasks.totalActive > 0) ? (
                  <div className="mt-3 space-y-1">
                    <p className="font-display text-3xl font-semibold text-ink">
                      {snapshot.tasks.totalActive}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {snapshot.tasks.dueTodayCount > 0
                        ? `${snapshot.tasks.completedTodayCount} of ${snapshot.tasks.dueTodayCount} due today done`
                        : "Active tasks in planner"}
                    </p>
                  </div>
                ) : (
                  <div className="mt-3 space-y-1">
                    <p className="font-display text-xl font-medium text-ink-muted">
                      Clear slate
                    </p>
                    <p className="text-xs text-ink-subtle group-hover:text-rose-deep transition-colors">
                      Plan tasks in Daily Planner →
                    </p>
                  </div>
                )}
              </Card>
            </Link>

            <Link href="/habits" className="group block">
              <Card hoverable className="h-full">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                    Habits
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-rose-deep" strokeWidth={1.75} />
                </div>
                {snapshot && snapshot.habits.totalActive > 0 ? (
                  <div className="mt-3 space-y-1">
                    <p className="font-display text-3xl font-semibold text-ink">
                      {snapshot.habits.completedToday}
                      <span className="text-lg font-normal text-ink-subtle">
                        /{snapshot.habits.totalActive}
                      </span>
                    </p>
                    <p className="text-xs text-ink-muted">
                      Completed today
                    </p>
                  </div>
                ) : (
                  <div className="mt-3 space-y-1">
                    <p className="font-display text-xl font-medium text-ink-muted">
                      No habits yet
                    </p>
                    <p className="text-xs text-ink-subtle group-hover:text-rose-deep transition-colors">
                      Build daily rituals →
                    </p>
                  </div>
                )}
              </Card>
            </Link>

            <Link href="/goals" className="group block">
              <Card hoverable className="h-full">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                    2027 Goals
                  </span>
                  <Compass className="h-4 w-4 text-rose-deep" strokeWidth={1.75} />
                </div>
                {snapshot && snapshot.goals.total > 0 ? (
                  <div className="mt-3 space-y-1">
                    <p className="font-display text-3xl font-semibold text-ink">
                      {snapshot.goals.averageProgress ?? 0}%
                    </p>
                    <p className="text-xs text-ink-muted">
                      {snapshot.goals.completed} of {snapshot.goals.total} goals achieved
                    </p>
                  </div>
                ) : (
                  <div className="mt-3 space-y-1">
                    <p className="font-display text-xl font-medium text-ink-muted">
                      Uncharted
                    </p>
                    <p className="text-xs text-ink-subtle group-hover:text-rose-deep transition-colors">
                      Set 2027 goals →
                    </p>
                  </div>
                )}
              </Card>
            </Link>

            <Link href="/dsa" className="group block">
              <Card hoverable className="h-full">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                    DSA Progress
                  </span>
                  <Code2 className="h-4 w-4 text-rose-deep" strokeWidth={1.75} />
                </div>
                {snapshot && snapshot.dsa.totalLogged > 0 ? (
                  <div className="mt-3 space-y-1">
                    <p className="font-display text-3xl font-semibold text-ink">
                      {snapshot.dsa.solvedCount}
                    </p>
                    <p className="text-xs text-ink-muted">
                      Solved of {snapshot.dsa.totalLogged} logged
                    </p>
                  </div>
                ) : (
                  <div className="mt-3 space-y-1">
                    <p className="font-display text-xl font-medium text-ink-muted">
                      Ready to start
                    </p>
                    <p className="text-xs text-ink-subtle group-hover:text-rose-deep transition-colors">
                      Log first problem →
                    </p>
                  </div>
                )}
              </Card>
            </Link>
          </section>

          {/* 2. Daily Anchor & Daily Priorities */}
          <section aria-label="Daily Priorities" className="grid gap-6 lg:grid-cols-12">
            <Card tone="champagne" className="lg:col-span-6 flex flex-col justify-between">
              <CardHeader>
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-rose-deep" strokeWidth={1.75} />
                    <span className="text-[11px] font-medium tracking-[0.2em] text-rose-deep uppercase">
                      Today&apos;s Anchor
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {savedNotice && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-sage">
                        <Check className="h-3.5 w-3.5" />
                        Saved
                      </span>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingIntention((prev) => !prev)}
                    >
                      {editingIntention ? "Cancel" : "Edit"}
                    </Button>
                  </div>
                </div>
                <CardTitle className="text-2xl sm:text-3xl">
                  Word of the day:{" "}
                  <span className="italic text-rose-deep">
                    {snapshot?.intention?.focus_word || DEFAULT_FOCUS_WORD}
                  </span>
                </CardTitle>
                <CardDescription className="pt-1 text-ink/80">
                  {snapshot?.intention?.top_priority || DEFAULT_PRIORITY}
                </CardDescription>
              </CardHeader>

              <CardContent>
                {editingIntention ? (
                  <form onSubmit={handleSaveIntention} className="space-y-3 border-t border-border pt-4">
                    {saveError && (
                      <p role="alert" className="text-xs text-rose-deep">
                        {saveError}
                      </p>
                    )}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input
                        id="focus-word"
                        label="Focus Word"
                        placeholder={snapshot?.intention?.focus_word || DEFAULT_FOCUS_WORD}
                        value={focusWord}
                        onChange={(e) => setFocusWord(e.target.value)}
                        disabled={savingIntention}
                      />
                      <Input
                        id="top-priority"
                        label="Top Priority"
                        placeholder="What matters most today?"
                        value={topPriority}
                        onChange={(e) => setTopPriority(e.target.value)}
                        disabled={savingIntention}
                      />
                    </div>
                    <Button type="submit" size="sm" disabled={savingIntention}>
                      {savingIntention ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <span>Save Anchor</span>
                      )}
                    </Button>
                  </form>
                ) : (
                  <p className="border-t border-border pt-4 font-display text-base italic text-ink-muted">
                    &ldquo;{snapshot?.intention?.affirmation || DEFAULT_AFFIRMATION}&rdquo;
                  </p>
                )}
              </CardContent>
            </Card>

            <Card tone="surface" className="lg:col-span-6">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Daily Priorities</CardTitle>
                    <CardDescription>
                      Your highest-focus tasks from Daily Planner.
                    </CardDescription>
                  </div>
                  <Link
                    href="/planner"
                    className="text-xs font-medium text-rose-deep hover:underline underline-offset-4"
                  >
                    Open Planner
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                {snapshot && snapshot.tasks.priorityList.length > 0 ? (
                  <ul className="divide-y divide-border/70">
                    {snapshot.tasks.priorityList.map((task) => (
                      <li
                        key={task.id}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink">
                            {task.title}
                          </p>
                          <p className="text-xs text-ink-subtle capitalize">
                            {task.pillar}
                            {task.due_date ? ` · Due ${formatShortDate(task.due_date)}` : ""}
                          </p>
                        </div>
                        <Badge
                          tone={
                            task.priority === "high"
                              ? "rose"
                              : task.priority === "medium"
                              ? "champagne"
                              : "neutral"
                          }
                        >
                          {task.priority}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    title="No priorities scheduled yet"
                    description="Add your top priorities in Daily Planner to see them anchored here."
                    action={
                      <Link href="/planner">
                        <Button variant="outline" size="sm">
                          Go to Daily Planner
                        </Button>
                      </Link>
                    }
                  />
                )}
              </CardContent>
            </Card>
          </section>

          {/* 3. Upcoming Deadlines & Important Events */}
          <section aria-label="Upcoming Deadlines and Events">
            <Card tone="surface">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>Upcoming Deadlines &amp; Events</CardTitle>
                    <CardDescription>
                      Academic deadlines and scheduled calendar events ahead.
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-medium">
                    <Link
                      href="/college"
                      className="text-ink-muted hover:text-rose-deep transition-colors"
                    >
                      College
                    </Link>
                    <span className="text-border-strong">·</span>
                    <Link
                      href="/calendar"
                      className="text-rose-deep hover:underline underline-offset-4"
                    >
                      View Calendar
                    </Link>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {snapshot && snapshot.upcoming.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {snapshot.upcoming.map((item) => (
                      <Link
                        key={item.id}
                        href={item.href}
                        className="group flex items-start justify-between gap-3 rounded-xl border border-border bg-cream/50 p-3.5 transition-all hover:border-border-strong hover:bg-champagne/40"
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="truncate font-medium text-ink group-hover:text-rose-deep transition-colors">
                            {item.title}
                          </p>
                          <div className="flex items-center gap-2 text-xs text-ink-muted">
                            <Calendar className="h-3.5 w-3.5 text-ink-subtle" />
                            <span>{formatShortDate(item.dateLabel)}</span>
                          </div>
                        </div>
                        <Badge tone={item.kind === "deadline" ? "rose" : "lavender"}>
                          {item.badge}
                        </Badge>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="Nothing upcoming on your radar"
                    description="When you add college deadlines or calendar events, they will appear here automatically."
                    action={
                      <Link href="/calendar">
                        <Button variant="outline" size="sm">
                          Open Calendar
                        </Button>
                      </Link>
                    }
                  />
                )}
              </CardContent>
            </Card>
          </section>

          {/* 4. Quick Navigation Actions */}
          <section aria-label="Quick Actions" className="space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-2xl font-semibold text-ink">
                Quick Spaces
              </h2>
              <p className="text-xs tracking-wider text-ink-subtle uppercase">
                Jump Right In
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {quickActions.map((item) => (
                <Link key={item.id} href={item.href} className="group block">
                  <Card hoverable className="h-full">
                    <CardHeader className="mb-2">
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blush/60 text-rose-deep transition-colors group-hover:bg-blush">
                          <NavIcon id={item.id} className="h-4 w-4" />
                        </div>
                        <ArrowUpRight className="h-4 w-4 text-ink-subtle transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-rose-deep" />
                      </div>
                      <CardTitle className="text-xl">{item.label}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-ink-muted">
                        {item.description}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
