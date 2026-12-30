"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, Clock, Loader2, Plus } from "lucide-react";
import { Badge, Button, Card, CardTitle, Input } from "@/components/ui";
import { cn } from "@/lib/utils/cn";
import { isDailyTask, isTaskCompletedForDate } from "@/lib/utils/recurrence";
import type { CalendarEventRow, CourseRow, TaskRow, TimetableSlotRow } from "@/types";

interface TimelineBlock {
  id: string;
  title: string;
  subtitle?: string;
  startMinutes: number; // minutes since midnight
  durationMinutes: number;
  kind: "task" | "event" | "class";
  completed?: boolean;
  taskRef?: TaskRow;
}

interface TodayTimelineCardProps {
  todayIso: string;
  tasks: TaskRow[];
  events: Array<
    Pick<
      CalendarEventRow,
      "id" | "title" | "event_type" | "start_at" | "end_at" | "all_day"
    >
  >;
  timetable: Array<
    Pick<
      TimetableSlotRow,
      | "id"
      | "course_id"
      | "day_of_week"
      | "start_time"
      | "end_time"
      | "session_type"
      | "room"
    >
  >;
  courses: CourseRow[];
  busyKey: string | null;
  onQuickScheduleTask: (title: string, dueTime: string) => Promise<void>;
  onToggleTask: (task: TaskRow) => Promise<void>;
}

const START_HOUR = 6; // 6 AM
const END_HOUR = 23; // 11 PM
const HOUR_HEIGHT = 48; // px per hour

function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function formatHourLabel(hour: number): string {
  if (hour === 0 || hour === 24) return "12 AM";
  if (hour === 12) return "12 PM";
  return hour > 12 ? `${hour - 12} PM` : `${hour} AM`;
}

function formatTimeRange(startMin: number, durMin: number): string {
  const fmt = (mins: number) => {
    const h = Math.floor(mins / 60) % 24;
    const m = mins % 60;
    const suffix = h >= 12 ? "PM" : "AM";
    const h12 = ((h + 11) % 12) + 1;
    return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
  };
  return `${fmt(startMin)} – ${fmt(startMin + durMin)}`;
}

const BLOCK_STYLES: Record<TimelineBlock["kind"], string> = {
  task: "timeline-block-task bg-gradient-to-r from-[#ffeef4]/92 to-[#fae0ea]/88 border-[#e5a2b8]/60 text-ink",
  event:
    "timeline-block-event bg-gradient-to-r from-[#f3ecfb]/92 to-[#e9ddf8]/88 border-[#c5ace0]/60 text-ink",
  class:
    "timeline-block-class bg-gradient-to-r from-[#fff3ec]/92 to-[#f8e4d8]/88 border-[#e2bfa8]/60 text-ink",
};

