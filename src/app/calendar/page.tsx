"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { DayTimelineView } from "@/components/calendar/DayTimelineView";
import { FocusTimer } from "@/components/calendar/FocusTimer";
import { SundayResetSection } from "@/components/calendar/SundayResetSection";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  Input,
  LoadingState,
  PageHeader,
  Select,
  Textarea,
} from "@/components/ui";
import { useAuthUser } from "@/hooks/useAuthUser";
import {
  buildUnifiedItems,
  createCalendarEvent,
  deleteCalendarEvent,
  listUnifiedCalendarData,
  updateCalendarEvent,
  type CalendarSourceKind,
  type UnifiedCalendarItem,
} from "@/lib/queries/calendar";
import { createClient } from "@/lib/supabase/client";
import { formatMonthYear, getWeekDates } from "@/lib/utils/calendar";
import { cn } from "@/lib/utils/cn";
import { getTodayIsoDate } from "@/lib/utils/date";
import { addDaysIso, formatShortDate, formatShortDayLabel, parseIsoDate } from "@/lib/utils/habits";
import {
  getWeeklyEventDay,
  setWeeklyEventTag,
  stripRecurrenceTags,
  WEEKDAY_NAMES,
} from "@/lib/utils/recurrence";
import type {
  AcademicTaskRow,
  CalendarEventRow,
  Goal2027Row,
  InterviewRoundRow,
  JournalEntryRow,
  LifePillarId,
  TaskRow,
} from "@/types";

type CalendarView = "day" | "week" | "reset";

const emptySubscribe = () => () => {};

const SOURCE_BADGE_TONE: Record<
  CalendarSourceKind,
  "rose" | "lavender" | "champagne" | "sage" | "neutral"
> = {
  event: "lavender",
  task: "champagne",
  assignment: "neutral",
  exam: "rose",
  interview: "rose",
  goal: "sage",
  class: "champagne",
};

const SOURCE_FILTERS: Array<{ value: "all" | CalendarSourceKind; label: string }> = [
  { value: "all", label: "All" },
  { value: "class", label: "Classes" },
  { value: "event", label: "Events" },
  { value: "task", label: "Tasks" },
  { value: "assignment", label: "Assignments" },
  { value: "exam", label: "Exams" },
  { value: "interview", label: "Interviews" },
  { value: "goal", label: "Goals" },
];

function toLocalIsoTimestamp(dateIso: string, timeStr: string): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const [hh, mm] = (timeStr || "09:00").split(":").map(Number);
  return new Date(y, m - 1, d, hh || 0, mm || 0, 0).toISOString();
}

