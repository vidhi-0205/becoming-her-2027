"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  CalendarDays,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { AcademicTasksSection } from "@/components/college/AcademicTasksSection";
import { AttendanceSection } from "@/components/college/AttendanceSection";
import { CourseAttendanceCalendar } from "@/components/college/CourseAttendanceCalendar";
import { TimetableSection } from "@/components/college/TimetableSection";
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
  Select,
} from "@/components/ui";
import { useAuthUser } from "@/hooks/useAuthUser";
import {
  createCourse,
  createSemester,
  deleteCourse,
  listAcademicTasks,
  listAttendanceLogs,
  listCourses,
  listSemesters,
  listTimetableSlots,
  updateCourse,
  updateSemester,
} from "@/lib/queries/college";
import { createClient } from "@/lib/supabase/client";
import { computeAttendanceSummary } from "@/lib/utils/attendance";
import { cn } from "@/lib/utils/cn";
import { getTodayIsoDate } from "@/lib/utils/date";
import type {
  AcademicTaskRow,
  AttendanceLogRow,
  CourseRow,
  SemesterRow,
  TimetableSlotRow,
} from "@/types";

type CollegeTab = "attendance" | "courses" | "timetable" | "tasks";

const emptySubscribe = () => () => {};

export default function CollegePage() {
  const { user, loading: authLoading } = useAuthUser();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const todayIso = isClient ? getTodayIsoDate() : "";

  const [activeTab, setActiveTab] = useState<CollegeTab>("attendance");
  const [semesters, setSemesters] = useState<SemesterRow[]>([]);
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [logs, setLogs] = useState<AttendanceLogRow[]>([]);
  const [tasks, setTasks] = useState<AcademicTaskRow[]>([]);
  const [slots, setSlots] = useState<TimetableSlotRow[]>([]);

  const [selectedSemesterId, setSelectedSemesterId] = useState<string>("all");
  const [showArchivedCourses, setShowArchivedCourses] = useState(false);
  const [calendarCourseId, setCalendarCourseId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Semester form
  const [showSemesterForm, setShowSemesterForm] = useState(false);
  const [semName, setSemName] = useState("");
  const [semTargetGpa, setSemTargetGpa] = useState("");
  const [semAttendanceTarget, setSemAttendanceTarget] = useState("75");
  const [semSubmitting, setSemSubmitting] = useState(false);

  // Course form
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseRow | null>(null);
  const [courseCode, setCourseCode] = useState("");
  const [courseName, setCourseName] = useState("");
  const [courseCredits, setCourseCredits] = useState("3");
  const [courseInstructor, setCourseInstructor] = useState("");
  const [courseTargetGrade, setCourseTargetGrade] = useState("");
  const [courseSubmitting, setCourseSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    try {
      const supabase = createClient();
      const [semRes, courseRes, logRes, taskRes, slotRes] = await Promise.all([
        listSemesters(supabase),
        listCourses(supabase),
        listAttendanceLogs(supabase),
        listAcademicTasks(supabase),
        listTimetableSlots(supabase),
      ]);
      const error =
        semRes.error ||
        courseRes.error ||
        logRes.error ||
        taskRes.error ||
        slotRes.error;
      if (error) return { error };
      return {
        error: null,
        semesters: semRes.data ?? [],
        courses: courseRes.data ?? [],
        logs: logRes.data ?? [],
        tasks: taskRes.data ?? [],
        slots: slotRes.data ?? [],
      };
    } catch (err) {
      return {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load College Management System.",
      };
    }
  }, []);

  const applyData = useCallback((res: Awaited<ReturnType<typeof fetchAll>>) => {
    if (res.error) {
      setFetchError(res.error);
      return;
    }
    const semList = res.semesters ?? [];
    setSemesters(semList);
    setCourses(res.courses ?? []);
    setLogs(res.logs ?? []);
    setTasks(res.tasks ?? []);
    setSlots(res.slots ?? []);
    setFetchError(null);
    if (semList.length > 0) {
      const current = semList.find((s) => s.is_current) ?? semList[0];
      setSelectedSemesterId((prev) =>
        prev === "all" || semList.some((s) => s.id === prev) ? prev : current.id
      );
    }
  }, []);

  const handleRetry = useCallback(async () => {
    setLoading(true);
    const res = await fetchAll();
    applyData(res);
    setLoading(false);
  }, [fetchAll, applyData]);

  useEffect(() => {
    let active = true;
    if (authLoading) return;

    if (!user) {
      Promise.resolve().then(() => {
        if (active) setLoading(false);
      });
      return;
    }

    fetchAll().then((res) => {
      if (!active) return;
      applyData(res);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [authLoading, user, fetchAll, applyData]);

  const activeSemester = useMemo(
    () => semesters.find((s) => s.id === selectedSemesterId) ?? null,
    [semesters, selectedSemesterId]
  );
  const attendanceTarget = activeSemester?.attendance_target ?? 75;

  const semesterCourses = useMemo(() => {
    if (selectedSemesterId === "all") return courses;
    return courses.filter((c) => c.semester_id === selectedSemesterId);
  }, [courses, selectedSemesterId]);

  const semesterCourseIds = useMemo(
    () => new Set(semesterCourses.map((c) => c.id)),
    [semesterCourses]
  );
  const semesterLogs = useMemo(
    () => logs.filter((l) => semesterCourseIds.has(l.course_id)),
    [logs, semesterCourseIds]
  );
  const semesterTasks = useMemo(
    () => tasks.filter((t) => semesterCourseIds.has(t.course_id)),
    [tasks, semesterCourseIds]
  );
  const semesterSlots = useMemo(
    () => slots.filter((s) => semesterCourseIds.has(s.course_id)),
    [slots, semesterCourseIds]
  );

  const activeCourses = semesterCourses.filter((c) => !c.archived);
  const archivedCourses = semesterCourses.filter((c) => c.archived);
  const totalCredits = activeCourses.reduce(
    (sum, c) => sum + Number(c.credits || 0),
    0
  );
  const overallAttendance = useMemo(
    () => computeAttendanceSummary(semesterLogs, attendanceTarget),
    [semesterLogs, attendanceTarget]
  );
  const pendingTasksCount = semesterTasks.filter(
    (t) => t.status !== "completed"
  ).length;
  const warningCoursesCount = activeCourses.filter((c) => {
    const cLogs = semesterLogs.filter((l) => l.course_id === c.id);
    return computeAttendanceSummary(cLogs, attendanceTarget).isBelowTarget;
  }).length;

  const handleCreateSemester = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !semName.trim()) return;
    setActionError(null);
    setSemSubmitting(true);
    try {
      const supabase = createClient();
      const targetNum = Math.min(
        100,
        Math.max(1, Number(semAttendanceTarget) || 75)
      );
      const res = await createSemester(supabase, {
        user_id: user.id,
        name: semName.trim(),
        start_date: null,
        end_date: null,
        target_gpa: semTargetGpa ? Number(semTargetGpa) : null,
        attendance_target: targetNum,
        is_current: semesters.length === 0,
      });
      if (res.error || !res.data) {
        setActionError(res.error ?? "Could not create semester.");
        return;
      }
      setSemesters((prev) => [res.data!, ...prev]);
      setSelectedSemesterId(res.data.id);
      setSemName("");
      setSemTargetGpa("");
      setShowSemesterForm(false);
    } finally {
      setSemSubmitting(false);
    }
  };

  const handleUpdateTarget = async (newTarget: number) => {
    if (!activeSemester) return;
    const clamped = Math.min(100, Math.max(1, newTarget));
    const supabase = createClient();
    const res = await updateSemester(supabase, activeSemester.id, {
      attendance_target: clamped,
    });
    if (res.data) {
      setSemesters((prev) =>
        prev.map((s) => (s.id === activeSemester.id ? res.data! : s))
      );
    }
  };

  const resetCourseForm = () => {
    setEditingCourse(null);
    setCourseCode("");
    setCourseName("");
    setCourseCredits("3");
    setCourseInstructor("");
    setCourseTargetGrade("");
    setShowCourseForm(false);
  };

  const openEditCourse = (c: CourseRow) => {
    setEditingCourse(c);
    setCourseCode(c.code);
    setCourseName(c.name);
    setCourseCredits(String(c.credits));
    setCourseInstructor(c.instructor ?? "");
    setCourseTargetGrade(c.target_grade ?? "");
    setShowCourseForm(true);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !courseCode.trim() || !courseName.trim()) return;
    setActionError(null);
    setCourseSubmitting(true);
    try {
      const supabase = createClient();
      const targetSemId =
        editingCourse?.semester_id ??
        (selectedSemesterId !== "all"
          ? selectedSemesterId
          : semesters[0]?.id ?? null);
      const targetSemName =
        semesters.find((s) => s.id === targetSemId)?.name ?? "Spring 2027";

      if (editingCourse) {
        const res = await updateCourse(supabase, editingCourse.id, {
          code: courseCode.trim().toUpperCase(),
          name: courseName.trim(),
          credits: Math.max(0.5, Number(courseCredits) || 3),
          instructor: courseInstructor.trim() || null,
          target_grade: courseTargetGrade.trim() || null,
        });
        if (res.error || !res.data) {
          setActionError(res.error ?? "Could not update course.");
          return;
        }
        setCourses((prev) =>
          prev.map((c) => (c.id === editingCourse.id ? res.data! : c))
        );
      } else {
        const res = await createCourse(supabase, {
          user_id: user.id,
          code: courseCode.trim().toUpperCase(),
          name: courseName.trim(),
          credits: Math.max(0.5, Number(courseCredits) || 3),
          instructor: courseInstructor.trim() || null,
          target_grade: courseTargetGrade.trim() || null,
          semester: targetSemName,
          semester_id: targetSemId,
        });
        if (res.error || !res.data) {
          setActionError(res.error ?? "Could not add course.");
          return;
        }
        setCourses((prev) => [...prev, res.data!]);
      }
      resetCourseForm();
    } finally {
      setCourseSubmitting(false);
    }
  };

  const handleToggleArchiveCourse = async (course: CourseRow) => {
    setBusyId(course.id);
    try {
      const supabase = createClient();
      const res = await updateCourse(supabase, course.id, {
        archived: !course.archived,
      });
      if (res.data) {
        setCourses((prev) =>
          prev.map((c) => (c.id === course.id ? res.data! : c))
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    setBusyId(courseId);
    try {
      const supabase = createClient();
      const res = await deleteCourse(supabase, courseId);
      if (!res.error) {
        setCourses((prev) => prev.filter((c) => c.id !== courseId));
        setLogs((prev) => prev.filter((l) => l.course_id !== courseId));
        setTasks((prev) => prev.filter((t) => t.course_id !== courseId));
        setSlots((prev) => prev.filter((s) => s.course_id !== courseId));
      }
    } finally {
      setBusyId(null);
    }
  };

  const displayedCourses = showArchivedCourses
    ? archivedCourses
    : activeCourses;

  const calendarCourse = useMemo(
    () => (calendarCourseId ? courses.find((c) => c.id === calendarCourseId) ?? null : null),
    [courses, calendarCourseId]
  );

  const tabs: Array<{ id: CollegeTab; label: string }> = [
    { id: "attendance", label: "Attendance" },
    { id: "courses", label: `Courses (${activeCourses.length})` },
    { id: "timetable", label: "Timetable" },
    { id: "tasks", label: `Assignments & Exams (${pendingTasksCount})` },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Career & Study"
        title="College Management"
        description="Manage multiple semesters, courses, multi-class-per-day attendance, weekly timetables, and academic deadlines."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowSemesterForm((prev) => !prev)}
            >
              <Plus className="h-4 w-4" />
              <span>Semester</span>
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setActiveTab("courses");
                setEditingCourse(null);
                setShowCourseForm((prev) => !prev);
              }}
            >
              <Plus className="h-4 w-4" />
              <span>Add Course</span>
            </Button>
          </div>
        }
      />

      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-xl border border-rose/30 bg-blush/70 px-4 py-3 text-sm text-rose-deep"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {showSemesterForm && (
        <Card tone="champagne">
          <CardHeader>
            <CardTitle>Create a New Semester</CardTitle>
            <CardDescription>
              Organize subjects, GPA targets, and attendance thresholds by semester.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleCreateSemester}
              className="grid gap-3 sm:grid-cols-4 items-end"
            >
              <Input
                id="sem-name"
                label="Semester Name"
                placeholder="e.g., Spring 2027"
                value={semName}
                onChange={(e) => setSemName(e.target.value)}
                required
              />
              <Input
                id="sem-gpa"
                type="number"
                step="0.01"
                min={0}
                max={10}
                label="Target GPA (opt.)"
                placeholder="e.g., 9.0"
                value={semTargetGpa}
                onChange={(e) => setSemTargetGpa(e.target.value)}
              />
              <Input
                id="sem-att-target"
                type="number"
                min={1}
                max={100}
                label="Attendance Target %"
                value={semAttendanceTarget}
                onChange={(e) => setSemAttendanceTarget(e.target.value)}
              />
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={semSubmitting}>
                  {semSubmitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    "Create"
                  )}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowSemesterForm(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {authLoading || loading ? (
        <LoadingState message="Loading your college workspace..." />
      ) : fetchError ? (
        <ErrorState
          title="Could not load College data"
          message={
            fetchError.includes("timetable_slots") ||
            fetchError.includes("attendance_target") ||
            fetchError.includes("archived")
              ? `${fetchError} — Please run migration 20261224000006_college_extensions.sql in Supabase SQL Editor.`
              : fetchError
          }
          onRetry={handleRetry}
        />
      ) : (
        <>
          {/* Semester Filter Bar */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <Select
                id="college-semester-select"
                label="Semester View"
                value={selectedSemesterId}
                onChange={(e) => setSelectedSemesterId(e.target.value)}
                className="w-52"
              >
                <option value="all">All Semesters</option>
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>

              {activeSemester && (
                <Select
                  id="college-target-select"
                  label="Attendance Target"
                  value={String(activeSemester.attendance_target)}
                  onChange={(e) => handleUpdateTarget(Number(e.target.value))}
                  className="w-32"
                >
                  {[65, 70, 75, 80, 85, 90].map((v) => (
                    <option key={v} value={v}>
                      {v}%
                    </option>
                  ))}
                </Select>
              )}
            </div>

            {warningCoursesCount > 0 && (
              <Badge tone="rose">
                <AlertTriangle className="h-3.5 w-3.5" />
                {warningCoursesCount} subject
                {warningCoursesCount === 1 ? "" : "s"} below {attendanceTarget}%
              </Badge>
            )}
          </div>

          {/* Semester Overview KPIs */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                Active Subjects
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-ink">
                {activeCourses.length}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {totalCredits} total credits
              </p>
            </Card>
            <Card tone={overallAttendance.isBelowTarget ? "blush" : "surface"}>
              <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                Overall Attendance
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-ink">
                {overallAttendance.percentage === null
                  ? "—"
                  : `${overallAttendance.percentage}%`}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Target: {attendanceTarget}% ({overallAttendance.present}/
                {overallAttendance.totalConducted})
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                Pending Deadlines
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-ink">
                {pendingTasksCount}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Assignments, labs &amp; exams
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                Weekly Classes
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-ink">
                {semesterSlots.length}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Scheduled in timetable
              </p>
            </Card>
          </section>

          {/* Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-border pb-3">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "rounded-xl px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer",
                  activeTab === tab.id
                    ? "bg-blush/80 text-ink shadow-[var(--shadow-card)]"
                    : "text-ink-muted hover:bg-champagne/50 hover:text-ink"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {user && calendarCourse ? (
            <CourseAttendanceCalendar
              userId={user.id}
              course={calendarCourse}
              allLogs={logs}
              targetPercentage={attendanceTarget}
              todayIso={todayIso}
              onLogsChange={(next) => setLogs(next)}
              onClose={() => setCalendarCourseId(null)}
            />
          ) : user ? (
            <>
              {activeTab === "attendance" && (
                <AttendanceSection
                  userId={user.id}
                  courses={semesterCourses}
                  logs={semesterLogs}
                  targetPercentage={attendanceTarget}
                  todayIso={todayIso}
                  onOpenCourseCalendar={(id) => setCalendarCourseId(id)}
                  onLogsChange={(next) => {
                    const otherLogs = logs.filter(
                      (l) => !semesterCourseIds.has(l.course_id)
                    );
                    setLogs([...next, ...otherLogs]);
                  }}
                />
              )}

              {activeTab === "courses" && (
                <div className="space-y-6">
                  {showCourseForm && (
                    <Card tone="champagne">
                      <CardHeader>
                        <CardTitle>
                          {editingCourse ? "Edit Course" : "Add a Course"}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <form onSubmit={handleSaveCourse} className="space-y-3">
                          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                            <Input
                              id="course-code"
                              label="Code"
                              placeholder="CS301"
                              value={courseCode}
                              onChange={(e) => setCourseCode(e.target.value)}
                              required
                            />
                            <Input
                              id="course-name"
                              label="Subject Name"
                              placeholder="Operating Systems"
                              value={courseName}
                              onChange={(e) => setCourseName(e.target.value)}
                              required
                            />
                            <Input
                              id="course-credits"
                              type="number"
                              step="0.5"
                              min={0.5}
                              label="Credits"
                              value={courseCredits}
                              onChange={(e) => setCourseCredits(e.target.value)}
                            />
                            <Input
                              id="course-instructor"
                              label="Professor (opt.)"
                              value={courseInstructor}
                              onChange={(e) =>
                                setCourseInstructor(e.target.value)
                              }
                            />
                            <Input
                              id="course-grade"
                              label="Target Grade"
                              placeholder="A+"
                              value={courseTargetGrade}
                              onChange={(e) =>
                                setCourseTargetGrade(e.target.value)
                              }
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={resetCourseForm}
                            >
                              <X className="h-3.5 w-3.5" />
                              Cancel
                            </Button>
                            <Button
                              type="submit"
                              size="sm"
                              disabled={courseSubmitting}
                            >
                              {courseSubmitting
                                ? "Saving..."
                                : editingCourse
                                ? "Save Changes"
                                : "Add Course"}
                            </Button>
                          </div>
                        </form>
                      </CardContent>
                    </Card>
                  )}

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant={!showArchivedCourses ? "primary" : "outline"}
                      onClick={() => setShowArchivedCourses(false)}
                    >
                      Active ({activeCourses.length})
                    </Button>
                    <Button
                      size="sm"
                      variant={showArchivedCourses ? "primary" : "outline"}
                      onClick={() => setShowArchivedCourses(true)}
                    >
                      Archived ({archivedCourses.length})
                    </Button>
                  </div>

                  {displayedCourses.length === 0 ? (
                    <EmptyState
                      title={
                        showArchivedCourses
                          ? "No archived courses"
                          : "Add your first subject"
                      }
                      description={
                        showArchivedCourses
                          ? "Archived subjects retain their full attendance history."
                          : "Create a course to begin tracking attendance, timetable, and assignments."
                      }
                      action={
                        !showArchivedCourses ? (
                          <Button
                            size="sm"
                            onClick={() => setShowCourseForm(true)}
                          >
                            <Plus className="h-4 w-4" />
                            <span>Add Course</span>
                          </Button>
                        ) : undefined
                      }
                    />
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {displayedCourses.map((course) => {
                        const cLogs = logs.filter((l) => l.course_id === course.id);
                        const cSummary = computeAttendanceSummary(cLogs, attendanceTarget);
                        return (
                          <Card
                            key={course.id}
                            tone={cSummary.isBelowTarget ? "blush" : "surface"}
                            hoverable
                            role="button"
                            tabIndex={0}
                            onClick={() => setCalendarCourseId(course.id)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setCalendarCourseId(course.id);
                              }
                            }}
                            className="p-4 sm:p-5 space-y-3 cursor-pointer text-left"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <Badge tone="lavender">{course.code}</Badge>
                                <h4 className="mt-2 font-display text-xl font-semibold text-ink truncate">
                                  {course.name}
                                </h4>
                              </div>
                              <div
                                className="flex shrink-0 items-center gap-0.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  aria-label="Edit course"
                                  onClick={() => openEditCourse(course)}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-champagne/60 hover:text-ink cursor-pointer"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={
                                    course.archived
                                      ? "Restore course"
                                      : "Archive course"
                                  }
                                  disabled={busyId === course.id}
                                  onClick={() => handleToggleArchiveCourse(course)}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-champagne/60 hover:text-ink cursor-pointer"
                                >
                                  {course.archived ? (
                                    <ArchiveRestore className="h-3.5 w-3.5" />
                                  ) : (
                                    <Archive className="h-3.5 w-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  aria-label="Delete course"
                                  disabled={busyId === course.id}
                                  onClick={() => handleDeleteCourse(course.id)}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-blush/70 hover:text-rose-deep cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <p className="text-xs text-ink-muted">
                              {course.credits} credits
                              {course.instructor ? ` · ${course.instructor}` : ""}
                              {course.target_grade
                                ? ` · Target: ${course.target_grade}`
                                : ""}
                            </p>

                            <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
                              <span
                                className={cn(
                                  "font-semibold",
                                  cSummary.isBelowTarget ? "text-rose-deep" : "text-ink"
                                )}
                              >
                                {cSummary.percentage === null
                                  ? "No classes logged"
                                  : `${cSummary.percentage}% (${cSummary.present}/${cSummary.totalConducted})`}
                              </span>
                              <span className="inline-flex items-center gap-1 font-medium text-rose-deep">
                                <CalendarDays className="h-3.5 w-3.5" />
                                <span>Calendar</span>
                              </span>
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {activeTab === "timetable" && (
                <TimetableSection
                  userId={user.id}
                  courses={semesterCourses}
                  slots={semesterSlots}
                  onSlotsChange={(next) => {
                    const otherSlots = slots.filter(
                      (s) => !semesterCourseIds.has(s.course_id)
                    );
                    setSlots([...next, ...otherSlots]);
                  }}
                />
              )}

              {activeTab === "tasks" && (
                <AcademicTasksSection
                  userId={user.id}
                  courses={semesterCourses}
                  tasks={semesterTasks}
                  todayIso={todayIso}
                  onTasksChange={(next) => {
                    const otherTasks = tasks.filter(
                      (t) => !semesterCourseIds.has(t.course_id)
                    );
                    setTasks([...next, ...otherTasks]);
                  }}
                />
              )}
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
