import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AcademicTaskRow,
  AttendanceLogRow,
  CalendarEventRow,
  CourseRow,
  DailyIntentionRow,
  Goal2027Row,
  HabitLogRow,
  HabitRow,
  QueryResult,
  TaskRow,
  TimetableSlotRow,
  WaterLogRow,
} from "@/types";
import { getWeeklyEventDay } from "@/lib/utils/recurrence";
import { getIntentionByDate } from "./intentions";

const DASHBOARD_CACHE_KEY = "becoming-her-2027:dashboard-cache";
const DASHBOARD_TTL_MS = 2 * 60 * 1000; // 2 minutes
let isDashboardDirty = false;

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
  tasks: TaskRow[];
  habits: HabitRow[];
  completedHabitIdsToday: string[];
  todayWaterMl: number;
  courses: CourseRow[];
  todayAttendanceLogs: AttendanceLogRow[];
  todayEvents: Array<Pick<CalendarEventRow, "id" | "title" | "event_type" | "start_at" | "end_at" | "all_day" | "notes">>;
  todayTimetable: Array<Pick<TimetableSlotRow, "id" | "course_id" | "day_of_week" | "start_time" | "end_time" | "session_type" | "room">>;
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

interface CachedDashboard {
  userId: string;
  todayIso: string;
  snapshot: DashboardSnapshot;
  cachedAt: number;
}

export function readDashboardCache(
  userId: string,
  todayIso: string
): DashboardSnapshot | null {
  if (typeof window === "undefined" || isDashboardDirty) return null;
  try {
    const raw = window.localStorage.getItem(DASHBOARD_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedDashboard;
    if (
      parsed.userId !== userId ||
      parsed.todayIso !== todayIso ||
      Date.now() - parsed.cachedAt > DASHBOARD_TTL_MS
    ) {
      return null;
    }
    return parsed.snapshot;
  } catch {
    return null;
  }
}

export const DASHBOARD_DIRTY_EVENT = "becoming-her-dashboard-dirty";

/**
 * Clears the short-lived dashboard cache and notifies any mounted Dashboard
 * so edits on other pages (/habits, /planner, /wellness, etc.) reflect instantly
 * without reloading — while read-only navigation stays 100% cached & fast.
 */
export function invalidateDashboardCache() {
  isDashboardDirty = true;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DASHBOARD_CACHE_KEY);
    window.dispatchEvent(new CustomEvent(DASHBOARD_DIRTY_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function writeDashboardCache(
  userId: string,
  todayIso: string,
  snapshot: DashboardSnapshot
) {
  isDashboardDirty = false;
  if (typeof window === "undefined") return;
  try {
    const payload: CachedDashboard = {
      userId,
      todayIso,
      snapshot,
      cachedAt: Date.now(),
    };
    window.localStorage.setItem(DASHBOARD_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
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
    waterRes,
    coursesRes,
    attendanceRes,
    goalsRes,
    dsaRes,
    academicRes,
    eventsRes,
    timetableRes,
  ] = await Promise.all([
    getIntentionByDate(supabase, todayIso),
    supabase
      .from("tasks")
      .select("id, user_id, title, pillar, due_date, due_time, priority, status, completed_at, notes, created_at, updated_at")
      .neq("status", "archived")
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(15)
      .returns<TaskRow[]>(),
    supabase
      .from("habits")
      .select("id, user_id, title, category, frequency, target_streak, archived, created_at, updated_at")
      .eq("archived", false)
      .order("created_at", { ascending: false })
      .limit(30)
      .returns<HabitRow[]>(),
    supabase
      .from("habit_logs")
      .select("habit_id")
      .eq("completed_date", todayIso)
      .returns<Pick<HabitLogRow, "habit_id">[]>(),
    supabase
      .from("water_logs")
      .select("amount_ml")
      .eq("log_date", todayIso)
      .returns<Pick<WaterLogRow, "amount_ml">[]>(),
    supabase
      .from("courses")
      .select("id, code, name, archived")
      .eq("archived", false)
      .order("code", { ascending: true })
      .limit(20)
      .returns<CourseRow[]>(),
    supabase
      .from("attendance_logs")
      .select("id, course_id, session_date, session_number, status")
      .eq("session_date", todayIso)
      .returns<AttendanceLogRow[]>(),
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
      .limit(4)
      .returns<
        Pick<
          AcademicTaskRow,
          "id" | "title" | "task_type" | "due_date" | "status"
        >[]
      >(),
    supabase
      .from("calendar_events")
      .select("id, title, event_type, start_at, end_at, all_day, notes")
      .order("start_at", { ascending: true })
      .limit(50)
      .returns<
        Pick<CalendarEventRow, "id" | "title" | "event_type" | "start_at" | "end_at" | "all_day" | "notes">[]
      >(),
    supabase
      .from("timetable_slots")
      .select("id, course_id, day_of_week, start_time, end_time, session_type, room")
      .eq("day_of_week", new Date(`${todayIso}T12:00:00`).getDay())
      .order("start_time", { ascending: true })
      .returns<
        Pick<TimetableSlotRow, "id" | "course_id" | "day_of_week" | "start_time" | "end_time" | "session_type" | "room">[]
      >(),
  ]);

  const firstError =
    intentionRes.error ||
    tasksRes.error?.message ||
    habitsRes.error?.message ||
    habitLogsRes.error?.message ||
    waterRes.error?.message ||
    coursesRes.error?.message ||
    attendanceRes.error?.message ||
    goalsRes.error?.message ||
    dsaRes.error?.message ||
    academicRes.error?.message ||
    eventsRes.error?.message ||
    timetableRes.error?.message;

  if (firstError) {
    return { data: null, error: firstError, isEmpty: true };
  }

  const todayWaterMl = (waterRes.data ?? []).reduce(
    (sum, row) => sum + (row.amount_ml || 0),
    0
  );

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

  const todayDow = new Date(`${todayIso}T12:00:00`).getDay();
  const futureSingleEvents = (eventsRes.data ?? []).filter(
    (ev) => ev.start_at >= startOfTodayUtc && getWeeklyEventDay(ev.notes) === null
  );

  const upcomingEvents: UpcomingItem[] = futureSingleEvents.slice(0, 6).map((ev) => ({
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
    .slice(0, 4);

  return {
    data: {
      intention: intentionRes.data,
      tasks: tasksRes.data ?? [],
      habits: habitsRes.data ?? [],
      completedHabitIdsToday: (habitLogsRes.data ?? []).map((l) => l.habit_id),
      todayWaterMl,
      courses: coursesRes.data ?? [],
      todayAttendanceLogs: attendanceRes.data ?? [],
      todayEvents: (eventsRes.data ?? []).filter((ev) => {
        const weeklyDay = getWeeklyEventDay(ev.notes);
        if (weeklyDay !== null) return weeklyDay === todayDow;
        const d = new Date(ev.start_at);
        const evIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        return evIso === todayIso;
      }),
      todayTimetable: timetableRes.data ?? [],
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
