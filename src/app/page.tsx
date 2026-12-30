"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Calendar,
  Check,
  Code2,
  Compass,
  Droplets,
  GraduationCap,
  Loader2,
  Sparkles,
} from "lucide-react";
import { FocusSessionCard } from "@/components/dashboard/FocusSessionCard";
import { TodayTimelineCard } from "@/components/dashboard/TodayTimelineCard";
import { FlipClock } from "@/components/ui/FlipClock";
import {
  Button,
  Card,
  CardDescription,
  CardTitle,
  ErrorState,
  Input,
  LoadingState,
  Select,
} from "@/components/ui";
import { useAuthUser } from "@/hooks/useAuthUser";
import { createAttendanceLog } from "@/lib/queries/college";
import {
  DASHBOARD_DIRTY_EVENT,
  getDashboardSnapshot,
  readDashboardCache,
  writeDashboardCache,
  type DashboardSnapshot,
} from "@/lib/queries/dashboard";
import {
  logHabitCompletion,
  removeHabitCompletion,
} from "@/lib/queries/habits";
import { upsertDailyIntention } from "@/lib/queries/intentions";
import { createTask, updateTask } from "@/lib/queries/tasks";
import { createWaterLog } from "@/lib/queries/wellness";
import { createClient } from "@/lib/supabase/client";
import { getNextSessionNumber } from "@/lib/utils/attendance";
import { isTaskCompletedForDate } from "@/lib/utils/recurrence";
import { cn } from "@/lib/utils/cn";
import {
  formatEditorialDate,
  getGreeting,
  getTodayIsoDate,
} from "@/lib/utils/date";
import { formatShortDate } from "@/lib/utils/habits";
import { BOTTLE_ML, formatBottles, mlToBottles } from "@/lib/utils/water";
import type { AttendanceLogRow, TaskRow } from "@/types";

const DEFAULT_FOCUS_WORD = "Clarity";
const DEFAULT_AFFIRMATION =
  "I move through 2027 with soft focus, quiet confidence, and ease.";

const emptySubscribe = () => () => { };

