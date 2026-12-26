"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { TaskForm, type TaskFormValues } from "@/components/planner/TaskForm";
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
  LoadingState,
  PageHeader,
  Select,
} from "@/components/ui";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { useAuthUser } from "@/hooks/useAuthUser";
import {
  createTask,
  deleteTask,
  listTasks,
  updateTask,
} from "@/lib/queries/tasks";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { getTodayIsoDate } from "@/lib/utils/date";
import { formatShortDate } from "@/lib/utils/habits";
import type {
  CalendarEventRow,
  CourseRow,
  LifePillarId,
  PriorityLevel,
  TaskRow,
  TaskStatus,
  TimetableSlotRow,
} from "@/types";

const PRIORITY_RANK: Record<PriorityLevel, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const STATUS_BADGE_TONE: Record<
  TaskStatus,
  "neutral" | "lavender" | "sage" | "champagne"
> = {
  pending: "neutral",
  in_progress: "lavender",
  completed: "sage",
  archived: "champagne",
};

const STATUS_LABEL: Record<TaskStatus, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  completed: "Completed",
  archived: "Archived",
};

const emptySubscribe = () => () => {};

export default function PlannerPage() {
  const { user, loading: authLoading } = useAuthUser();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const todayIso = isClient ? getTodayIsoDate() : "";

  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [todayEvents, setTodayEvents] = useState<
    Array<Pick<CalendarEventRow, "id" | "title" | "event_type" | "start_at" | "all_day">>
  >([]);
  const [todayClasses, setTodayClasses] = useState<
    Array<{ id: string; label: string; time: string; meta: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskRow | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  // Filters & sorting
  const [statusFilter, setStatusFilter] = useState<string>("active");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [pillarFilter, setPillarFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"due_date" | "priority" | "newest">(
    "due_date"
  );

  const fetchTasks = useCallback(async () => {
    try {
      const supabase = createClient();
      const today = getTodayIsoDate();
      const dow = new Date(`${today}T12:00:00`).getDay();
      const [tasksRes, eventsRes, coursesRes, slotsRes] = await Promise.all([
        listTasks(supabase),
        supabase
          .from("calendar_events")
          .select("id, title, event_type, start_at, all_day")
          .order("start_at", { ascending: true })
          .returns<Array<Pick<CalendarEventRow, "id" | "title" | "event_type" | "start_at" | "all_day">>>(),
        supabase
          .from("courses")
          .select("id, code, name")
          .eq("archived", false)
          .returns<Array<Pick<CourseRow, "id" | "code" | "name">>>(),
        supabase
          .from("timetable_slots")
          .select("id, course_id, start_time, session_type, room")
          .eq("day_of_week", dow)
          .order("start_time", { ascending: true })
          .returns<Array<Pick<TimetableSlotRow, "id" | "course_id" | "start_time" | "session_type" | "room">>>(),
      ]);

      const courseMap = new Map((coursesRes.data ?? []).map((c) => [c.id, c]));
      const filteredEvents = (eventsRes.data ?? []).filter((ev) => {
        const d = new Date(ev.start_at);
        const evIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        return evIso === today;
      });
      const classRows = (slotsRes.data ?? []).map((slot) => {
        const c = courseMap.get(slot.course_id);
        return {
          id: slot.id,
          label: c ? `${c.code} · ${c.name}` : "Class",
          time: slot.start_time.slice(0, 5),
          meta: [slot.session_type, slot.room].filter(Boolean).join(" · "),
        };
      });

      return {
        data: tasksRes.data,
        error: tasksRes.error,
        events: filteredEvents,
        classes: classRows,
      };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err.message : "Failed to load tasks.",
        events: [],
        classes: [],
      };
    }
  }, []);

  const handleRetry = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    const result = await fetchTasks();
    setTasks(result.data ?? []);
    setTodayEvents(result.events);
    setTodayClasses(result.classes);
    setFetchError(result.error);
    setLoading(false);
  }, [fetchTasks]);

  useEffect(() => {
    let active = true;
    if (authLoading) return;

    if (!user) {
      Promise.resolve().then(() => {
        if (active) setLoading(false);
      });
      return;
    }

    fetchTasks().then((result) => {
      if (!active) return;
      setTasks(result.data ?? []);
      setTodayEvents(result.events);
      setTodayClasses(result.classes);
      setFetchError(result.error);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [authLoading, user, fetchTasks]);

  const handleCreateTask = async (values: TaskFormValues) => {
    if (!user) return;
    setSubmitting(true);
    setActionError(null);

    try {
      const supabase = createClient();
      const result = await createTask(supabase, {
        user_id: user.id,
        title: values.title,
        notes: values.notes || null,
        due_date: values.due_date || null,
        due_time: values.due_time || null,
        pillar: values.pillar,
        priority: values.priority,
        status: values.status,
      });

      if (result.error) {
        setActionError(result.error);
      } else if (result.data) {
        setTasks((prev) => [result.data!, ...prev]);
        setShowCreateForm(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateTask = async (values: TaskFormValues) => {
    if (!editingTask) return;
    setSubmitting(true);
    setActionError(null);

    try {
      const supabase = createClient();
      const result = await updateTask(supabase, editingTask.id, {
        title: values.title,
        notes: values.notes || null,
        due_date: values.due_date || null,
        due_time: values.due_time || null,
        pillar: values.pillar,
        priority: values.priority,
        status: values.status,
      });

      if (result.error) {
        setActionError(result.error);
      } else if (result.data) {
        setTasks((prev) =>
          prev.map((t) => (t.id === editingTask.id ? result.data! : t))
        );
        setEditingTask(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleComplete = async (task: TaskRow) => {
    setBusyTaskId(task.id);
    setActionError(null);
    const nextStatus: TaskStatus =
      task.status === "completed" ? "pending" : "completed";

    try {
      const supabase = createClient();
      const result = await updateTask(supabase, task.id, {
        status: nextStatus,
      });
      if (result.error) {
        setActionError(result.error);
      } else if (result.data) {
        setTasks((prev) =>
          prev.map((t) => (t.id === task.id ? result.data! : t))
        );
      }
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    setBusyTaskId(taskId);
    setActionError(null);

    try {
      const supabase = createClient();
      const result = await deleteTask(supabase, taskId);
      if (result.error) {
        setActionError(result.error);
      } else {
        setTasks((prev) => prev.filter((t) => t.id !== taskId));
        if (editingTask?.id === taskId) {
          setEditingTask(null);
        }
      }
    } finally {
      setBusyTaskId(null);
    }
  };

  // Summary metrics derived strictly from persisted tasks
  const dueTodayTasks = useMemo(
    () => tasks.filter((t) => t.due_date === todayIso),
    [tasks, todayIso]
  );
  const completedTodayCount = useMemo(
    () => dueTodayTasks.filter((t) => t.status === "completed").length,
    [dueTodayTasks]
  );
  const activeCount = useMemo(
    () => tasks.filter((t) => t.status !== "completed").length,
    [tasks]
  );
  const totalCompletedCount = useMemo(
    () => tasks.filter((t) => t.status === "completed").length,
    [tasks]
  );
  const todayRate =
    dueTodayTasks.length > 0
      ? Math.round((completedTodayCount / dueTodayTasks.length) * 100)
      : null;

  // Today's Top 3 Priorities
  const topPriorities = useMemo(() => {
    return tasks
      .filter((t) => t.status !== "completed")
      .sort((a, b) => {
        const aDueToday = a.due_date === todayIso ? 0 : 1;
        const bDueToday = b.due_date === todayIso ? 0 : 1;
        if (aDueToday !== bDueToday) return aDueToday - bDueToday;
        const prDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        if (prDiff !== 0) return prDiff;
        if (a.due_date && b.due_date) {
          return a.due_date.localeCompare(b.due_date);
        }
        return a.due_date ? -1 : b.due_date ? 1 : 0;
      })
      .slice(0, 3);
  }, [tasks, todayIso]);

  // Upcoming Deadlines (strictly future due dates)
  const upcomingDeadlines = useMemo(() => {
    return tasks
      .filter(
        (t) =>
          t.status !== "completed" && t.due_date && t.due_date > todayIso
      )
      .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""))
      .slice(0, 5);
  }, [tasks, todayIso]);

  // Filtered & sorted list
  const visibleTasks = useMemo(() => {
    const filtered = tasks.filter((t) => {
      if (statusFilter === "active" && t.status === "completed") return false;
      if (
        statusFilter !== "all" &&
        statusFilter !== "active" &&
        t.status !== statusFilter
      ) {
        return false;
      }
      if (priorityFilter !== "all" && t.priority !== priorityFilter) {
        return false;
      }
      if (pillarFilter !== "all" && t.pillar !== (pillarFilter as LifePillarId)) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "priority") {
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      }
      if (sortBy === "newest") {
        return b.created_at.localeCompare(a.created_at);
      }
      // due_date
      if (a.due_date && b.due_date) {
        return a.due_date.localeCompare(b.due_date);
      }
      return a.due_date ? -1 : b.due_date ? 1 : 0;
    });
  }, [tasks, statusFilter, priorityFilter, pillarFilter, sortBy]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Daily & Vision"
        title="Daily Planner"
        description="Plan your day with quiet clarity. Prioritize what matters most and track your progress in real time."
        action={
          <Button
            onClick={() => {
              setEditingTask(null);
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
                <span>New Task</span>
              </>
            )}
          </Button>
        }
      />

      {actionError && !showCreateForm && !editingTask && (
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

      {/* Create Form */}
      {showCreateForm && (
        <Card tone="champagne">
          <CardHeader>
            <CardTitle>Add a New Task</CardTitle>
            <CardDescription>
              Saved directly to your private Supabase database.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TaskForm
              defaultDueDate={todayIso}
              submitting={submitting}
              errorMessage={actionError}
              onSubmit={handleCreateTask}
              onCancel={() => {
                setShowCreateForm(false);
                setActionError(null);
              }}
            />
          </CardContent>
        </Card>
      )}

      {authLoading || loading ? (
        <LoadingState message="Loading your daily planner..." />
      ) : fetchError ? (
        <ErrorState
          title="Could not load tasks"
          message={fetchError}
          onRetry={handleRetry}
        />
      ) : (
        <>
          {/* 1. Circular Daily Completion Rings */}
          <section aria-label="Daily Completion Summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card tone="blush" className="flex items-center gap-4 p-5">
              <ProgressRing
                value={todayRate ?? 0}
                size={84}
                strokeWidth={8}
                tone="rose"
                centerText={todayRate === null ? "—" : `${todayRate}%`}
                subText="Today"
              />
              <div>
                <p className="text-[11px] font-medium tracking-wider text-rose-deep uppercase">
                  Completion
                </p>
                <p className="mt-0.5 font-display text-lg font-semibold text-ink">
                  {completedTodayCount}/{dueTodayTasks.length} Tasks
                </p>
                <p className="text-xs text-ink-muted">
                  Due today finished
                </p>
              </div>
            </Card>

            <Card tone="lavender" className="flex items-center gap-4 p-5">
              <ProgressRing
                value={
                  tasks.length > 0
                    ? Math.round((totalCompletedCount / tasks.length) * 100)
                    : 0
                }
                size={84}
                strokeWidth={8}
                tone="lavender"
                centerText={String(totalCompletedCount)}
                subText="Done"
              />
              <div>
                <p className="text-[11px] font-medium tracking-wider text-ink-subtle uppercase">
                  All-Time
                </p>
                <p className="mt-0.5 font-display text-lg font-semibold text-ink">
                  Completed
                </p>
                <p className="text-xs text-ink-muted">
                  Of {tasks.length} tracked
                </p>
              </div>
            </Card>

            <Card tone="champagne" className="flex items-center gap-4 p-5">
              <ProgressRing
                value={
                  tasks.length > 0
                    ? Math.round((activeCount / tasks.length) * 100)
                    : 0
                }
                size={84}
                strokeWidth={8}
                tone="sage"
                centerText={String(activeCount)}
                subText="Open"
              />
              <div>
                <p className="text-[11px] font-medium tracking-wider text-ink-subtle uppercase">
                  In Focus
                </p>
                <p className="mt-0.5 font-display text-lg font-semibold text-ink">
                  Active Tasks
                </p>
                <p className="text-xs text-ink-muted">
                  Pending or in progress
                </p>
              </div>
            </Card>

            <Card tone="surface" className="flex items-center gap-4 p-5">
              <ProgressRing
                value={Math.min(100, (dueTodayTasks.length / 6) * 100)}
                size={84}
                strokeWidth={8}
                tone="rose"
                centerText={String(dueTodayTasks.length)}
                subText="Due"
              />
              <div>
                <p className="text-[11px] font-medium tracking-wider text-ink-subtle uppercase">
                  Workload
                </p>
                <p className="mt-0.5 font-display text-lg font-semibold text-ink">
                  Due Today
                </p>
                <p className="text-xs text-ink-muted">
                  {dueTodayTasks.length === 0
                    ? "Open, calm day"
                    : "Scheduled for today"}
                </p>
              </div>
            </Card>
          </section>

          {/* 2. Top 3 Priorities & Upcoming Deadlines */}
          <section className="grid gap-6 lg:grid-cols-12">
            <Card tone="champagne" className="lg:col-span-7">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-rose-deep" strokeWidth={1.75} />
                  <span className="text-[11px] font-medium tracking-[0.2em] text-rose-deep uppercase">
                    Focus Anchor
                  </span>
                </div>
                <CardTitle>Today&apos;s Top 3 Priorities</CardTitle>
                <CardDescription>
                  Automatically surfaced from your due-today and highest-priority active tasks.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {topPriorities.length === 0 ? (
                  <p className="rounded-xl border border-border bg-surface/70 px-4 py-6 text-center text-sm text-ink-muted">
                    All caught up! Add a task to set your top 3 priorities.
                  </p>
                ) : (
                  <ol className="space-y-2.5">
                    {topPriorities.map((task, index) => (
                      <li
                        key={task.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface/90 px-3.5 py-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blush/80 text-xs font-semibold text-rose-deep">
                            {index + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-ink">
                              {task.title}
                            </p>
                            <p className="text-xs text-ink-subtle capitalize">
                              {task.pillar}
                              {task.due_date
                                ? ` · ${task.due_date === todayIso ? "Today" : formatShortDate(task.due_date)}`
                                : ""}
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyTaskId === task.id}
                          onClick={() => handleToggleComplete(task)}
                        >
                          Done
                        </Button>
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>

            <Card tone="surface" className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Upcoming Deadlines</CardTitle>
                <CardDescription>
                  Active tasks with future due dates.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {upcomingDeadlines.length === 0 ? (
                  <p className="rounded-xl border border-border bg-cream/60 px-4 py-6 text-center text-sm text-ink-muted">
                    No upcoming deadlines scheduled yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-border/70">
                    {upcomingDeadlines.map((task) => (
                      <li
                        key={task.id}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink">
                            {task.title}
                          </p>
                          <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                            <Calendar className="h-3 w-3 text-ink-subtle" />
                            <span>{formatShortDate(task.due_date!)}</span>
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
                )}
              </CardContent>
            </Card>
          </section>

          {/* 2b. Today's Calendar Events & Scheduled College Classes */}
          {(todayEvents.length > 0 || todayClasses.length > 0) && (
            <Card tone="lavender" className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">
                  Today&apos;s Events &amp; College Classes
                </CardTitle>
                <Badge tone="rose">
                  {todayEvents.length + todayClasses.length} today
                </Badge>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {todayClasses.map((cls) => (
                  <div
                    key={`cls-${cls.id}`}
                    className="rounded-2xl border border-white/80 bg-white/60 px-3.5 py-2.5 text-xs"
                  >
                    <p className="font-semibold text-ink">{cls.label}</p>
                    <p className="text-ink-muted capitalize">
                      {cls.time}
                      {cls.meta ? ` · ${cls.meta}` : ""}
                    </p>
                  </div>
                ))}
                {todayEvents.map((ev) => {
                  const d = new Date(ev.start_at);
                  const tStr = ev.all_day
                    ? "All day"
                    : `${String(d.getHours()).padStart(2, "0")}:${String(
                        d.getMinutes()
                      ).padStart(2, "0")}`;
                  return (
                    <div
                      key={`ev-${ev.id}`}
                      className="rounded-2xl border border-white/80 bg-white/60 px-3.5 py-2.5 text-xs"
                    >
                      <p className="font-semibold text-ink">{ev.title}</p>
                      <p className="text-ink-muted capitalize">
                        {tStr} · {ev.event_type.replace("_", " ")}
                      </p>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* 3. Filter, Sort & Full Task List */}
          <section className="space-y-4">
            <Card tone="surface" className="p-4 sm:p-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Select
                  id="filter-status"
                  label="Status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="active">Active (Pending & In Progress)</option>
                  <option value="all">All Tasks</option>
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </Select>
                <Select
                  id="filter-priority"
                  label="Priority"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                >
                  <option value="all">All Priorities</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </Select>
                <Select
                  id="filter-pillar"
                  label="Space"
                  value={pillarFilter}
                  onChange={(e) => setPillarFilter(e.target.value)}
                >
                  <option value="all">All Spaces</option>
                  <option value="overview">General</option>
                  <option value="career">Placement HQ</option>
                  <option value="dsa">DSA & LeetCode</option>
                  <option value="college">College</option>
                  <option value="wellness">Health & Wellness</option>
                  <option value="habits">Habits</option>
                  <option value="vision">Goals & Vision</option>
                </Select>
                <Select
                  id="sort-tasks"
                  label="Sort By"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value as "due_date" | "priority" | "newest"
                    )
                  }
                >
                  <option value="due_date">Due Date</option>
                  <option value="priority">Priority</option>
                  <option value="newest">Newest Added</option>
                </Select>
              </div>
            </Card>

            {tasks.length === 0 ? (
              <EmptyState
                title="Your planner is a blank page"
                description="Create your first task to start organizing your 2027 days with calm intention."
                action={
                  <Button
                    size="sm"
                    onClick={() => setShowCreateForm(true)}
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add First Task</span>
                  </Button>
                }
              />
            ) : visibleTasks.length === 0 ? (
              <EmptyState
                title="No tasks match these filters"
                description="Try adjusting your status, priority, or space filters."
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setStatusFilter("all");
                      setPriorityFilter("all");
                      setPillarFilter("all");
                    }}
                  >
                    Reset Filters
                  </Button>
                }
              />
            ) : (
              <div className="space-y-3">
                {visibleTasks.map((task) => {
                  const isEditing = editingTask?.id === task.id;
                  const isCompleted = task.status === "completed";
                  const isOverdue =
                    !isCompleted && task.due_date && task.due_date < todayIso;

                  return (
                    <Card
                      key={task.id}
                      tone={isEditing ? "champagne" : "surface"}
                      className="p-4 sm:p-5"
                    >
                      {isEditing ? (
                        <TaskForm
                          initialTask={task}
                          submitting={submitting}
                          errorMessage={actionError}
                          onSubmit={handleUpdateTask}
                          onCancel={() => {
                            setEditingTask(null);
                            setActionError(null);
                          }}
                        />
                      ) : (
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="flex min-w-0 items-start gap-3">
                            <button
                              type="button"
                              aria-label={
                                isCompleted
                                  ? `Mark "${task.title}" incomplete`
                                  : `Mark "${task.title}" complete`
                              }
                              disabled={busyTaskId === task.id}
                              onClick={() => handleToggleComplete(task)}
                              className="mt-0.5 shrink-0 text-rose-deep transition-transform hover:scale-105 disabled:opacity-50 cursor-pointer"
                            >
                              {isCompleted ? (
                                <CheckCircle2 className="h-5 w-5 text-sage" />
                              ) : (
                                <Circle className="h-5 w-5 text-border-strong hover:text-rose-deep" />
                              )}
                            </button>

                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p
                                  className={cn(
                                    "font-medium text-ink",
                                    isCompleted && "line-through text-ink-subtle"
                                  )}
                                >
                                  {task.title}
                                </p>
                                {task.notes?.includes("[daily]") && (
                                  <Badge tone="lavender">Daily</Badge>
                                )}
                              </div>
                              {task.notes?.replace(/\[daily\]\s*/g, "").trim() && (
                                <p className="text-sm text-ink-muted">
                                  {task.notes.replace(/\[daily\]\s*/g, "").trim()}
                                </p>
                              )}
                              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-ink-subtle">
                                <span className="capitalize">{task.pillar}</span>
                                {task.due_date && (
                                  <span
                                    className={cn(
                                      "inline-flex items-center gap-1",
                                      isOverdue && "font-medium text-rose-deep"
                                    )}
                                  >
                                    <Calendar className="h-3 w-3" />
                                    {task.due_date === todayIso
                                      ? "Today"
                                      : formatShortDate(task.due_date)}
                                    {isOverdue && " · Overdue"}
                                  </span>
                                )}
                                {task.due_time && (
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    {task.due_time.slice(0, 5)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2 pl-8 sm:pl-0">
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
                            <Badge tone={STATUS_BADGE_TONE[task.status]}>
                              {STATUS_LABEL[task.status]}
                            </Badge>
                            <button
                              type="button"
                              aria-label={`Edit "${task.title}"`}
                              onClick={() => {
                                setShowCreateForm(false);
                                setActionError(null);
                                setEditingTask(task);
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-champagne/60 hover:text-ink cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete "${task.title}"`}
                              disabled={busyTaskId === task.id}
                              onClick={() => handleDeleteTask(task.id)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-blush/70 hover:text-rose-deep disabled:opacity-50 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
