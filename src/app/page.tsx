"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Code2,
  Compass,
  Droplets,
  GraduationCap,
  Loader2,
  Plus,
  Sparkles,
} from "lucide-react";
import { FocusSessionCard } from "@/components/dashboard/FocusSessionCard";
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  Input,
  LoadingState,
  Select,
} from "@/components/ui";
import { useAuthUser } from "@/hooks/useAuthUser";
import { createAttendanceLog } from "@/lib/queries/college";
import {
  getDashboardSnapshot,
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
import { cn } from "@/lib/utils/cn";
import {
  formatEditorialDate,
  getGreeting,
  getTodayIsoDate,
} from "@/lib/utils/date";
import { formatShortDate } from "@/lib/utils/habits";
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

  // Quick-add task
  const [quickTaskTitle, setQuickTaskTitle] = useState("");
  const [addingTask, setAddingTask] = useState(false);

  // Quick attendance subject
  const [selectedCourseId, setSelectedCourseId] = useState("");

  // Quick anchor edit
  const [editingAnchor, setEditingAnchor] = useState(false);
  const [focusWordDraft, setFocusWordDraft] = useState("");
  const [savingAnchor, setSavingAnchor] = useState(false);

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

    loadSnapshot().then((res) => {
      if (!active) return;
      setSnapshot(res.data);
      setFetchError(res.error);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [authLoading, user, loadSnapshot]);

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

  const handleQuickAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !quickTaskTitle.trim() || !todayIso) return;
    setAddingTask(true);
    try {
      const supabase = createClient();
      const res = await createTask(supabase, {
        user_id: user.id,
        title: quickTaskTitle.trim(),
        pillar: "overview",
        priority: "medium",
        status: "pending",
        due_date: todayIso,
      });
      if (res.data) {
        setSnapshot((prev) =>
          prev ? { ...prev, tasks: [res.data!, ...prev.tasks] } : prev
        );
        setQuickTaskTitle("");
        showToast("Task added");
      }
    } finally {
      setAddingTask(false);
    }
  };

  const handleToggleTask = async (task: TaskRow) => {
    setBusyKey(`task-${task.id}`);
    const nextStatus = task.status === "completed" ? "pending" : "completed";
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
        showToast(`+${amountMl} ml logged`);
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

  const activeTasks = useMemo(() => {
    if (!snapshot) return [];
    const open = snapshot.tasks.filter((t) => t.status !== "completed");
    const doneToday = snapshot.tasks.filter(
      (t) => t.status === "completed" && t.due_date === todayIso
    );
    return [...open.slice(0, 6), ...doneToday.slice(0, 2)];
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
    <div className="space-y-6">
      {/* macOS Frosted Toast Feedback */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full border border-white/90 bg-white/85 px-4 py-2 text-xs font-medium text-ink shadow-[var(--shadow-elevated)] backdrop-blur-2xl">
          <Check className="h-3.5 w-3.5 text-sage" />
          <span>{toast}</span>
        </div>
      )}

      {/* Hero Glass Banner */}
      <Card tone="blush" className="relative overflow-hidden p-6 sm:p-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.22em] text-rose-deep uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              {todayLabel}
            </p>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-5xl">
              {firstName ? `${greeting}, ${firstName}` : "Becoming Her — 2027"}
            </h1>
            <p className="max-w-xl text-sm text-ink-muted">
              {snapshot?.intention?.affirmation ||
                profile?.year_theme ||
                DEFAULT_AFFIRMATION}
            </p>
          </div>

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
          <section aria-label="Focus Session">
            <FocusSessionCard
              sessionTasks={sessionTasks}
              busyKey={busyKey}
              onAddSessionTask={handleAddSessionTask}
              onToggleTask={handleToggleTask}
            />
          </section>

          {/* Row 1: One-Tap Control Grid (Habits + Water + Quick Attendance) */}
          <section className="grid gap-5 lg:grid-cols-12">
            {/* One-Tap Daily Planner */}
            <Card tone="surface" className="lg:col-span-7 flex flex-col gap-4">
              <CardHeader className="mb-0">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Daily Planner</CardTitle>
                    <CardDescription>
                      Type and press Enter to add — tap any circle to finish.
                    </CardDescription>
                  </div>
                  <Link
                    href="/planner"
                    className="text-xs font-medium text-rose-deep hover:underline underline-offset-4"
                  >
                    Full Planner
                  </Link>
                </div>
              </CardHeader>

              <form onSubmit={handleQuickAddTask} className="flex gap-2">
                <div className="flex-1">
                  <Input
                    id="dash-quick-task"
                    placeholder="Add a quick task for today..."
                    value={quickTaskTitle}
                    onChange={(e) => setQuickTaskTitle(e.target.value)}
                    disabled={addingTask}
                  />
                </div>
                <Button type="submit" size="md" disabled={addingTask || !quickTaskTitle.trim()}>
                  {addingTask ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                </Button>
              </form>

              {activeTasks.length === 0 ? (
                <p className="rounded-2xl border border-white/70 bg-white/40 px-4 py-6 text-center text-sm text-ink-muted">
                  Clear slate today — add your first task above.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {activeTasks.map((task) => {
                    const done = task.status === "completed";
                    return (
                      <li
                        key={task.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-white/70 bg-white/45 px-3.5 py-2.5 transition-colors hover:bg-white/70"
                      >
                        <button
                          type="button"
                          disabled={busyKey === `task-${task.id}`}
                          onClick={() => handleToggleTask(task)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                        >
                          {done ? (
                            <CheckCircle2 className="h-5 w-5 shrink-0 text-sage" />
                          ) : (
                            <Circle className="h-5 w-5 shrink-0 text-rose/60 hover:text-rose-deep" />
                          )}
                          <span
                            className={cn(
                              "truncate text-sm font-medium text-ink",
                              done && "line-through text-ink-subtle"
                            )}
                          >
                            {task.title}
                          </span>
                        </button>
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
                    );
                  })}
                </ul>
              )}
            </Card>

            {/* Right Column: One-Tap Water + One-Tap Attendance */}
            <div className="space-y-5 lg:col-span-5">
              {/* One-Tap Water Intake */}
              <Card tone="lavender" className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Droplets className="h-4 w-4 text-rose-deep" />
                    <CardTitle className="text-lg">Hydration</CardTitle>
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
                    {snapshot?.todayWaterMl ?? 0}{" "}
                    <span className="text-sm font-normal text-ink-muted">
                      / {waterGoalMl} ml
                    </span>
                  </p>
                  <span className="text-xs font-medium text-rose-deep">
                    {waterPct}%
                  </span>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-white/65">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#e598b0] to-[#c484c8] transition-all duration-500"
                    style={{ width: `${waterPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[250, 350, 500].map((ml) => (
                    <Button
                      key={ml}
                      size="sm"
                      variant="secondary"
                      disabled={busyKey === `water-${ml}`}
                      onClick={() => handleQuickWater(ml)}
                    >
                      +{ml} ml
                    </Button>
                  ))}
                </div>
              </Card>

              {/* One-Tap Class Attendance */}
              <Card tone="champagne" className="space-y-3.5">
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
          <section>
            <Card tone="surface" className="space-y-4">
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
                          "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-all duration-200 active:scale-95 cursor-pointer",
                          done
                            ? "border-white bg-rose text-white shadow-[0_8px_18px_-8px_rgba(190,90,122,0.55)]"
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
          <section className="grid gap-5 lg:grid-cols-12">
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