export default function CalendarPage() {
  const { user, loading: authLoading } = useAuthUser();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const todayIso = isClient ? getTodayIsoDate() : "";

  const [view, setView] = useState<CalendarView>("day");
  const [cursorOverride, setCursorOverride] = useState<string | null>(null);
  const cursorIso = cursorOverride ?? todayIso;
  const [categoryFilter, setCategoryFilter] = useState<"all" | CalendarSourceKind>("all");

  const [events, setEvents] = useState<CalendarEventRow[]>([]);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [academicTasks, setAcademicTasks] = useState<AcademicTaskRow[]>([]);
  const [interviews, setInterviews] = useState<InterviewRoundRow[]>([]);
  const [goals, setGoals] = useState<Goal2027Row[]>([]);
  const [courses, setCourses] = useState<import("@/types").CourseRow[]>([]);
  const [timetable, setTimetable] = useState<import("@/types").TimetableSlotRow[]>([]);
  const [pastResets, setPastResets] = useState<JournalEntryRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Event form state
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEventRow | null>(null);
  const [evTitle, setEvTitle] = useState("");
  const [evType, setEvType] = useState<CalendarEventRow["event_type"]>("personal");
  const [evPillar, setEvPillar] = useState<LifePillarId>("overview");
  const [evDate, setEvDate] = useState("");
  const [evStartTime, setEvStartTime] = useState("10:00");
  const [evEndTime, setEvEndTime] = useState("11:00");
  const [evAllDay, setEvAllDay] = useState(false);
  const [evLocation, setEvLocation] = useState("");
  const [evNotes, setEvNotes] = useState("");
  const [evRepeatWeekly, setEvRepeatWeekly] = useState<string>("none"); // "none" | "0".."6"
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    try {
      const supabase = createClient();
      return await listUnifiedCalendarData(supabase);
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err.message : "Failed to load calendar.",
        isEmpty: true,
      };
    }
  }, []);

  const applyData = useCallback((res: Awaited<ReturnType<typeof fetchAll>>) => {
    if (res.error || !res.data) {
      setFetchError(res.error ?? "Failed to load calendar.");
      return;
    }
    setEvents(res.data.events);
    setTasks(res.data.tasks);
    setAcademicTasks(res.data.academicTasks);
    setInterviews(res.data.interviews);
    setGoals(res.data.goals);
    setCourses(res.data.courses);
    setTimetable(res.data.timetable);
    setPastResets(res.data.resets);
    setFetchError(null);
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

  const cursorDate = cursorIso ? parseIsoDate(cursorIso) : null;
  const weekDates = useMemo(
    () => (cursorIso ? getWeekDates(cursorIso) : []),
    [cursorIso]
  );

  const visibleDatesForExpand = weekDates;

  const allItems = useMemo(
    () =>
      buildUnifiedItems(
        { events, tasks, academicTasks, interviews, goals, courses, timetable },
        visibleDatesForExpand
      ),
    [
      events,
      tasks,
      academicTasks,
      interviews,
      goals,
      courses,
      timetable,
      visibleDatesForExpand,
    ]
  );

  const filteredItems = useMemo(() => {
    if (categoryFilter === "all") return allItems;
    return allItems.filter((item) => item.source === categoryFilter);
  }, [allItems, categoryFilter]);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, UnifiedCalendarItem[]>();
    for (const item of filteredItems) {
      const list = map.get(item.dateIso);
      if (list) list.push(item);
      else map.set(item.dateIso, [item]);
    }
    return map;
  }, [filteredItems]);

  const upcomingDeadlines = useMemo(() => {
    if (!todayIso) return [];
    return allItems
      .filter((item) => item.dateIso >= todayIso && !item.completed)
      .slice(0, 6);
  }, [allItems, todayIso]);

  const shiftPeriod = (direction: -1 | 1) => {
    if (!cursorIso) return;
    if (view === "week") {
      setCursorOverride(addDaysIso(cursorIso, direction * 7));
    } else {
      setCursorOverride(addDaysIso(cursorIso, direction));
    }
  };

  const resetEventForm = () => {
    setEditingEvent(null);
    setEvTitle("");
    setEvType("personal");
    setEvPillar("overview");
    setEvDate(todayIso);
    setEvStartTime("10:00");
    setEvEndTime("11:00");
    setEvAllDay(false);
    setEvLocation("");
    setEvNotes("");
    setEvRepeatWeekly("none");
    setActionError(null);
    setShowEventForm(false);
  };

  const openEditEvent = (ev: CalendarEventRow) => {
    const start = new Date(ev.start_at);
    const dIso = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(start.getDate()).padStart(2, "0")}`;
    const sTime = `${String(start.getHours()).padStart(2, "0")}:${String(
      start.getMinutes()
    ).padStart(2, "0")}`;
    let eTime = "11:00";
    if (ev.end_at) {
      const end = new Date(ev.end_at);
      eTime = `${String(end.getHours()).padStart(2, "0")}:${String(
        end.getMinutes()
      ).padStart(2, "0")}`;
    }

    const weeklyDay = getWeeklyEventDay(ev.notes);
    setEditingEvent(ev);
    setEvTitle(ev.title);
    setEvType(ev.event_type);
    setEvPillar(ev.pillar);
    setEvDate(dIso);
    setEvStartTime(sTime);
    setEvEndTime(eTime);
    setEvAllDay(ev.all_day);
    setEvLocation(ev.location ?? "");
    setEvNotes(stripRecurrenceTags(ev.notes));
    setEvRepeatWeekly(weeklyDay !== null ? String(weeklyDay) : "none");
    setActionError(null);
    setShowEventForm(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !evTitle.trim()) {
      setActionError("Please enter an event title.");
      return;
    }
    const chosenDate = evDate || todayIso;
    if (!evAllDay && evEndTime && evEndTime < evStartTime) {
      setActionError("End time must be after start time.");
      return;
    }

    setSubmitting(true);
    setActionError(null);
    try {
      const supabase = createClient();
      const startAt = toLocalIsoTimestamp(
        chosenDate,
        evAllDay ? "00:00" : evStartTime
      );
      const endAt = evAllDay
        ? null
        : toLocalIsoTimestamp(chosenDate, evEndTime || evStartTime);
      const weeklyDayNum =
        evRepeatWeekly === "none" ? null : Number(evRepeatWeekly);
      const finalNotes = setWeeklyEventTag(evNotes, weeklyDayNum);

      if (editingEvent) {
        const res = await updateCalendarEvent(supabase, editingEvent.id, {
          title: evTitle.trim(),
          event_type: evType,
          pillar: evPillar,
          start_at: startAt,
          end_at: endAt,
          all_day: evAllDay,
          location: evLocation.trim() || null,
          notes: finalNotes,
        });
        if (res.error || !res.data) {
          setActionError(res.error ?? "Could not update event.");
          return;
        }
        setEvents((prev) =>
          prev.map((item) => (item.id === editingEvent.id ? res.data! : item))
        );
      } else {
        const res = await createCalendarEvent(supabase, {
          user_id: user.id,
          title: evTitle.trim(),
          event_type: evType,
          pillar: evPillar,
          start_at: startAt,
          end_at: endAt,
          all_day: evAllDay,
          location: evLocation.trim() || null,
          notes: finalNotes,
        });
        if (res.error || !res.data) {
          setActionError(res.error ?? "Could not create event.");
          return;
        }
        setEvents((prev) => [...prev, res.data!]);
      }

      resetEventForm();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    setBusyId(id);
    try {
      const supabase = createClient();
      const res = await deleteCalendarEvent(supabase, id);
      if (!res.error) {
        setEvents((prev) => prev.filter((e) => e.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  };

  const renderItemRow = (item: UnifiedCalendarItem) => (
    <div
      key={item.id}
      className="flex min-w-0 w-full items-start justify-between gap-2 overflow-hidden rounded-xl border border-border bg-cream/60 p-2.5 sm:p-3"
    >
      <div className="min-w-0 flex-1 space-y-1">
        <Link
          href={item.href}
          className={cn(
            "block truncate text-sm font-medium text-ink hover:text-rose-deep",
            item.completed && "line-through text-ink-subtle"
          )}
        >
          {item.title}
        </Link>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs text-ink-subtle">
          <Badge tone={SOURCE_BADGE_TONE[item.source]} className="capitalize">
            {item.badgeLabel}
          </Badge>
          {item.timeLabel && <span className="truncate">{item.timeLabel}</span>}
        </div>
      </div>

      {item.editableEvent && (
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-label={`Edit ${item.title}`}
            onClick={() => openEditEvent(item.editableEvent!)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-champagne/60 hover:text-ink cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label={`Delete ${item.title}`}
            disabled={busyId === item.rawId}
            onClick={() => handleDeleteEvent(item.rawId)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-blush/80 hover:text-rose-deep cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-w-0 w-full space-y-6 sm:space-y-8">
      <PageHeader
        eyebrow="Workspace"
        title="Calendar & Productivity"
        description="Your unified view of custom events, tasks, college assignments, exams, interviews, and 2027 goals."
        action={
          <Button
            size="sm"
            onClick={() => {
              if (showEventForm) resetEventForm();
              else {
                setEvDate(cursorIso || todayIso);
                setShowEventForm(true);
              }
            }}
          >
            {showEventForm ? (
              <>
                <X className="h-4 w-4" />
                <span>Close</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                <span>New Event</span>
              </>
            )}
          </Button>
        }
      />

      {showEventForm && (
        <Card tone="champagne" className="overflow-hidden">
          <CardHeader>
            <CardTitle>
              {editingEvent ? "Edit Calendar Event" : "Create Calendar Event"}
            </CardTitle>
            <CardDescription>
              Saved directly to Supabase `calendar_events`.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveEvent} className="space-y-3">
              {actionError && (
                <p role="alert" className="text-xs text-rose-deep">
                  {actionError}
                </p>
              )}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2">
                  <Input
                    id="ev-title"
                    label="Title"
                    placeholder="e.g., Mock System Design Interview"
                    value={evTitle}
                    onChange={(e) => setEvTitle(e.target.value)}
                    required
                  />
                </div>
                <Select
                  id="ev-type"
                  label="Category"
                  value={evType}
                  onChange={(e) =>
                    setEvType(e.target.value as CalendarEventRow["event_type"])
                  }
                >
                  <option value="personal">Personal</option>
                  <option value="interview">Interview</option>
                  <option value="exam">Exam</option>
                  <option value="class">Class</option>
                  <option value="study_block">Study Block</option>
                  <option value="self_care">Self-Care</option>
                </Select>
                <Select
                  id="ev-pillar"
                  label="Space"
                  value={evPillar}
                  onChange={(e) => setEvPillar(e.target.value as LifePillarId)}
                >
                  <option value="overview">General</option>
                  <option value="career">Placement HQ</option>
                  <option value="dsa">DSA</option>
                  <option value="college">College</option>
                  <option value="wellness">Wellness</option>
                  <option value="habits">Habits</option>
                  <option value="vision">Goals</option>
                </Select>
              </div>

              <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end">
                <Input
                  id="ev-date"
                  type="date"
                  label="Date"
                  className="min-w-0 w-full"
                  value={evDate || todayIso}
                  onChange={(e) => setEvDate(e.target.value)}
                />
                <Input
                  id="ev-start"
                  type="time"
                  label="Start Time"
                  className="min-w-0 w-full"
                  value={evStartTime}
                  onChange={(e) => setEvStartTime(e.target.value)}
                  disabled={evAllDay}
                />
                <Input
                  id="ev-end"
                  type="time"
                  label="End Time"
                  className="min-w-0 w-full"
                  value={evEndTime}
                  onChange={(e) => setEvEndTime(e.target.value)}
                  disabled={evAllDay}
                />
                <label className="flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={evAllDay}
                    onChange={(e) => setEvAllDay(e.target.checked)}
                    className="h-4 w-4 accent-rose"
                  />
                  <span>All-day event</span>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <Select
                  id="ev-repeat"
                  label="Repeat"
                  value={evRepeatWeekly}
                  onChange={(e) => setEvRepeatWeekly(e.target.value)}
                >
                  <option value="none">Does not repeat</option>
                  {WEEKDAY_NAMES.map((dayName, idx) => (
                    <option key={dayName} value={String(idx)}>
                      Every week on {dayName}
                    </option>
                  ))}
                </Select>
                <Input
                  id="ev-loc"
                  label="Location / Link (opt.)"
                  value={evLocation}
                  onChange={(e) => setEvLocation(e.target.value)}
                />
                <Textarea
                  id="ev-notes"
                  label="Notes (opt.)"
                  value={evNotes}
                  onChange={(e) => setEvNotes(e.target.value)}
                  className="min-h-[42px]"
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetEventForm}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={submitting}>
                  {submitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : editingEvent ? (
                    "Save Changes"
                  ) : (
                    "Create Event"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {authLoading || loading ? (
        <LoadingState message="Loading your unified calendar..." />
      ) : fetchError ? (
        <ErrorState
          title="Could not load calendar"
          message={fetchError}
          onRetry={handleRetry}
        />
      ) : (
        <>
          {/* View Tabs + Period Controls */}
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <div className="inline-flex rounded-2xl border border-border/80 bg-surface/60 p-1 gap-1">
              {(
                [
                  { id: "day", label: "Day" },
                  { id: "week", label: "Week" },
                  { id: "reset", label: "Sunday Reset" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setView(tab.id)}
                  className={cn(
                    "rounded-xl px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-all cursor-pointer",
                    view === tab.id
                      ? "bg-blush/90 text-ink shadow-[var(--shadow-card)]"
                      : "text-ink-muted hover:text-ink"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {view !== "reset" && cursorDate && (
              <div className="flex w-full sm:w-auto items-center justify-between sm:justify-start gap-2 min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => shiftPeriod(-1)}
                    aria-label="Previous"
                    className="shrink-0"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="min-w-0 sm:min-w-[140px] truncate text-center font-display text-base sm:text-lg font-semibold text-ink">
                    {formatMonthYear(
                      cursorDate.getFullYear(),
                      cursorDate.getMonth()
                    )}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => shiftPeriod(1)}
                    aria-label="Next"
                    className="shrink-0"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCursorOverride(null)}
                  className="shrink-0"
                >
                  Today
                </Button>
              </div>
            )}
          </div>

          {view === "reset" && user ? (
            <SundayResetSection
              userId={user.id}
              todayIso={todayIso}
              tasks={tasks}
              pastResets={pastResets}
              onResetSaved={(entry) =>
                setPastResets((prev) => [entry, ...prev])
              }
            />
          ) : (
            <div className="grid min-w-0 gap-5 sm:gap-6 xl:grid-cols-12">
              {/* Main Calendar Column */}
              <div className="min-w-0 space-y-4 xl:col-span-8">
                {/* Category Filter Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {SOURCE_FILTERS.map((f) => (
                    <button
                      key={f.value}
                      type="button"
                      onClick={() => setCategoryFilter(f.value)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-medium transition-all cursor-pointer",
                        categoryFilter === f.value
                          ? "border-rose/50 bg-blush/90 text-ink shadow-sm"
                          : "border-border bg-surface/65 text-ink-muted hover:bg-champagne/40 hover:text-ink"
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* GOOGLE CALENDAR–STYLE DAY VIEW */}
                {view === "day" && (
                  <DayTimelineView
                    todayIso={todayIso}
                    selectedIso={cursorIso}
                    weekDates={weekDates}
                    itemsByDate={itemsByDate}
                    busyId={busyId}
                    onSelectDate={(dIso) => setCursorOverride(dIso)}
                    onAddEventForDate={(dIso) => {
                      setEvDate(dIso);
                      setShowEventForm(true);
                    }}
                    onEditEvent={(item) => {
                      if (item.editableEvent) openEditEvent(item.editableEvent);
                    }}
                    onDeleteEvent={handleDeleteEvent}
                  />
                )}

                {/* WEEK AGENDA VIEW — Spacious Day-Wise Cards */}
                {view === "week" && (
                  <div className="grid min-w-0 gap-3 lg:grid-cols-2">
                    {weekDates.map((dayIso) => {
                      const dayItems = itemsByDate.get(dayIso) ?? [];
                      const isToday = dayIso === todayIso;
                      return (
                        <Card
                          key={dayIso}
                          tone={isToday ? "blush" : "surface"}
                          className="min-w-0 overflow-hidden p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-2">
                            <button
                              type="button"
                              onClick={() => {
                                setCursorOverride(dayIso);
                                setView("day");
                              }}
                              className="min-w-0 truncate text-left font-display text-lg font-semibold text-ink hover:text-rose-deep cursor-pointer"
                            >
                              {formatShortDayLabel(dayIso)} ·{" "}
                              {formatShortDate(dayIso)}
                            </button>
                            <div className="flex shrink-0 items-center gap-1.5">
                              {isToday && <Badge tone="rose">Today</Badge>}
                              <button
                                type="button"
                                aria-label={`Add event on ${formatShortDate(dayIso)}`}
                                onClick={() => {
                                  setEvDate(dayIso);
                                  setShowEventForm(true);
                                }}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface/80 text-ink-muted hover:text-rose-deep cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          {dayItems.length === 0 ? (
                            <p className="py-1 text-xs text-ink-subtle">
                              Open, peaceful day
                            </p>
                          ) : (
                            <div className="min-w-0 space-y-2">
                              {dayItems.map(renderItemRow)}
                            </div>
                          )}
                        </Card>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Side Column: Focus Timer & Upcoming Deadlines */}
              <div className="min-w-0 space-y-5 sm:space-y-6 xl:col-span-4">
                <FocusTimer />

                <Card tone="surface" className="min-w-0 overflow-hidden">
                  <CardHeader>
                    <CardTitle>Upcoming Deadlines</CardTitle>
                    <CardDescription>
                      Next uncompleted events, tasks, exams, interviews &amp; goals.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {upcomingDeadlines.length === 0 ? (
                      <p className="text-sm text-ink-muted">
                        Nothing upcoming right now.
                      </p>
                    ) : (
                      upcomingDeadlines.map((item) => (
                        <Link
                          key={item.id}
                          href={item.href}
                          className="flex min-w-0 items-center justify-between gap-2 overflow-hidden rounded-xl border border-border bg-cream/50 px-3 py-2.5 transition-colors hover:bg-champagne/40"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-ink">
                              {item.title}
                            </p>
                            <p className="truncate text-xs text-ink-subtle">
                              {formatShortDate(item.dateIso)}
                              {item.timeLabel ? ` · ${item.timeLabel}` : ""}
                            </p>
                          </div>
                          <Badge
                            tone={SOURCE_BADGE_TONE[item.source]}
                            className="capitalize shrink-0"
                          >
                            {item.badgeLabel}
                          </Badge>
                        </Link>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
