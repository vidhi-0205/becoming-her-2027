import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AcademicTaskRow,
  CalendarEventRow,
  CourseRow,
  Goal2027Row,
  InterviewRoundRow,
  JournalEntryRow,
  QueryResult,
  TaskRow,
  TimetableSlotRow,
} from "@/types";
import { parseIsoDate } from "@/lib/utils/habits";
import {
  getWeeklyEventDay,
  isDailyTask,
  isTaskCompletedForDate,
  WEEKDAY_NAMES,
} from "@/lib/utils/recurrence";
import { toQueryResult } from "./base";
import { invalidateDashboardCache } from "./dashboard";

export type CalendarSourceKind =
  | "event"
  | "task"
  | "assignment"
  | "exam"
  | "interview"
  | "goal"
  | "class";

export interface UnifiedCalendarItem {
  id: string;
  rawId: string;
  source: CalendarSourceKind;
  title: string;
  dateIso: string; // YYYY-MM-DD (local-safe)
  timeLabel: string | null; // HH:mm
  endTimeLabel?: string | null; // HH:mm
  badgeLabel: string;
  href: string;
  completed?: boolean;
  editableEvent?: CalendarEventRow;
}

export async function listUnifiedCalendarData(supabase: SupabaseClient): Promise<
  QueryResult<{
    events: CalendarEventRow[];
    tasks: TaskRow[];
    academicTasks: AcademicTaskRow[];
    interviews: InterviewRoundRow[];
    goals: Goal2027Row[];
    courses: CourseRow[];
    timetable: TimetableSlotRow[];
    resets: JournalEntryRow[];
  }>
> {
  const [
    eventsRes,
    tasksRes,
    acadRes,
    intRes,
    goalsRes,
    coursesRes,
    timetableRes,
    resetsRes,
  ] = await Promise.all([
    supabase
      .from("calendar_events")
      .select("*")
      .order("start_at", { ascending: true })
      .returns<CalendarEventRow[]>(),
    supabase
      .from("tasks")
      .select("*")
      .neq("status", "archived")
      .returns<TaskRow[]>(),
    supabase
      .from("academic_tasks")
      .select("*")
      .returns<AcademicTaskRow[]>(),
    supabase
      .from("interview_rounds")
      .select("*")
      .returns<InterviewRoundRow[]>(),
    supabase
      .from("goals_2027")
      .select("*")
      .returns<Goal2027Row[]>(),
    supabase
      .from("courses")
      .select("id, code, name, archived")
      .eq("archived", false)
      .returns<CourseRow[]>(),
    supabase
      .from("timetable_slots")
      .select("*")
      .order("start_time", { ascending: true })
      .returns<TimetableSlotRow[]>(),
    supabase
      .from("journal_entries")
      .select("*")
      .eq("entry_type", "scripting")
      .ilike("prompt", "Sunday Reset%")
      .order("entry_date", { ascending: false })
      .returns<JournalEntryRow[]>(),
  ]);

  const error =
    eventsRes.error?.message ||
    tasksRes.error?.message ||
    acadRes.error?.message ||
    intRes.error?.message ||
    goalsRes.error?.message ||
    coursesRes.error?.message ||
    timetableRes.error?.message ||
    resetsRes.error?.message;

  if (error) {
    return { data: null, error, isEmpty: true };
  }

  return {
    data: {
      events: eventsRes.data ?? [],
      tasks: tasksRes.data ?? [],
      academicTasks: acadRes.data ?? [],
      interviews: intRes.data ?? [],
      goals: goalsRes.data ?? [],
      courses: coursesRes.data ?? [],
      timetable: timetableRes.data ?? [],
      resets: resetsRes.data ?? [],
    },
    error: null,
    isEmpty: false,
  };
}