export default function DashboardPage() {
  const { user, profile, loading: authLoading } = useAuthUser();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const todayIso = isClient ? getTodayIsoDate() : "";

  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Quick attendance subject
  const [selectedCourseId, setSelectedCourseId] = useState("");

  // Quick anchor edit
  const [editingAnchor, setEditingAnchor] = useState(false);
  const [focusWordDraft, setFocusWordDraft] = useState("");
  const [savingAnchor, setSavingAnchor] = useState(false);

  // Live current time ticking every second for true 3D flip clock
  const [nowTick, setNowTick] = useState<Date | null>(null);
  useEffect(() => {
    const update = () => setNowTick(new Date());
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);

  const waterGoalMl = profile?.water_goal_ml ?? 2000;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2000);
  };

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
            : "Failed to load dashboard.",
        isEmpty: true,
      };
    }
  }, []);

  const handleRetry = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    const res = await loadSnapshot();
    setSnapshot(res.data);
    setFetchError(res.error);
    setLoading(false);
  }, [loadSnapshot]);

  useEffect(() => {
    let active = true;
    if (authLoading) return;

    if (!user) {
      Promise.resolve().then(() => {
        if (active) setLoading(false);
      });
      return;
    }

    const today = getTodayIsoDate();
    const cached = readDashboardCache(user.id, today);
    if (cached) {
      Promise.resolve().then(() => {
        if (!active) return;
        setSnapshot(cached);
        setLoading(false);
      });
      return;
    }

    loadSnapshot().then((res) => {
      if (!active) return;
      if (res.data) {
        writeDashboardCache(user.id, today, res.data);
      }
      setSnapshot(res.data);
      setFetchError(res.error);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [authLoading, user, loadSnapshot]);

  // Listen for mutations from any other page so Dashboard updates without reload
  useEffect(() => {
    const handleDirty = () => {
      if (!user) return;
      loadSnapshot().then((res) => {
        if (res.data) {
          setSnapshot(res.data);
          const today = getTodayIsoDate();
          writeDashboardCache(user.id, today, res.data);
        }
      });
    };
    window.addEventListener(DASHBOARD_DIRTY_EVENT, handleDirty);
    return () => window.removeEventListener(DASHBOARD_DIRTY_EVENT, handleDirty);
  }, [user, loadSnapshot]);

  // ---------- ONE-TAP ACTIONS ----------

  const handleToggleHabit = async (habitId: string) => {
    if (!user || !snapshot || !todayIso) return;
    setBusyKey(`habit-${habitId}`);
    const isDone = snapshot.completedHabitIdsToday.includes(habitId);

    try {
      const supabase = createClient();
      if (isDone) {
        const res = await removeHabitCompletion(supabase, habitId, todayIso);
        if (!res.error) {
          setSnapshot((prev) =>
            prev
              ? {
                ...prev,
                completedHabitIdsToday: prev.completedHabitIdsToday.filter(
                  (id) => id !== habitId
                ),
              }
              : prev
          );
        }
      } else {
        const res = await logHabitCompletion(supabase, user.id, habitId, todayIso);
        if (!res.error) {
          setSnapshot((prev) =>
            prev
              ? {
                ...prev,
                completedHabitIdsToday: [
                  ...prev.completedHabitIdsToday,
                  habitId,
                ],
              }
              : prev
          );
          showToast("Habit checked off");
        }
      }
    } finally {
      setBusyKey(null);
    }
  };

  // Quick-add timed task on Today's Timeline
  const handleQuickScheduleTask = async (title: string, dueTime: string) => {
    if (!user || !todayIso) return;
    const supabase = createClient();
    const res = await createTask(supabase, {
      user_id: user.id,
      title,
      pillar: "overview",
      priority: "medium",
      status: "pending",
      due_date: todayIso,
      due_time: dueTime,
    });
    if (res.data) {
      setSnapshot((prev) =>
        prev ? { ...prev, tasks: [res.data!, ...prev.tasks] } : prev
      );
      showToast(`Scheduled for ${dueTime}`);
    }
  };

  const handleToggleTask = async (task: TaskRow) => {
    setBusyKey(`task-${task.id}`);
    const nextStatus = isTaskCompletedForDate(task, todayIso)
      ? "pending"
      : "completed";
    try {
      const supabase = createClient();
      const res = await updateTask(supabase, task.id, { status: nextStatus });
      if (res.data) {
        setSnapshot((prev) =>
          prev
            ? {
              ...prev,
              tasks: prev.tasks.map((t) => (t.id === task.id ? res.data! : t)),
            }
            : prev
        );
        if (nextStatus === "completed") showToast("Task done");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickWater = async (amountMl: number) => {
    if (!user || !todayIso) return;
    setBusyKey(`water-${amountMl}`);
    try {
      const supabase = createClient();
      const res = await createWaterLog(supabase, {
        user_id: user.id,
        log_date: todayIso,
        amount_ml: amountMl,
      });
      if (res.data) {
        setSnapshot((prev) =>
          prev ? { ...prev, todayWaterMl: prev.todayWaterMl + amountMl } : prev
        );
        const label =
          amountMl === BOTTLE_ML
            ? "+1 bottle logged"
            : amountMl === BOTTLE_ML / 2
              ? "+½ bottle logged"
              : `+${formatBottles(amountMl)} bottles logged`;
        showToast(label);
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickAttendance = async (status: AttendanceLogRow["status"]) => {
    if (!user || !snapshot || !todayIso) return;
    const courseId =
      selectedCourseId &&
        snapshot.courses.some((c) => c.id === selectedCourseId)
        ? selectedCourseId
        : snapshot.courses[0]?.id;
    if (!courseId) return;

    setBusyKey(`att-${status}`);
    try {
      const supabase = createClient();
      const sessionNumber = getNextSessionNumber(
        snapshot.todayAttendanceLogs,
        courseId,
        todayIso
      );
      const res = await createAttendanceLog(supabase, {
        user_id: user.id,
        course_id: courseId,
        session_date: todayIso,
        session_number: sessionNumber,
        session_start_time: null,
        session_type: "lecture",
        status,
        notes: null,
      });
      if (res.data) {
        setSnapshot((prev) =>
          prev
            ? {
              ...prev,
              todayAttendanceLogs: [...prev.todayAttendanceLogs, res.data!],
            }
            : prev
        );
        showToast(`Marked ${status} (Session #${sessionNumber})`);
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveAnchor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !todayIso) return;
    setSavingAnchor(true);
    try {
      const supabase = createClient();
      const res = await upsertDailyIntention(supabase, {
        user_id: user.id,
        intention_date: todayIso,
        focus_word:
          focusWordDraft.trim() ||
          snapshot?.intention?.focus_word ||
          DEFAULT_FOCUS_WORD,
        affirmation: snapshot?.intention?.affirmation || DEFAULT_AFFIRMATION,
        top_priority: snapshot?.intention?.top_priority || "",
      });
      if (res.data) {
        setSnapshot((prev) =>
          prev ? { ...prev, intention: res.data } : prev
        );
        setEditingAnchor(false);
        setFocusWordDraft("");
        showToast("Focus word updated");
      }
    } finally {
      setSavingAnchor(false);
    }
  };

  const handleAddSessionTask = async (title: string) => {
    if (!user || !todayIso) return;
    const supabase = createClient();
    const res = await createTask(supabase, {
      user_id: user.id,
      title,
      pillar: "overview",
      priority: "high",
      status: "pending",
      due_date: todayIso,
      notes: "Focus session",
    });
    if (res.data) {
      setSnapshot((prev) =>
        prev ? { ...prev, tasks: [res.data!, ...prev.tasks] } : prev
      );
      showToast("Added to Focus Session & Tasks");
    }
  };

  const sessionTasks = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.tasks.filter(
      (t) =>
        t.notes === "Focus session" &&
        (t.due_date === todayIso || t.status !== "completed")
    );
  }, [snapshot, todayIso]);

  const waterPct = snapshot
    ? Math.min(100, Math.round((snapshot.todayWaterMl / waterGoalMl) * 100))
    : 0;

  const firstName = profile?.full_name?.trim().split(/\s+/)[0];
  const todayLabel = isClient
    ? formatEditorialDate()
    : "Personal Life OS · 2027";
  const greeting = isClient ? getGreeting() : "Welcome";
  const effectiveCourseId =
    selectedCourseId &&
      snapshot?.courses.some((c) => c.id === selectedCourseId)
      ? selectedCourseId
      : snapshot?.courses[0]?.id ?? "";

  return (
    <div className="space-y-4">
      {/* macOS Frosted Toast Feedback */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full border border-white/90 bg-white/85 px-4 py-2 text-xs font-medium text-ink shadow-[var(--shadow-elevated)] backdrop-blur-2xl">
          <Check className="h-3.5 w-3.5 text-sage" />
          <span>{toast}</span>
        </div>
      )}

      {/* Hero Glass Banner — Compact & Balanced */}
      <Card tone="blush" className="animate-fade-up relative overflow-hidden p-5 sm:px-6 sm:py-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-medium tracking-[0.22em] text-rose-deep uppercase">
              <Sparkles className="h-3 w-3" />
              {todayLabel}
            </p>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              {firstName ? `${greeting}, ${firstName}` : "Becoming Her — 2027"}
            </h1>
            <p className="max-w-lg text-xs sm:text-sm text-ink-muted">
              {snapshot?.intention?.affirmation ||
                profile?.year_theme ||
                DEFAULT_AFFIRMATION}
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 md:items-end">
            <FlipClock
              left={
                nowTick
                  ? String(((nowTick.getHours() + 11) % 12) + 1).padStart(2, "0")
                  : "--"
              }
              right={nowTick ? String(nowTick.getMinutes()).padStart(2, "0") : "--"}
              seconds={nowTick ? String(nowTick.getSeconds()).padStart(2, "0") : "--"}
              suffix={nowTick ? (nowTick.getHours() >= 12 ? "PM" : "AM") : ""}
              size="sm"
            />
            <div className="flex items-center gap-2">
              {editingAnchor ? (
                <form onSubmit={handleSaveAnchor} className="flex items-center gap-2">
                  <Input
                    id="hero-focus-word"
                    placeholder={snapshot?.intention?.focus_word || "Clarity"}
                    value={focusWordDraft}
                    onChange={(e) => setFocusWordDraft(e.target.value)}
                    className="h-9 w-36"
                  />
                  <Button type="submit" size="sm" disabled={savingAnchor}>
                    {savingAnchor ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save"}
                  </Button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingAnchor(true)}
                  className="rounded-full border border-white/85 bg-white/65 px-4 py-2 text-xs font-medium text-ink backdrop-blur-md transition-all hover:bg-white/90 cursor-pointer"
                >
                  Focus:{" "}
                  <span className="font-display text-sm italic text-rose-deep">
                    {snapshot?.intention?.focus_word || DEFAULT_FOCUS_WORD}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </Card>

      {authLoading || loading ? (
        <LoadingState message="Preparing your Pink Glass desk..." />
      ) : fetchError ? (
        <ErrorState
          title="Could not load dashboard"
          message={fetchError}
          onRetry={handleRetry}
        />
      ) : (
        <>
          {/* Row 0: Focus Timer + Session Mini To-Do (Synced to Tasks!) */}
          <section aria-label="Focus Session" className="animate-fade-up" style={{ animationDelay: "60ms" }}>
            <FocusSessionCard
              todayIso={todayIso}
              sessionTasks={sessionTasks}
              busyKey={busyKey}
              onAddSessionTask={handleAddSessionTask}
              onToggleTask={handleToggleTask}
            />
          </section>

          {/* Row 1: Google Calendar-Style Day Timeline + Water + Quick Attendance */}
          <section className="animate-fade-up grid gap-4 lg:grid-cols-12" style={{ animationDelay: "120ms" }}>
            <div className="lg:col-span-7">
              <TodayTimelineCard
                todayIso={todayIso}
                tasks={snapshot?.tasks ?? []}
                events={snapshot?.todayEvents ?? []}
                timetable={snapshot?.todayTimetable ?? []}
                courses={snapshot?.courses ?? []}
                busyKey={busyKey}
                onQuickScheduleTask={handleQuickScheduleTask}
                onToggleTask={handleToggleTask}
              />
            </div>

            {/* Right Column: One-Tap Water + One-Tap Attendance */}
            <div className="flex flex-col gap-4 lg:col-span-5">
              {/* One-Tap Bottle Water Intake */}
              <Card tone="lavender" className="space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Droplets className="h-4 w-4 text-rose-deep" />
                    <CardTitle className="text-lg">Water Bottles</CardTitle>
                  </div>
                  <Link
                    href="/wellness"
                    className="text-xs font-medium text-rose-deep hover:underline underline-offset-4"
                  >
                    Wellness
                  </Link>
                </div>

                <div className="flex items-baseline justify-between">
                  <p className="font-display text-3xl font-semibold text-ink">
                    {formatBottles(snapshot?.todayWaterMl ?? 0)}{" "}
                    <span className="text-sm font-normal text-ink-muted">
                      / {formatBottles(waterGoalMl)} bottles
                    </span>
                  </p>
                  <span className="rounded-full border border-white/80 bg-white/60 px-2.5 py-0.5 text-xs font-medium text-rose-deep">
                    {waterPct}%
                  </span>
                </div>

                {/* Clickable Visual Water Bottles */}
                <div className="flex flex-wrap gap-2">
                  {Array.from(
                    { length: Math.min(8, Math.max(1, Math.ceil(mlToBottles(waterGoalMl)))) },
                    (_, i) => {
                      const filled = mlToBottles(snapshot?.todayWaterMl ?? 0) >= i + 1;
                      const halfFilled =
                        !filled &&
                        mlToBottles(snapshot?.todayWaterMl ?? 0) >= i + 0.5;
                      return (
                        <button
                          key={i}
                          type="button"
                          title="Tap to log +1 bottle"
                          disabled={busyKey !== null}
                          onClick={() => handleQuickWater(BOTTLE_ML)}
                          className={cn(
                            "relative flex h-12 w-8 items-end overflow-hidden rounded-xl border transition-all duration-300 hover:-translate-y-0.5 active:scale-95 cursor-pointer",
                            filled
                              ? "border-white bg-white/60 shadow-[0_6px_14px_-6px_rgba(190,90,122,0.5)]"
                              : "border-white/80 bg-white/35 hover:bg-white/60"
                          )}
                        >
                          <div
                            className={cn(
                              "w-full rounded-b-[10px] bg-gradient-to-t from-[#d97c98] via-[#e49ab5] to-[#c7a8e4] transition-all duration-500",
                              filled ? "progress-shimmer h-full" : halfFilled ? "progress-shimmer h-1/2" : "h-0"
                            )}
                          />
                        </button>
                      );
                    }
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busyKey === `water-${BOTTLE_ML / 2}`}
                    onClick={() => handleQuickWater(BOTTLE_ML / 2)}
                  >
                    + ½ Bottle
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={busyKey === `water-${BOTTLE_ML}`}
                    onClick={() => handleQuickWater(BOTTLE_ML)}
                  >
                    + 1 Bottle
                  </Button>
                </div>
              </Card>

              {/* One-Tap Class Attendance */}
              <Card tone="champagne" className="flex-1 space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-rose-deep" />
                    <CardTitle className="text-lg">Quick Attendance</CardTitle>
                  </div>
                  <Link
                    href="/college"
                    className="text-xs font-medium text-rose-deep hover:underline underline-offset-4"
                  >
                    College
                  </Link>
                </div>

                {!snapshot || snapshot.courses.length === 0 ? (
                  <p className="text-xs text-ink-muted">
                    Add your subjects in{" "}
                    <Link href="/college" className="font-medium text-rose-deep underline">
                      College
                    </Link>{" "}
                    to log classes in one tap.
                  </p>
                ) : (
                  <>
                    <Select
                      id="dash-course"
                      value={effectiveCourseId}
                      onChange={(e) => setSelectedCourseId(e.target.value)}
                    >
                      {snapshot.courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} · {c.name}
                        </option>
                      ))}
                    </Select>

                    <div className="grid grid-cols-3 gap-2">
                      <Button
                        size="sm"
                        disabled={busyKey !== null}
                        onClick={() => handleQuickAttendance("present")}
                      >
                        Present
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyKey !== null}
                        onClick={() => handleQuickAttendance("absent")}
                      >
                        Absent
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyKey !== null}
                        onClick={() => handleQuickAttendance("cancelled")}
                      >
                        Cancelled
                      </Button>
                    </div>
                  </>
                )}
              </Card>
            </div>
          </section>

          {/* Row 2: One-Tap Habits Pill Grid */}
          <section className="animate-fade-up" style={{ animationDelay: "180ms" }}>
            <Card tone="surface" className="space-y-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Today&apos;s Habits</CardTitle>
                  <CardDescription>
                    Tap any ritual to check it off instantly —{" "}
                    {snapshot?.completedHabitIdsToday.length ?? 0} of{" "}
                    {snapshot?.habits.length ?? 0} done today.
                  </CardDescription>
                </div>
                <Link
                  href="/habits"
                  className="text-xs font-medium text-rose-deep hover:underline underline-offset-4"
                >
                  Manage Habits
                </Link>
              </div>

              {!snapshot || snapshot.habits.length === 0 ? (
                <p className="text-sm text-ink-muted">
                  Create habits in{" "}
                  <Link href="/habits" className="font-medium text-rose-deep underline">
                    Habits
                  </Link>{" "}
                  to tap them off here every day.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2.5">
                  {snapshot.habits.map((habit) => {
                    const done = snapshot.completedHabitIdsToday.includes(
                      habit.id
                    );
                    return (
                      <button
                        key={habit.id}
                        type="button"
                        disabled={busyKey === `habit-${habit.id}`}
                        onClick={() => handleToggleHabit(habit.id)}
                        className={cn(
                          "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer",
                          done
                            ? "animate-pop border-white bg-gradient-to-r from-[#e286a2] to-[#be8cd8] text-white shadow-[0_8px_18px_-8px_rgba(190,90,122,0.55)]"
                            : "border-white/85 bg-white/60 text-ink hover:bg-white/90"
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-4 w-4 items-center justify-center rounded-full border",
                            done
                              ? "border-white/60 bg-white/25 text-white"
                              : "border-rose/40 text-transparent"
                          )}
                        >
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </span>
                        <span>{habit.title}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </Card>
          </section>

          {/* Row 3: Goals, DSA Snapshot & Upcoming */}
          <section className="animate-fade-up grid gap-4 lg:grid-cols-12" style={{ animationDelay: "240ms" }}>
            <Link href="/goals" className="group block lg:col-span-3">
              <Card hoverable tone="surface" className="h-full space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium tracking-wider text-ink-subtle uppercase">
                    2027 Goals
                  </span>
                  <Compass className="h-4 w-4 text-rose-deep" />
                </div>
                <p className="font-display text-3xl font-semibold text-ink">
                  {snapshot?.goals.averageProgress !== null &&
                    snapshot?.goals.averageProgress !== undefined
                    ? `${snapshot.goals.averageProgress}%`
                    : "—"}
                </p>
                <p className="text-xs text-ink-muted">
                  {snapshot?.goals.total
                    ? `${snapshot.goals.completed}/${snapshot.goals.total} achieved`
                    : "Set your 2027 goals →"}
                </p>
              </Card>
            </Link>

            <Link href="/dsa" className="group block lg:col-span-3">
              <Card hoverable tone="surface" className="h-full space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium tracking-wider text-ink-subtle uppercase">
                    DSA &amp; LeetCode
                  </span>
                  <Code2 className="h-4 w-4 text-rose-deep" />
                </div>
                <p className="font-display text-3xl font-semibold text-ink">
                  {snapshot?.dsa.solvedCount ?? 0}
                </p>
                <p className="text-xs text-ink-muted">
                  {snapshot?.dsa.totalLogged
                    ? `Solved of ${snapshot.dsa.totalLogged} logged`
                    : "Log first problem →"}
                </p>
              </Card>
            </Link>

            <Card tone="surface" className="lg:col-span-6 space-y-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Upcoming</CardTitle>
                <Link
                  href="/calendar"
                  className="text-xs font-medium text-rose-deep hover:underline underline-offset-4"
                >
                  Open Calendar
                </Link>
              </div>
              {!snapshot || snapshot.upcoming.length === 0 ? (
                <p className="text-xs text-ink-muted">
                  No upcoming exams, deadlines, or calendar events.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {snapshot.upcoming.slice(0, 4).map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-white/75 bg-white/45 px-3 py-2 text-xs transition-colors hover:bg-white/80"
                    >
                      <span className="truncate font-medium text-ink">
                        {item.title}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 text-ink-subtle">
                        <Calendar className="h-3 w-3" />
                        {formatShortDate(item.dateLabel)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          </section>
        </>
      )}
    </div>
  );
}
