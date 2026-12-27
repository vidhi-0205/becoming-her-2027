"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from "@/components/ui";
import {
  createAttendanceLog,
  deleteAttendanceLog,
  updateAttendanceLog,
} from "@/lib/queries/college";
import { createClient } from "@/lib/supabase/client";
import {
  computeAttendanceSummary,
  getNextSessionNumber,
} from "@/lib/utils/attendance";
import { formatMonthYear, getMonthGridDates } from "@/lib/utils/calendar";
import { cn } from "@/lib/utils/cn";
import { formatShortDate, parseIsoDate } from "@/lib/utils/habits";
import type { AttendanceLogRow, CourseRow } from "@/types";

interface CourseAttendanceCalendarProps {
  userId: string;
  course: CourseRow;
  allLogs: AttendanceLogRow[];
  targetPercentage: number;
  todayIso: string;
  onLogsChange: (nextLogs: AttendanceLogRow[]) => void;
  onClose: () => void;
}

const WEEKDAY_HEADERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const STATUS_OPTIONS: Array<{
  value: AttendanceLogRow["status"];
  label: string;
  short: string;
  activeClass: string;
  dotClass: string;
}> = [
  {
    value: "present",
    label: "Present",
    short: "P",
    activeClass:
      "border-sage bg-sage/25 text-[#234732] dark:bg-sage/30 dark:text-[#e6f7ed] font-semibold shadow-sm",
    dotClass: "bg-[#6f9c81]",
  },
  {
    value: "absent",
    label: "Absent",
    short: "A",
    activeClass:
      "border-rose-deep bg-rose/25 text-rose-deep dark:bg-rose/30 dark:text-[#ffe6ef] font-semibold shadow-sm",
    dotClass: "bg-[#d46086]",
  },
  {
    value: "cancelled",
    label: "Cancelled",
    short: "C",
    activeClass:
      "border-border bg-champagne/80 text-ink dark:bg-white/15 dark:text-ink font-semibold shadow-sm",
    dotClass: "bg-[#b09f96]",
  },
  {
    value: "excused",
    label: "Excused",
    short: "E",
    activeClass:
      "border-[#a986cc] bg-lavender/45 text-[#492e66] dark:bg-[#a986cc]/25 dark:text-[#f2e8ff] font-semibold shadow-sm",
    dotClass: "bg-[#9d7cc7]",
  },
];

const DOT_BY_STATUS: Record<AttendanceLogRow["status"], string> = {
  present: "bg-[#6f9c81]",
  absent: "bg-[#d46086]",
  cancelled: "bg-[#b09f96]",
  excused: "bg-[#9d7cc7]",
};

function getDesktopBlockTone(dayLogs: AttendanceLogRow[]): string {
  if (dayLogs.length === 0) {
    return "sm:border-border/60 sm:bg-surface/40 sm:text-ink sm:hover:bg-champagne/40";
  }
  const statuses = new Set(dayLogs.map((l) => l.status));
  if (statuses.size === 1) {
    const only = dayLogs[0].status;
    if (only === "present") {
      return "sm:border-[#8fb59e] sm:bg-[#e3f2e8] sm:text-[#224631] dark:sm:bg-[#243d32] dark:sm:border-[#6f9c81]/70 dark:sm:text-[#e6f7ed]";
    }
    if (only === "absent") {
      return "sm:border-[#df8ea9] sm:bg-[#fae3eb] sm:text-[#6d1f3a] dark:sm:bg-[#522437] dark:sm:border-[#d46086]/70 dark:sm:text-[#ffe6ef]";
    }
    if (only === "excused") {
      return "sm:border-[#c4ace0] sm:bg-[#efe7f9] sm:text-[#492e66] dark:sm:bg-[#3f2c52] dark:sm:border-[#9d7cc7]/70 dark:sm:text-[#f2e8ff]";
    }
    return "sm:border-dashed sm:border-ink-subtle/50 sm:bg-champagne/50 sm:text-ink-muted";
  }
  // Mixed statuses on same day (e.g. 1 Present, 1 Absent)
  return "sm:border-[#d8b48e] sm:bg-[#fdf3e7] sm:text-ink dark:sm:bg-[#4a3928] dark:sm:border-[#d8b48e]/60 dark:sm:text-[#fff3e4]";
}