export async function createCalendarEvent(
  supabase: SupabaseClient,
  payload: Pick<
    CalendarEventRow,
    "user_id" | "title" | "pillar" | "event_type" | "start_at" | "end_at" | "all_day" | "location" | "notes"
  >
): Promise<QueryResult<CalendarEventRow>> {
  const { data, error } = await supabase
    .from("calendar_events")
    .insert(payload)
    .select("*")
    .single<CalendarEventRow>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function updateCalendarEvent(
  supabase: SupabaseClient,
  id: string,
  updates: Partial<
    Pick<
      CalendarEventRow,
      "title" | "pillar" | "event_type" | "start_at" | "end_at" | "all_day" | "location" | "notes"
    >
  >
): Promise<QueryResult<CalendarEventRow>> {
  const { data, error } = await supabase
    .from("calendar_events")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single<CalendarEventRow>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function deleteCalendarEvent(
  supabase: SupabaseClient,
  id: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("calendar_events")
    .delete()
    .eq("id", id)
    .select("id")
    .single<{ id: string }>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export function buildUnifiedItems(
  data: {
    events: CalendarEventRow[];
    tasks: TaskRow[];
    academicTasks: AcademicTaskRow[];
    interviews: InterviewRoundRow[];
    goals: Goal2027Row[];
    courses?: CourseRow[];
    timetable?: TimetableSlotRow[];
  },
  expandDates?: string[]
): UnifiedCalendarItem[] {
  const items: UnifiedCalendarItem[] = [];

  for (const ev of data.events) {
    const d = new Date(ev.start_at);
    const baseDateIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(d.getDate()).padStart(2, "0")}`;
    const timeLabel = ev.all_day
      ? null
      : `${String(d.getHours()).padStart(2, "0")}:${String(
          d.getMinutes()
        ).padStart(2, "0")}`;
    let endTimeLabel: string | null = null;
    if (!ev.all_day && ev.end_at) {
      const end = new Date(ev.end_at);
      endTimeLabel = `${String(end.getHours()).padStart(2, "0")}:${String(
        end.getMinutes()
      ).padStart(2, "0")}`;
    }

    const weeklyDay = getWeeklyEventDay(ev.notes);
    const source: CalendarSourceKind =
      ev.event_type === "interview"
        ? "interview"
        : ev.event_type === "exam"
        ? "exam"
        : ev.event_type === "class"
        ? "class"
        : "event";

    if (weeklyDay !== null && expandDates && expandDates.length > 0) {
      const badgeLabel = `weekly · ${WEEKDAY_NAMES[weeklyDay].slice(0, 3)}`;
      for (const dateIso of expandDates) {
        if (parseIsoDate(dateIso).getDay() !== weeklyDay) continue;
        items.push({
          id: `event-${ev.id}-${dateIso}`,
          rawId: ev.id,
          source,
          title: ev.title,
          dateIso,
          timeLabel,
          endTimeLabel,
          badgeLabel,
          href: "/calendar",
          editableEvent: ev,
        });
      }
      continue;
    }

    items.push({
      id: `event-${ev.id}`,
      rawId: ev.id,
      source,
      title: ev.title,
      dateIso: baseDateIso,
      timeLabel,
      endTimeLabel,
      badgeLabel:
        weeklyDay !== null
          ? `weekly · ${WEEKDAY_NAMES[weeklyDay].slice(0, 3)}`
          : ev.event_type.replace("_", " "),
      href: "/calendar",
      editableEvent: ev,
    });
  }

  for (const t of data.tasks) {
    const isDaily = isDailyTask(t.notes);
    if (isDaily && expandDates && expandDates.length > 0) {
      for (const dateIso of expandDates) {
        items.push({
          id: `task-${t.id}-${dateIso}`,
          rawId: t.id,
          source: "task",
          title: t.title,
          dateIso,
          timeLabel: t.due_time ? t.due_time.slice(0, 5) : null,
          badgeLabel: "daily",
          href: "/planner",
          completed: isTaskCompletedForDate(t, dateIso),
        });
      }
      continue;
    }

    if (!t.due_date) continue;
    items.push({
      id: `task-${t.id}`,
      rawId: t.id,
      source: "task",
      title: t.title,
      dateIso: t.due_date,
      timeLabel: t.due_time ? t.due_time.slice(0, 5) : null,
      badgeLabel: isDaily ? "daily" : "task",
      href: "/planner",
      completed: isTaskCompletedForDate(t, t.due_date),
    });
  }

  for (const a of data.academicTasks) {
    const isExam = a.task_type === "exam";
    items.push({
      id: `acad-${a.id}`,
      rawId: a.id,
      source: isExam ? "exam" : "assignment",
      title: a.title,
      dateIso: a.due_date,
      timeLabel: null,
      badgeLabel: a.task_type,
      href: "/college",
      completed: a.status === "completed",
    });
  }

  for (const r of data.interviews) {
    if (!r.scheduled_at) continue;
    const d = new Date(r.scheduled_at);
    const dateIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(d.getDate()).padStart(2, "0")}`;
    const timeLabel = `${String(d.getHours()).padStart(2, "0")}:${String(
      d.getMinutes()
    ).padStart(2, "0")}`;
    items.push({
      id: `int-${r.id}`,
      rawId: r.id,
      source: "interview",
      title: r.round_name,
      dateIso,
      timeLabel,
      badgeLabel: "interview",
      href: "/career",
      completed: r.status === "completed" || r.status === "passed",
    });
  }

  for (const g of data.goals) {
    if (!g.target_date) continue;
    items.push({
      id: `goal-${g.id}`,
      rawId: g.id,
      source: "goal",
      title: g.title,
      dateIso: g.target_date,
      timeLabel: null,
      badgeLabel: "goal",
      href: "/goals",
      completed: g.completed,
    });
  }

  // Project weekly college timetable classes onto every matching day in view
  if (expandDates && data.timetable && data.timetable.length > 0) {
    const courseMap = new Map((data.courses ?? []).map((c) => [c.id, c]));
    for (const dateIso of expandDates) {
      const dow = parseIsoDate(dateIso).getDay();
      for (const slot of data.timetable) {
        if (slot.day_of_week !== dow) continue;
        const course = courseMap.get(slot.course_id);
        items.push({
          id: `class-${slot.id}-${dateIso}`,
          rawId: slot.id,
          source: "class",
          title: course ? `${course.code} · ${course.name}` : "Class",
          dateIso,
          timeLabel: slot.start_time.slice(0, 5),
          endTimeLabel: slot.end_time.slice(0, 5),
          badgeLabel: slot.room ? `${slot.session_type} · ${slot.room}` : slot.session_type,
          href: "/college",
        });
      }
    }
  }

  return items.sort((a, b) => {
    const dateCmp = a.dateIso.localeCompare(b.dateIso);
    if (dateCmp !== 0) return dateCmp;
    return (a.timeLabel ?? "23:59").localeCompare(b.timeLabel ?? "23:59");
  });
}