export function TodayTimelineCard({
  todayIso,
  tasks,
  events,
  timetable,
  courses,
  busyKey,
  onQuickScheduleTask,
  onToggleTask,
}: TodayTimelineCardProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [nowMinutes, setNowMinutes] = useState<number | null>(null);

  const [titleDraft, setTitleDraft] = useState("");
  const [timeDraft, setTimeDraft] = useState("10:00");
  const [adding, setAdding] = useState(false);

  // Live current-time red/pink line updated every 30s
  useEffect(() => {
    const update = () => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
    };
    update();
    const id = window.setInterval(update, 30000);
    return () => window.clearInterval(id);
  }, []);

  // Auto-scroll gently near current hour on first render
  useEffect(() => {
    if (!scrollRef.current || nowMinutes === null) return;
    const targetTop =
      Math.max(0, (nowMinutes / 60 - START_HOUR - 1.5) * HOUR_HEIGHT);
    scrollRef.current.scrollTo({ top: targetTop, behavior: "smooth" });
    // Only scroll once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowMinutes !== null]);

  const courseMap = useMemo(
    () => new Map(courses.map((c) => [c.id, c])),
    [courses]
  );

  // Timed blocks placed directly onto the Google Calendar grid
  const { timedBlocks, unscheduledTasks } = useMemo(() => {
    const blocks: TimelineBlock[] = [];
    const unscheduled: TaskRow[] = [];

    for (const t of tasks) {
      const isDaily = isDailyTask(t.notes);
      const completedToday = isTaskCompletedForDate(t, todayIso);
      if (!isDaily && t.due_date && t.due_date !== todayIso && completedToday) {
        continue;
      }
      if (t.due_time && (isDaily || !t.due_date || t.due_date === todayIso)) {
        blocks.push({
          id: `task-${t.id}`,
          title: t.title,
          subtitle: isDaily ? "Daily" : t.pillar === "overview" ? "Task" : t.pillar,
          startMinutes: parseTimeToMinutes(t.due_time),
          durationMinutes: 45,
          kind: "task",
          completed: completedToday,
          taskRef: t,
        });
      } else if (isDaily || !completedToday || t.due_date === todayIso) {
        unscheduled.push(t);
      }
    }

    for (const ev of events) {
      if (ev.all_day) continue;
      const start = new Date(ev.start_at);
      const startMin = start.getHours() * 60 + start.getMinutes();
      let dur = 60;
      if (ev.end_at) {
        const end = new Date(ev.end_at);
        dur = Math.max(30, end.getHours() * 60 + end.getMinutes() - startMin);
      }
      blocks.push({
        id: `ev-${ev.id}`,
        title: ev.title,
        subtitle: ev.event_type.replace("_", " "),
        startMinutes: startMin,
        durationMinutes: dur,
        kind: "event",
      });
    }

    for (const slot of timetable) {
      const course = courseMap.get(slot.course_id);
      const startMin = parseTimeToMinutes(slot.start_time);
      const endMin = parseTimeToMinutes(slot.end_time);
      blocks.push({
        id: `class-${slot.id}`,
        title: course ? `${course.code} · ${course.name}` : "Class",
        subtitle: [slot.session_type, slot.room].filter(Boolean).join(" · "),
        startMinutes: startMin,
        durationMinutes: Math.max(30, endMin - startMin),
        kind: "class",
      });
    }

    return {
      timedBlocks: blocks.sort((a, b) => a.startMinutes - b.startMinutes),
      unscheduledTasks: unscheduled.slice(0, 5),
    };
  }, [tasks, events, timetable, todayIso, courseMap]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleDraft.trim()) return;
    setAdding(true);
    try {
      await onQuickScheduleTask(titleDraft.trim(), timeDraft || "10:00");
      setTitleDraft("");
    } finally {
      setAdding(false);
    }
  };

  const hours = Array.from(
    { length: END_HOUR - START_HOUR + 1 },
    (_, i) => START_HOUR + i
  );
  const totalHeight = hours.length * HOUR_HEIGHT;
  const nowTop =
    nowMinutes !== null
      ? ((nowMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
      : null;

  return (
    <Card tone="surface" className="flex h-full min-w-0 flex-col gap-3 overflow-hidden p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-rose-deep" strokeWidth={1.75} />
          <CardTitle className="text-lg">Today&apos;s Schedule</CardTitle>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="rose" className="hidden sm:inline-flex">
            {timedBlocks.length} scheduled
          </Badge>
          <Link
            href="/calendar"
            className="text-xs font-medium text-rose-deep hover:underline underline-offset-4"
          >
            Full Calendar
          </Link>
        </div>
      </div>

      {/* Quick Time-Block Input */}
      <form onSubmit={handleAdd} className="flex flex-wrap gap-2 sm:flex-nowrap">
        <div className="min-w-0 flex-1 basis-44">
          <Input
            id="timeline-quick-title"
            placeholder="Schedule something on today's timeline..."
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            disabled={adding}
            className="h-9"
          />
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <Input
            id="timeline-quick-time"
            type="time"
            value={timeDraft}
            onChange={(e) => setTimeDraft(e.target.value)}
            disabled={adding}
            className="h-9 flex-1 sm:w-28"
          />
          <Button
            type="submit"
            size="sm"
            className="h-9 px-3.5 shrink-0"
            disabled={adding || !titleDraft.trim()}
          >
            {adding ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
          </Button>
        </div>
      </form>

      {/* Google Calendar–Style Scrollable Hour Grid */}
      <div
        ref={scrollRef}
        className="relative h-[300px] overflow-x-hidden overflow-y-auto rounded-2xl border border-white/75 bg-white/40 backdrop-blur-md pr-1 sm:pr-2"
      >
        <div className="relative" style={{ height: totalHeight }}>
          {/* Hour grid lines */}
          {hours.map((hour, idx) => (
            <div
              key={hour}
              className="absolute inset-x-0 flex items-start"
              style={{ top: idx * HOUR_HEIGHT, height: HOUR_HEIGHT }}
            >
              <span className="w-14 shrink-0 pr-2 text-right text-[10px] font-medium text-ink-subtle -translate-y-1.5">
                {formatHourLabel(hour)}
              </span>
              <div className="flex-1 border-t border-rose/15" />
            </div>
          ))}

          {/* Live Current-Time Glowing Line */}
          {nowTop !== null && nowTop >= 0 && nowTop <= totalHeight && (
            <div
              className="pointer-events-none absolute left-12 right-1 z-20 flex items-center"
              style={{ top: nowTop }}
            >
              <span className="now-dot h-2.5 w-2.5 rounded-full bg-rose-deep" />
              <div className="h-[2px] flex-1 bg-gradient-to-r from-rose-deep to-rose/20" />
            </div>
          )}

          {/* Positioned Schedule Blocks */}
          {timedBlocks.map((block) => {
            const top = Math.max(
              0,
              ((block.startMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
            );
            const height = Math.max(
              34,
              (block.durationMinutes / 60) * HOUR_HEIGHT - 2
            );

            return (
              <button
                key={block.id}
                type="button"
                disabled={!block.taskRef || busyKey === `task-${block.taskRef.id}`}
                onClick={() => {
                  if (block.taskRef) void onToggleTask(block.taskRef);
                }}
                style={{ top, height }}
                className={cn(
                  "absolute left-15 right-2 z-10 flex items-center justify-between gap-2 overflow-hidden rounded-xl border px-3 py-1 text-left shadow-sm backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md",
                  BLOCK_STYLES[block.kind],
                  block.taskRef ? "cursor-pointer" : "cursor-default",
                  block.completed && "opacity-55"
                )}
              >
                <div className="flex min-w-0 items-center gap-2">
                  {block.taskRef &&
                    (block.completed ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-sage" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 shrink-0 text-rose-deep/70" />
                    ))}
                  <div className="min-w-0">
                    <p
                      className={cn(
                        "truncate text-xs font-semibold leading-tight",
                        block.completed && "line-through"
                      )}
                    >
                      {block.title}
                    </p>
                    <p className="truncate text-[10px] text-ink-muted capitalize">
                      {formatTimeRange(block.startMinutes, block.durationMinutes)}
                      {block.subtitle ? ` · ${block.subtitle}` : ""}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Unscheduled / All-day Task Chips */}
      {unscheduledTasks.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[10px] font-medium tracking-wider text-ink-subtle uppercase mr-1">
            Anytime:
          </span>
          {unscheduledTasks.map((task) => {
            const done = isTaskCompletedForDate(task, todayIso);
            return (
              <button
                key={task.id}
                type="button"
                disabled={busyKey === `task-${task.id}`}
                onClick={() => onToggleTask(task)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all active:scale-95 cursor-pointer",
                  done
                    ? "border-sage/30 bg-sage/15 text-ink-muted line-through"
                    : "border-white/80 bg-white/60 text-ink hover:bg-white/90"
                )}
              >
                {done ? (
                  <CheckCircle2 className="h-3 w-3 text-sage" />
                ) : (
                  <Circle className="h-3 w-3 text-rose/60" />
                )}
                <span className="max-w-[140px] truncate">{task.title}</span>
              </button>
            );
          })}
        </div>
      )}
    </Card>
  );
}