export function CourseAttendanceCalendar({
  userId,
  course,
  allLogs,
  targetPercentage,
  todayIso,
  onLogsChange,
  onClose,
}: CourseAttendanceCalendarProps) {
  const initialDate = todayIso || new Date().toISOString().slice(0, 10);
  const [selectedIso, setSelectedIso] = useState(initialDate);
  const [monthAnchor, setMonthAnchor] = useState(() => {
    const d = parseIsoDate(initialDate);
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  const [showExtraFields, setShowExtraFields] = useState(false);
  const [sessionType, setSessionType] =
    useState<AttendanceLogRow["session_type"]>("lecture");
  const [startTime, setStartTime] = useState("");
  const [notes, setNotes] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const courseLogs = useMemo(
    () => allLogs.filter((l) => l.course_id === course.id),
    [allLogs, course.id]
  );

  const summary = useMemo(
    () => computeAttendanceSummary(courseLogs, targetPercentage),
    [courseLogs, targetPercentage]
  );

  const logsByDate = useMemo(() => {
    const map = new Map<string, AttendanceLogRow[]>();
    for (const log of courseLogs) {
      const list = map.get(log.session_date);
      if (list) list.push(log);
      else map.set(log.session_date, [log]);
    }
    for (const [, list] of map) {
      list.sort((a, b) => a.session_number - b.session_number);
    }
    return map;
  }, [courseLogs]);

  const monthCells = useMemo(
    () => getMonthGridDates(monthAnchor.year, monthAnchor.month),
    [monthAnchor.year, monthAnchor.month]
  );

  const selectedDayLogs = logsByDate.get(selectedIso) ?? [];

  const shiftMonth = (delta: -1 | 1) => {
    setMonthAnchor((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const jumpToToday = () => {
    if (!todayIso) return;
    const d = parseIsoDate(todayIso);
    setMonthAnchor({ year: d.getFullYear(), month: d.getMonth() });
    setSelectedIso(todayIso);
  };

  const jumpToDate = (dateIso: string) => {
    const d = parseIsoDate(dateIso);
    setMonthAnchor({ year: d.getFullYear(), month: d.getMonth() });
    setSelectedIso(dateIso);
  };

  const handleQuickAdd = async (status: AttendanceLogRow["status"]) => {
    setError(null);
    setBusyKey(`add-${status}`);
    try {
      const supabase = createClient();
      const sessionNumber = getNextSessionNumber(
        allLogs,
        course.id,
        selectedIso
      );
      const res = await createAttendanceLog(supabase, {
        user_id: userId,
        course_id: course.id,
        session_date: selectedIso,
        session_number: sessionNumber,
        session_start_time: startTime || null,
        session_type: sessionType,
        status,
        notes: notes.trim() || null,
      });
      if (res.error || !res.data) {
        setError(res.error ?? "Could not add session.");
        return;
      }
      onLogsChange([res.data, ...allLogs]);
      setNotes("");
      setStartTime("");
      setShowExtraFields(false);
    } finally {
      setBusyKey(null);
    }
  };

  const handleUpdateStatus = async (
    log: AttendanceLogRow,
    nextStatus: AttendanceLogRow["status"]
  ) => {
    if (log.status === nextStatus) return;
    setError(null);
    setBusyKey(`upd-${log.id}`);
    try {
      const supabase = createClient();
      const res = await updateAttendanceLog(supabase, log.id, {
        status: nextStatus,
      });
      if (res.error || !res.data) {
        setError(res.error ?? "Could not update attendance.");
        return;
      }
      onLogsChange(allLogs.map((l) => (l.id === log.id ? res.data! : l)));
    } finally {
      setBusyKey(null);
    }
  };

  const handleDelete = async (logId: string) => {
    setError(null);
    setBusyKey(`del-${logId}`);
    try {
      const supabase = createClient();
      const res = await deleteAttendanceLog(supabase, logId);
      if (res.error) {
        setError(res.error);
        return;
      }
      onLogsChange(allLogs.filter((l) => l.id !== logId));
    } finally {
      setBusyKey(null);
    }
  };

  const recentDates = useMemo(() => {
    return Array.from(logsByDate.keys())
      .sort((a, b) => b.localeCompare(a))
      .slice(0, 8);
  }, [logsByDate]);

  return (
    <div className="min-w-0 space-y-5 animate-fade-up">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="outline" size="sm" onClick={onClose}>
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </Button>
        <Badge tone="lavender">{course.code}</Badge>
      </div>

      {/* Course Attendance Summary Header */}
      <Card
        tone={summary.isBelowTarget ? "blush" : "surface"}
        className="min-w-0 overflow-hidden p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-2xl font-semibold text-ink truncate">
              {course.name}
            </h3>
            <p className="text-xs text-ink-muted">
              {course.credits} credits
              {course.instructor ? ` · ${course.instructor}` : ""}
              {course.target_grade ? ` · Target: ${course.target_grade}` : ""}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="font-display text-3xl font-semibold leading-none text-ink">
              {summary.percentage === null ? "—" : `${summary.percentage}%`}
            </p>
            <p className="mt-1 text-[11px] text-ink-subtle">
              Goal {targetPercentage}%
            </p>
          </div>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-champagne/80">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-300",
              summary.isBelowTarget ? "bg-rose-deep" : "bg-sage"
            )}
            style={{ width: `${summary.percentage ?? 0}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-ink-muted">
            <span>Present: <strong className="text-ink">{summary.present}</strong></span>
            <span>Absent: <strong className="text-ink">{summary.absent}</strong></span>
            <span>Cancelled: <strong className="text-ink">{summary.cancelled}</strong></span>
            {summary.excused > 0 && (
              <span>Excused: <strong className="text-ink">{summary.excused}</strong></span>
            )}
          </div>

          {summary.totalConducted > 0 && (
            <span
              className={cn(
                "inline-flex items-center gap-1 font-medium",
                summary.isBelowTarget ? "text-rose-deep" : "text-sage"
              )}
            >
              {summary.isBelowTarget ? (
                <>
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Attend next {summary.classesNeededForTarget}
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  Can miss {summary.classesCanMiss}
                </>
              )}
            </span>
          )}
        </div>
      </Card>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose/30 bg-blush/70 px-3.5 py-2.5 text-xs text-rose-deep"
        >
          {error}
        </div>
      )}

      {/* Calendar + Selected Date Editor */}
      <div className="grid min-w-0 gap-5 lg:grid-cols-12">
        {/* Month Attendance Calendar */}
        <Card tone="surface" className="min-w-0 overflow-hidden p-3 sm:p-5 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="h-8 w-8 p-0 shrink-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="min-w-0 truncate font-display text-lg font-semibold text-ink px-1">
                {formatMonthYear(monthAnchor.year, monthAnchor.month)}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="h-8 w-8 p-0 shrink-0"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={jumpToToday}
              className="shrink-0"
            >
              Today
            </Button>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center text-[10px] font-semibold tracking-wider text-ink-subtle uppercase">
            {WEEKDAY_HEADERS.map((d) => (
              <div key={d} className="truncate py-0.5">
                <span className="sm:hidden">{d[0]}</span>
                <span className="hidden sm:inline">{d}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-y-2 sm:gap-2 text-center">
            {monthCells.map((cellIso) => {
              const d = parseIsoDate(cellIso);
              const inMonth = d.getMonth() === monthAnchor.month;
              const isSelected = cellIso === selectedIso;
              const isToday = cellIso === todayIso;
              const dayLogs = logsByDate.get(cellIso) ?? [];

              return (
                <button
                  key={cellIso}
                  type="button"
                  onClick={() => setSelectedIso(cellIso)}
                  className={cn(
                    "group flex h-11 sm:h-12 w-full min-w-0 flex-col items-center justify-center gap-1 sm:gap-0.5 rounded-full sm:rounded-xl sm:border transition-all duration-150 cursor-pointer",
                    getDesktopBlockTone(dayLogs),
                    !inMonth && "opacity-30",
                    isToday && !isSelected && "sm:border-rose/70",
                    isSelected &&
                      "sm:ring-2 sm:ring-rose-deep sm:ring-offset-1 sm:ring-offset-transparent sm:scale-[1.03]"
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex h-8 w-8 sm:h-auto sm:w-auto items-center justify-center rounded-full sm:rounded-none text-[13px] sm:text-sm font-medium leading-none transition-all duration-150",
                      isSelected
                        ? "bg-rose text-white font-semibold shadow-sm sm:bg-transparent sm:text-inherit sm:shadow-none"
                        : isToday
                        ? "border border-rose/60 bg-blush/50 text-rose-deep font-semibold sm:border-0 sm:bg-transparent sm:text-inherit sm:font-bold"
                        : "text-ink group-hover:bg-champagne/55 sm:text-inherit sm:group-hover:bg-transparent"
                    )}
                  >
                    {d.getDate()}
                  </span>
                  <div className="flex h-1.5 items-center justify-center gap-1 sm:gap-0.5">
                    {dayLogs.slice(0, 3).map((l) => (
                      <span
                        key={l.id}
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          DOT_BY_STATUS[l.status]
                        )}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Clean Compact Legend */}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border-t border-border/60 pt-3 text-[11px] text-ink-muted">
            {STATUS_OPTIONS.map((opt) => (
              <span key={opt.value} className="inline-flex items-center gap-1.5">
                <span className={cn("h-2 w-2 rounded-full", opt.dotClass)} />
                <span>{opt.label}</span>
              </span>
            ))}
          </div>
        </Card>

        {/* Selected Date Attendance Editor */}
        <Card tone="champagne" className="min-w-0 overflow-hidden p-4 sm:p-5 lg:col-span-5 space-y-4">
          <CardHeader className="mb-0">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-xl truncate">
                {formatShortDate(selectedIso)}
              </CardTitle>
              {selectedIso === todayIso && <Badge tone="rose">Today</Badge>}
            </div>
            <p className="text-xs text-ink-muted">
              {selectedDayLogs.length === 0
                ? "No classes logged for this date yet."
                : `${selectedDayLogs.length} session${selectedDayLogs.length === 1 ? "" : "s"} logged — tap status to edit.`}
            </p>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Existing Sessions for Selected Date */}
            {selectedDayLogs.length > 0 && (
              <div className="space-y-2.5">
                {selectedDayLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-2xl border border-border/80 bg-surface/80 p-3 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink capitalize">
                          Session #{log.session_number} · {log.session_type}
                          {log.session_start_time
                            ? ` · ${log.session_start_time.slice(0, 5)}`
                            : ""}
                        </p>
                        {log.notes && (
                          <p className="text-[11px] text-ink-muted truncate mt-0.5">
                            {log.notes}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label="Delete session"
                        disabled={busyKey === `del-${log.id}`}
                        onClick={() => handleDelete(log.id)}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-subtle hover:bg-blush/70 hover:text-rose-deep cursor-pointer"
                      >
                        {busyKey === `del-${log.id}` ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>

                    {/* One-tap Edit Status Pills */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {STATUS_OPTIONS.map((opt) => {
                        const active = log.status === opt.value;
                        const updating = busyKey === `upd-${log.id}`;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={updating}
                            onClick={() => handleUpdateStatus(log, opt.value)}
                            className={cn(
                              "rounded-xl border px-2 py-1.5 text-[11px] transition-all cursor-pointer",
                              active
                                ? opt.activeClass
                                : "border-border/70 bg-surface/50 text-ink-muted hover:bg-surface"
                            )}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Quick Add Class Session for Selected Date */}
            <div className="space-y-2.5 border-t border-border/60 pt-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink">
                  {selectedDayLogs.length > 0
                    ? "Add another class on this date"
                    : "Mark attendance for this date"}
                </p>
                <button
                  type="button"
                  onClick={() => setShowExtraFields((v) => !v)}
                  className="text-[11px] font-medium text-rose-deep hover:underline cursor-pointer"
                >
                  {showExtraFields ? "Hide details" : "Add details"}
                </button>
              </div>

              {showExtraFields && (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Select
                    id="cal-att-type"
                    label="Type"
                    value={sessionType}
                    onChange={(e) =>
                      setSessionType(
                        e.target.value as AttendanceLogRow["session_type"]
                      )
                    }
                  >
                    <option value="lecture">Lecture</option>
                    <option value="lab">Lab</option>
                    <option value="tutorial">Tutorial</option>
                    <option value="seminar">Seminar</option>
                  </Select>
                  <Input
                    id="cal-att-time"
                    type="time"
                    label="Time (opt.)"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                  <div className="sm:col-span-2">
                    <Input
                      id="cal-att-notes"
                      label="Notes (opt.)"
                      placeholder="e.g., Extra class, lab eval..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                {(["present", "absent", "cancelled"] as const).map((status) => {
                  const opt = STATUS_OPTIONS.find((o) => o.value === status)!;
                  const loading = busyKey === `add-${status}`;
                  return (
                    <Button
                      key={status}
                      type="button"
                      size="sm"
                      variant={status === "present" ? "primary" : "outline"}
                      disabled={busyKey !== null}
                      onClick={() => handleQuickAdd(status)}
                      className="w-full px-2 text-xs"
                    >
                      {loading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <>
                          <Plus className="h-3 w-3 shrink-0" />
                          <span>{opt.label}</span>
                        </>
                      )}
                    </Button>
                  );
                })}
              </div>
            </div>

            {/* Quick Jump to Recent Logged Dates */}
            {recentDates.length > 0 && (
              <div className="space-y-2 border-t border-border/60 pt-3">
                <p className="text-[11px] font-medium tracking-wider text-ink-subtle uppercase">
                  Recent Dates
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {recentDates.map((dIso) => {
                    const dLogs = logsByDate.get(dIso) ?? [];
                    const isSel = dIso === selectedIso;
                    return (
                      <button
                        key={dIso}
                        type="button"
                        onClick={() => jumpToDate(dIso)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer",
                          isSel
                            ? "border-rose-deep bg-blush/80 text-ink"
                            : "border-border/70 bg-surface/65 text-ink-muted hover:bg-surface"
                        )}
                      >
                        <span>{formatShortDate(dIso)}</span>
                        <span className="flex items-center gap-0.5">
                          {dLogs.slice(0, 3).map((l) => (
                            <span
                              key={l.id}
                              className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                DOT_BY_STATUS[l.status]
                              )}
                            />
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
