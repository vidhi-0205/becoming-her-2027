"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CalendarDays, CheckCircle2, Loader2, Plus, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Select,
} from "@/components/ui";
import { createAttendanceLog, deleteAttendanceLog } from "@/lib/queries/college";
import { createClient } from "@/lib/supabase/client";
import {
  computeAttendanceSummary,
  getNextSessionNumber,
} from "@/lib/utils/attendance";
import { cn } from "@/lib/utils/cn";
import { formatShortDate } from "@/lib/utils/habits";
import type { AttendanceLogRow, CourseRow } from "@/types";

interface AttendanceSectionProps {
  userId: string;
  courses: CourseRow[];
  logs: AttendanceLogRow[];
  targetPercentage: number;
  todayIso: string;
  onLogsChange: (logs: AttendanceLogRow[]) => void;
  onOpenCourseCalendar?: (courseId: string) => void;
}

const STATUS_BADGE: Record<
  AttendanceLogRow["status"],
  "sage" | "rose" | "neutral" | "lavender"
> = {
  present: "sage",
  absent: "rose",
  cancelled: "neutral",
  excused: "lavender",
};

export function AttendanceSection({
  userId,
  courses,
  logs,
  targetPercentage,
  todayIso,
  onLogsChange,
  onOpenCourseCalendar,
}: AttendanceSectionProps) {
  const activeCourses = useMemo(
    () => courses.filter((c) => !c.archived),
    [courses]
  );

  const [courseId, setCourseId] = useState(activeCourses[0]?.id ?? "");
  const [sessionDate, setSessionDate] = useState(todayIso);
  const [startTime, setStartTime] = useState("");
  const [sessionType, setSessionType] =
    useState<AttendanceLogRow["session_type"]>("lecture");
  const [status, setStatus] = useState<AttendanceLogRow["status"]>("present");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const effectiveCourseId =
    courseId && activeCourses.some((c) => c.id === courseId)
      ? courseId
      : activeCourses[0]?.id ?? "";

  const courseMap = useMemo(
    () => new Map(courses.map((c) => [c.id, c])),
    [courses]
  );

  const handleLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!effectiveCourseId) {
      setError("Please add and select a course first.");
      return;
    }

    const chosenDate = sessionDate || todayIso;
    const sessionNumber = getNextSessionNumber(
      logs,
      effectiveCourseId,
      chosenDate
    );

    setSubmitting(true);
    try {
      const supabase = createClient();
      const res = await createAttendanceLog(supabase, {
        user_id: userId,
        course_id: effectiveCourseId,
        session_date: chosenDate,
        session_number: sessionNumber,
        session_start_time: startTime || null,
        session_type: sessionType,
        status,
        notes: notes.trim() || null,
      });
      if (res.error || !res.data) {
        setError(res.error ?? "Could not log attendance.");
        return;
      }
      onLogsChange([res.data, ...logs]);
      setNotes("");
      setStartTime("");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      const supabase = createClient();
      const res = await deleteAttendanceLog(supabase, id);
      if (!res.error) {
        onLogsChange(logs.filter((l) => l.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  };

  if (activeCourses.length === 0) {
    return (
      <EmptyState
        title="Add a subject to track attendance"
        description="Once you add subjects in the Courses tab, you can log multiple classes per day and track warnings automatically."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Subject-wise attendance summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {activeCourses.map((course) => {
          const courseLogs = logs.filter((l) => l.course_id === course.id);
          const summary = computeAttendanceSummary(courseLogs, targetPercentage);

          return (
            <Card
              key={course.id}
              tone={summary.isBelowTarget ? "blush" : "surface"}
              hoverable={Boolean(onOpenCourseCalendar)}
              role={onOpenCourseCalendar ? "button" : undefined}
              tabIndex={onOpenCourseCalendar ? 0 : undefined}
              onClick={() => onOpenCourseCalendar?.(course.id)}
              onKeyDown={(e) => {
                if (onOpenCourseCalendar && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  onOpenCourseCalendar(course.id);
                }
              }}
              className={cn(
                "p-4 sm:p-5 space-y-3",
                onOpenCourseCalendar && "cursor-pointer"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium tracking-wider text-ink-subtle uppercase">
                    {course.code}
                  </p>
                  <h4 className="truncate font-display text-lg font-semibold text-ink">
                    {course.name}
                  </h4>
                </div>
                <span className="font-display text-2xl font-semibold text-ink shrink-0">
                  {summary.percentage === null ? "—" : `${summary.percentage}%`}
                </span>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-champagne">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-300",
                    summary.isBelowTarget ? "bg-rose-deep" : "bg-sage"
                  )}
                  style={{ width: `${summary.percentage ?? 0}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  <span>P: {summary.present}</span>
                  <span>A: {summary.absent}</span>
                  <span>C: {summary.cancelled}</span>
                  {summary.excused > 0 && <span>E: {summary.excused}</span>}
                </div>
                {onOpenCourseCalendar && (
                  <span className="inline-flex items-center gap-1 font-medium text-rose-deep">
                    <CalendarDays className="h-3.5 w-3.5" />
                    <span>Calendar</span>
                  </span>
                )}
              </div>

              {summary.totalConducted > 0 && (
                <div
                  className={cn(
                    "flex items-center gap-1.5 text-xs font-medium",
                    summary.isBelowTarget ? "text-rose-deep" : "text-sage"
                  )}
                >
                  {summary.isBelowTarget ? (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Below {targetPercentage}% · Attend next{" "}
                        {summary.classesNeededForTarget} class
                        {summary.classesNeededForTarget === 1 ? "" : "es"}
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        On track · Can miss {summary.classesCanMiss} class
                        {summary.classesCanMiss === 1 ? "" : "es"}
                      </span>
                    </>
                  )}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Log session form (supports multiple classes per day) */}
      <Card tone="champagne">
        <CardHeader>
          <CardTitle>Log Class Session</CardTitle>
          <CardDescription>
            Log the same subject multiple times on one date — each class gets an automatic session number.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLog} className="space-y-3">
            {error && (
              <p role="alert" className="text-xs text-rose-deep">
                {error}
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Select
                id="att-course"
                label="Subject"
                value={effectiveCourseId}
                onChange={(e) => setCourseId(e.target.value)}
                disabled={submitting}
              >
                {activeCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.name}
                  </option>
                ))}
              </Select>
              <Input
                id="att-date"
                type="date"
                label="Date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                disabled={submitting}
              />
              <Input
                id="att-time"
                type="time"
                label="Start Time (opt.)"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                disabled={submitting}
              />
              <Select
                id="att-type"
                label="Session Type"
                value={sessionType}
                onChange={(e) =>
                  setSessionType(
                    e.target.value as AttendanceLogRow["session_type"]
                  )
                }
                disabled={submitting}
              >
                <option value="lecture">Lecture</option>
                <option value="lab">Lab</option>
                <option value="tutorial">Tutorial</option>
                <option value="seminar">Seminar</option>
              </Select>
              <Select
                id="att-status"
                label="Status"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as AttendanceLogRow["status"])
                }
                disabled={submitting}
              >
                <option value="present">Present</option>
                <option value="absent">Absent</option>
                <option value="cancelled">Cancelled</option>
                <option value="excused">Excused</option>
              </Select>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Input
                  id="att-notes"
                  label="Notes (optional)"
                  placeholder="e.g., Extra class, proxy, lab evaluation..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={submitting}
                />
              </div>
              <Button type="submit" size="md" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    <span>Log Session</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Recent Session History */}
      {logs.length > 0 && (
        <Card tone="surface">
          <CardHeader>
            <CardTitle>Session History</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border/70">
            {logs.slice(0, 30).map((log) => {
              const course = courseMap.get(log.course_id);
              return (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-ink">
                      {course ? `${course.code} · ${course.name}` : "Course"}
                    </p>
                    <p className="text-xs text-ink-muted capitalize">
                      {formatShortDate(log.session_date)} · Session #
                      {log.session_number}
                      {log.session_start_time
                        ? ` · ${log.session_start_time.slice(0, 5)}`
                        : ""}
                      {" · "}
                      {log.session_type}
                      {log.notes ? ` · ${log.notes}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={STATUS_BADGE[log.status]} className="capitalize">
                      {log.status}
                    </Badge>
                    <button
                      type="button"
                      aria-label="Delete session log"
                      disabled={busyId === log.id}
                      onClick={() => handleDelete(log.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-blush/70 hover:text-rose-deep cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
