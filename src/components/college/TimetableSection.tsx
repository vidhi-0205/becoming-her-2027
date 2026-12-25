"use client";

import { useMemo, useState } from "react";
import { Clock, Loader2, Plus, Trash2 } from "lucide-react";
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
import { createTimetableSlot, deleteTimetableSlot } from "@/lib/queries/college";
import { createClient } from "@/lib/supabase/client";
import type { CourseRow, TimetableSlotRow } from "@/types";

const DAYS = [
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
  { value: 0, label: "Sunday" },
];

interface TimetableSectionProps {
  userId: string;
  courses: CourseRow[];
  slots: TimetableSlotRow[];
  onSlotsChange: (slots: TimetableSlotRow[]) => void;
}

export function TimetableSection({
  userId,
  courses,
  slots,
  onSlotsChange,
}: TimetableSectionProps) {
  const activeCourses = useMemo(
    () => courses.filter((c) => !c.archived),
    [courses]
  );

  const [courseId, setCourseId] = useState(activeCourses[0]?.id ?? "");
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [sessionType, setSessionType] =
    useState<TimetableSlotRow["session_type"]>("lecture");
  const [room, setRoom] = useState("");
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

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!effectiveCourseId) {
      setError("Add a course first.");
      return;
    }
    if (endTime <= startTime) {
      setError("End time must be after start time.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const res = await createTimetableSlot(supabase, {
        user_id: userId,
        course_id: effectiveCourseId,
        day_of_week: dayOfWeek,
        start_time: startTime,
        end_time: endTime,
        session_type: sessionType,
        room: room.trim() || null,
      });
      if (res.error || !res.data) {
        setError(res.error ?? "Could not add timetable slot.");
        return;
      }
      onSlotsChange([...slots, res.data]);
      setRoom("");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      const supabase = createClient();
      const res = await deleteTimetableSlot(supabase, id);
      if (!res.error) {
        onSlotsChange(slots.filter((s) => s.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  };

  if (activeCourses.length === 0) {
    return (
      <EmptyState
        title="No subjects for your timetable yet"
        description="Add courses in the Courses tab first, then build your weekly class schedule."
      />
    );
  }

  return (
    <div className="space-y-6">
      <Card tone="champagne">
        <CardHeader>
          <CardTitle>Add Class Slot</CardTitle>
          <CardDescription>
            Build your weekly class schedule with rooms and session types.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddSlot} className="space-y-3">
            {error && (
              <p role="alert" className="text-xs text-rose-deep">
                {error}
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <Select
                id="tt-course"
                label="Subject"
                value={effectiveCourseId}
                onChange={(e) => setCourseId(e.target.value)}
              >
                {activeCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code}
                  </option>
                ))}
              </Select>
              <Select
                id="tt-day"
                label="Day"
                value={String(dayOfWeek)}
                onChange={(e) => setDayOfWeek(Number(e.target.value))}
              >
                {DAYS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </Select>
              <Input
                id="tt-start"
                type="time"
                label="Start"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
              <Input
                id="tt-end"
                type="time"
                label="End"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
              <Select
                id="tt-type"
                label="Type"
                value={sessionType}
                onChange={(e) =>
                  setSessionType(
                    e.target.value as TimetableSlotRow["session_type"]
                  )
                }
              >
                <option value="lecture">Lecture</option>
                <option value="lab">Lab</option>
                <option value="tutorial">Tutorial</option>
                <option value="seminar">Seminar</option>
              </Select>
              <Input
                id="tt-room"
                label="Room"
                placeholder="e.g., CS-204"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Slot</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {slots.length === 0 ? (
        <EmptyState
          title="Your weekly timetable is empty"
          description="Add your recurring lectures and labs above to organize your week."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {DAYS.map((day) => {
            const daySlots = slots
              .filter((s) => s.day_of_week === day.value)
              .sort((a, b) => a.start_time.localeCompare(b.start_time));
            if (daySlots.length === 0) return null;

            return (
              <Card key={day.value} tone="surface" className="p-5 space-y-3">
                <h4 className="font-display text-xl font-semibold text-ink border-b border-border/70 pb-2">
                  {day.label}
                </h4>
                <div className="space-y-2.5">
                  {daySlots.map((slot) => {
                    const course = courseMap.get(slot.course_id);
                    return (
                      <div
                        key={slot.id}
                        className="flex items-start justify-between gap-2 rounded-xl border border-border bg-cream/60 p-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="truncate font-medium text-ink">
                            {course ? `${course.code} · ${course.name}` : "Class"}
                          </p>
                          <p className="inline-flex items-center gap-1 text-xs text-ink-muted">
                            <Clock className="h-3 w-3" />
                            {slot.start_time.slice(0, 5)} –{" "}
                            {slot.end_time.slice(0, 5)}
                            {slot.room ? ` · ${slot.room}` : ""}
                          </p>
                          <Badge tone="lavender" className="capitalize">
                            {slot.session_type}
                          </Badge>
                        </div>
                        <button
                          type="button"
                          aria-label="Delete slot"
                          disabled={busyId === slot.id}
                          onClick={() => handleDelete(slot.id)}
                          className="text-ink-subtle hover:text-rose-deep cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
