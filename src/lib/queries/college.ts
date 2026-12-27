import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AcademicTaskRow,
  AttendanceLogRow,
  CourseRow,
  PriorityLevel,
  QueryResult,
  SemesterRow,
  TaskStatus,
  TimetableSlotRow,
} from "@/types";
import { toQueryResult } from "./base";
import { invalidateDashboardCache } from "./dashboard";

// ---------- Semesters ----------
export async function listSemesters(
  supabase: SupabaseClient
): Promise<QueryResult<SemesterRow[]>> {
  const { data, error } = await supabase
    .from("semesters")
    .select("*")
    .order("is_current", { ascending: false })
    .order("start_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .returns<SemesterRow[]>();

  return toQueryResult(data, error);
}

export async function createSemester(
  supabase: SupabaseClient,
  payload: Pick<
    SemesterRow,
    "user_id" | "name" | "start_date" | "end_date" | "target_gpa" | "attendance_target" | "is_current"
  >
): Promise<QueryResult<SemesterRow>> {
  const { data, error } = await supabase
    .from("semesters")
    .insert(payload)
    .select("*")
    .single<SemesterRow>();

  return toQueryResult(data, error);
}

export async function updateSemester(
  supabase: SupabaseClient,
  id: string,
  updates: Partial<
    Pick<
      SemesterRow,
      "name" | "start_date" | "end_date" | "target_gpa" | "actual_gpa" | "attendance_target" | "is_current"
    >
  >
): Promise<QueryResult<SemesterRow>> {
  const { data, error } = await supabase
    .from("semesters")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single<SemesterRow>();

  return toQueryResult(data, error);
}

export async function deleteSemester(
  supabase: SupabaseClient,
  id: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("semesters")
    .delete()
    .eq("id", id)
    .select("id")
    .single<{ id: string }>();

  return toQueryResult(data, error);
}

// ---------- Courses ----------
export async function listCourses(
  supabase: SupabaseClient
): Promise<QueryResult<CourseRow[]>> {
  const { data, error } = await supabase
    .from("courses")
    .select("*")
    .order("archived", { ascending: true })
    .order("code", { ascending: true })
    .returns<CourseRow[]>();

  return toQueryResult(data, error);
}

export async function createCourse(
  supabase: SupabaseClient,
  payload: Pick<
    CourseRow,
    "user_id" | "code" | "name" | "credits" | "instructor" | "target_grade" | "semester" | "semester_id"
  >
): Promise<QueryResult<CourseRow>> {
  const { data, error } = await supabase
    .from("courses")
    .insert({ ...payload, archived: false })
    .select("*")
    .single<CourseRow>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function updateCourse(
  supabase: SupabaseClient,
  id: string,
  updates: Partial<
    Pick<
      CourseRow,
      "code" | "name" | "credits" | "instructor" | "target_grade" | "semester" | "semester_id" | "archived"
    >
  >
): Promise<QueryResult<CourseRow>> {
  const { data, error } = await supabase
    .from("courses")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single<CourseRow>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function deleteCourse(
  supabase: SupabaseClient,
  id: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("courses")
    .delete()
    .eq("id", id)
    .select("id")
    .single<{ id: string }>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

// ---------- Attendance Logs ----------
export async function listAttendanceLogs(
  supabase: SupabaseClient
): Promise<QueryResult<AttendanceLogRow[]>> {
  const { data, error } = await supabase
    .from("attendance_logs")
    .select("*")
    .order("session_date", { ascending: false })
    .order("session_number", { ascending: false })
    .returns<AttendanceLogRow[]>();

  return toQueryResult(data, error);
}

export async function createAttendanceLog(
  supabase: SupabaseClient,
  payload: Pick<
    AttendanceLogRow,
    | "user_id"
    | "course_id"
    | "session_date"
    | "session_number"
    | "session_start_time"
    | "session_type"
    | "status"
    | "notes"
  >
): Promise<QueryResult<AttendanceLogRow>> {
  const { data, error } = await supabase
    .from("attendance_logs")
    .insert(payload)
    .select("*")
    .single<AttendanceLogRow>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function updateAttendanceLog(
  supabase: SupabaseClient,
  id: string,
  updates: Partial<
    Pick<
      AttendanceLogRow,
      "status" | "session_type" | "session_start_time" | "notes"
    >
  >
): Promise<QueryResult<AttendanceLogRow>> {
  const { data, error } = await supabase
    .from("attendance_logs")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single<AttendanceLogRow>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function deleteAttendanceLog(
  supabase: SupabaseClient,
  id: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("attendance_logs")
    .delete()
    .eq("id", id)
    .select("id")
    .single<{ id: string }>();

  return toQueryResult(data, error);
}

// ---------- Academic Tasks (Assignments, Exams, Projects, Labs) ----------
export async function listAcademicTasks(
  supabase: SupabaseClient
): Promise<QueryResult<AcademicTaskRow[]>> {
  const { data, error } = await supabase
    .from("academic_tasks")
    .select("*")
    .order("due_date", { ascending: true })
    .returns<AcademicTaskRow[]>();

  return toQueryResult(data, error);
}

export async function createAcademicTask(
  supabase: SupabaseClient,
  payload: {
    user_id: string;
    course_id: string;
    title: string;
    task_type: AcademicTaskRow["task_type"];
    due_date: string;
    priority: PriorityLevel;
    status: TaskStatus;
    notes: string | null;
  }
): Promise<QueryResult<AcademicTaskRow>> {
  const { data, error } = await supabase
    .from("academic_tasks")
    .insert(payload)
    .select("*")
    .single<AcademicTaskRow>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function updateAcademicTask(
  supabase: SupabaseClient,
  id: string,
  updates: Partial<
    Pick<
      AcademicTaskRow,
      "title" | "task_type" | "due_date" | "priority" | "status" | "notes"
    >
  >
): Promise<QueryResult<AcademicTaskRow>> {
  const { data, error } = await supabase
    .from("academic_tasks")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single<AcademicTaskRow>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function deleteAcademicTask(
  supabase: SupabaseClient,
  id: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("academic_tasks")
    .delete()
    .eq("id", id)
    .select("id")
    .single<{ id: string }>();

  return toQueryResult(data, error);
}

// ---------- Timetable Slots ----------
export async function listTimetableSlots(
  supabase: SupabaseClient
): Promise<QueryResult<TimetableSlotRow[]>> {
  const { data, error } = await supabase
    .from("timetable_slots")
    .select("*")
    .order("day_of_week", { ascending: true })
    .order("start_time", { ascending: true })
    .returns<TimetableSlotRow[]>();

  return toQueryResult(data, error);
}

export async function createTimetableSlot(
  supabase: SupabaseClient,
  payload: Pick<
    TimetableSlotRow,
    "user_id" | "course_id" | "day_of_week" | "start_time" | "end_time" | "session_type" | "room"
  >
): Promise<QueryResult<TimetableSlotRow>> {
  const { data, error } = await supabase
    .from("timetable_slots")
    .insert(payload)
    .select("*")
    .single<TimetableSlotRow>();

  return toQueryResult(data, error);
}

export async function deleteTimetableSlot(
  supabase: SupabaseClient,
  id: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("timetable_slots")
    .delete()
    .eq("id", id)
    .select("id")
    .single<{ id: string }>();

  return toQueryResult(data, error);
}
