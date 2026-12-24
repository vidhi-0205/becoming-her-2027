import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AcademicTaskRow,
  CalendarEventRow,
  DailyIntentionRow,
  Goal2027Row,
  HabitLogRow,
  HabitRow,
  QueryResult,
  TaskRow,
} from "@/types";
import { getIntentionByDate } from "./intentions";

export interface UpcomingItem {
  id: string;
  title: string;
  dateLabel: string;
  sortKey: string;
  kind: "deadline" | "event";
  badge: string;
  href: string;
}

export interface DashboardSnapshot {
  intention: DailyIntentionRow | null;
  tasks: {
    totalActive: number;
    dueTodayCount: number;
    completedTodayCount: number;
    priorityList: TaskRow[];
  };
  habits: {
    totalActive: number;
    completedToday: number;
  };
  goals: {
    total: number;
    completed: number;
    averageProgress: number | null;
  };
  dsa: {
    totalLogged: number;
    solvedCount: number;
  };
  upcoming: UpcomingItem[];
}

export async function getDashboardSnapshot(
  supabase: SupabaseClient,
  todayIso: string
): Promise<QueryResult<DashboardSnapshot>> {
  const startOfTodayUtc = `${todayIso}T00:00:00.000Z`;

  const [
    intentionRes,
    tasksRes,
    habitsRes,
    habitLogsRes,
    goalsRes,
    dsaRes,
    academicRes,
    eventsRes,
  ] = await Promise.all([
    getIntentionByDate(supabase, todayIso),
    supabase
      .from("tasks")
      .select("*")
      .neq("status", "archived")
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .returns<TaskRow[]>(),
    supabase
      .from("habits")
      .select("id")
      .eq("archived", false)
      .returns<Pick<HabitRow, "id">[]>(),
    supabase
      .from("habit_logs")
      .select("habit_id")
      .eq("completed_date", todayIso)
      .returns<Pick<HabitLogRow, "habit_id">[]>(),
    supabase
      .from("goals_2027")
      .select("id, progress, completed")
      .returns<Pick<Goal2027Row, "id" | "progress" | "completed">[]>(),
    supabase
      .from("dsa_problems")
      .select("id, status")
      .returns<Array<{ id: string; status: string }>>(),
    supabase
      .from("academic_tasks")
      .select("id, title, task_type, due_date, status")
      .gte("due_date", todayIso)
      .in("status", ["pending", "in_progress"])
      .order("due_date", { ascending: true })
      .limit(5)
      .returns<
        Pick<
          AcademicTaskRow,
          "id" | "title" | "task_type" | "due_date" | "status"
        >[]
      >(),
    supabase
      .from("calendar_events")
      .select("id, title, event_type, start_at")
      .gte("start_at", startOfTodayUtc)
      .order("start_at", { ascending: true })
      .limit(5)
      .returns<Pick<CalendarEventRow, "id" | "title" | "event_type" | "start_at">[]>(),
  ]);

  const firstError =
    intentionRes.error ||
    tasksRes.error?.message ||
    habitsRes.error?.message ||
    habitLogsRes.error?.message ||
    goalsRes.error?.message ||
    dsaRes.error?.message ||
    academicRes.error?.message ||
    eventsRes.error?.message;

  if (firstError) {
    return {
      data: null,
      error: firstError,
      isEmpty: true,
    };
  }

  const allTasks = tasksRes.data ?? [];
  const activeTasks = allTasks.filter((t) => t.status !== "completed");
  const dueTodayTasks = allTasks.filter((t) => t.due_date === todayIso);
  const completedTodayTasks = dueTodayTasks.filter(
    (t) => t.status === "completed"
  );

  // Surface high-priority or due-today tasks first
  const priorityOrder = { high: 0, medium: 1, low: 2 };
  const priorityList = [...activeTasks]
    .sort((a, b) => {
      const aDueToday = a.due_date === todayIso ? 0 : 1;
      const bDueToday = b.due_date === todayIso ? 0 : 1;
      if (aDueToday !== bDueToday) return aDueToday - bDueToday;
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    })
    .slice(0, 4);

  const activeHabits = habitsRes.data ?? [];
  const completedHabitIds = new Set(
    (habitLogsRes.data ?? []).map((log) => log.habit_id)
  );
  const completedTodayHabits = activeHabits.filter((h) =>
    completedHabitIds.has(h.id)
  ).length;

  const allGoals = goalsRes.data ?? [];
  const completedGoals = allGoals.filter((g) => g.completed).length;
  const averageProgress =
    allGoals.length > 0
      ? Math.round(
          allGoals.reduce((sum, g) => sum + g.progress, 0) / allGoals.length
        )
      : null;

  const allDsa = dsaRes.data ?? [];
  const solvedDsa = allDsa.filter((p) => p.status === "solved").length;

  const upcomingDeadlines: UpcomingItem[] = (academicRes.data ?? []).map(
    (task) => ({
      id: `academic-${task.id}`,
      title: task.title,
      dateLabel: task.due_date,
      sortKey: `${task.due_date}T23:59:59`,
      kind: "deadline",
      badge: task.task_type,
      href: "/college",
    })
  );

  const upcomingEvents: UpcomingItem[] = (eventsRes.data ?? []).map((ev) => ({
    id: `event-${ev.id}`,
    title: ev.title,
    dateLabel: ev.start_at.slice(0, 10),
    sortKey: ev.start_at,
    kind: "event",
    badge: ev.event_type.replace("_", " "),
    href: "/calendar",
  }));

  const upcoming = [...upcomingDeadlines, ...upcomingEvents]
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .slice(0, 6);

  return {
    data: {
      intention: intentionRes.data,
      tasks: {
        totalActive: activeTasks.length,
        dueTodayCount: dueTodayTasks.length,
        completedTodayCount: completedTodayTasks.length,
        priorityList,
      },
      habits: {
        totalActive: activeHabits.length,
        completedToday: completedTodayHabits,
      },
      goals: {
        total: allGoals.length,
        completed: completedGoals,
        averageProgress,
      },
      dsa: {
        totalLogged: allDsa.length,
        solvedCount: solvedDsa,
      },
      upcoming,
    },
    error: null,
    isEmpty: false,
  };
}
