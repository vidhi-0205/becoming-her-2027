"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button, Input, Select, Textarea } from "@/components/ui";
import type { LifePillarId, PriorityLevel, TaskRow, TaskStatus } from "@/types";

export interface TaskFormValues {
  title: string;
  notes: string;
  due_date: string;
  due_time: string;
  pillar: LifePillarId;
  priority: PriorityLevel;
  status: TaskStatus;
}

interface TaskFormProps {
  initialTask?: TaskRow | null;
  defaultDueDate?: string;
  submitting: boolean;
  errorMessage?: string | null;
  onSubmit: (values: TaskFormValues) => Promise<void>;
  onCancel?: () => void;
}

const PILLAR_OPTIONS: Array<{ value: LifePillarId; label: string }> = [
  { value: "overview", label: "General" },
  { value: "career", label: "Placement HQ" },
  { value: "dsa", label: "DSA & LeetCode" },
  { value: "college", label: "College" },
  { value: "wellness", label: "Health & Wellness" },
  { value: "habits", label: "Habits" },
  { value: "vision", label: "Goals & Vision" },
];

export function TaskForm({
  initialTask,
  defaultDueDate = "",
  submitting,
  errorMessage,
  onSubmit,
  onCancel,
}: TaskFormProps) {
  const [title, setTitle] = useState(initialTask?.title ?? "");
  const initialIsDaily = Boolean(initialTask?.notes?.includes("[daily]"));
  const [repeatDaily, setRepeatDaily] = useState(initialIsDaily);
  const [notes, setNotes] = useState(
    (initialTask?.notes ?? "").replace(/\[daily\]\s*/g, "").trim()
  );
  const [dueDate, setDueDate] = useState(
    initialTask?.due_date ?? defaultDueDate
  );
  const [dueTime, setDueTime] = useState(
    initialTask?.due_time ? initialTask.due_time.slice(0, 5) : ""
  );
  const [pillar, setPillar] = useState<LifePillarId>(
    initialTask?.pillar ?? "overview"
  );
  const [priority, setPriority] = useState<PriorityLevel>(
    initialTask?.priority ?? "medium"
  );
  const [status, setStatus] = useState<TaskStatus>(
    initialTask?.status ?? "pending"
  );
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!title.trim()) {
      setLocalError("Please enter a task title.");
      return;
    }

    const cleanNotes = notes.trim();
    const finalNotes = repeatDaily
      ? cleanNotes
        ? `[daily] ${cleanNotes}`
        : "[daily]"
      : cleanNotes;

    await onSubmit({
      title: title.trim(),
      notes: finalNotes,
      due_date: dueDate,
      due_time: dueTime,
      pillar,
      priority,
      status,
    });
  };

  const displayError = localError || errorMessage;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {displayError && (
        <div
          role="alert"
          className="rounded-xl border border-rose/30 bg-blush/70 px-3.5 py-2.5 text-xs text-rose-deep"
        >
          {displayError}
        </div>
      )}

      <Input
        id={initialTask ? `edit-title-${initialTask.id}` : "new-task-title"}
        label="Task Title"
        placeholder="e.g., Solve 3 dynamic programming problems"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        disabled={submitting}
        required
      />

      <Textarea
        id={initialTask ? `edit-notes-${initialTask.id}` : "new-task-notes"}
        label="Description / Notes"
        placeholder="Optional context, links, or checklist notes..."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        disabled={submitting}
        className="min-h-[72px]"
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Input
          id={initialTask ? `edit-date-${initialTask.id}` : "new-task-date"}
          type="date"
          label="Due Date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          disabled={submitting}
        />
        <Input
          id={initialTask ? `edit-time-${initialTask.id}` : "new-task-time"}
          type="time"
          label="Time"
          value={dueTime}
          onChange={(e) => setDueTime(e.target.value)}
          disabled={submitting}
        />
        <Select
          id={initialTask ? `edit-pillar-${initialTask.id}` : "new-task-pillar"}
          label="Space"
          value={pillar}
          onChange={(e) => setPillar(e.target.value as LifePillarId)}
          disabled={submitting}
        >
          {PILLAR_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
        <Select
          id={
            initialTask ? `edit-priority-${initialTask.id}` : "new-task-priority"
          }
          label="Priority"
          value={priority}
          onChange={(e) => setPriority(e.target.value as PriorityLevel)}
          disabled={submitting}
        >
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </Select>
        <Select
          id={initialTask ? `edit-status-${initialTask.id}` : "new-task-status"}
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value as TaskStatus)}
          disabled={submitting}
        >
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
        </Select>
      </div>

      <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
        <input
          type="checkbox"
          checked={repeatDaily}
          onChange={(e) => setRepeatDaily(e.target.checked)}
          className="h-4 w-4 rounded border-border accent-rose"
        />
        <span>Repeat every day (shows automatically in Daily To-Do &amp; Calendar)</span>
      </label>

      <div className="flex items-center justify-end gap-2.5 pt-1">
        {onCancel && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCancel}
            disabled={submitting}
          >
            Cancel
          </Button>
        )}
        <Button type="submit" size="sm" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{initialTask ? "Updating..." : "Adding..."}</span>
            </>
          ) : (
            <span>{initialTask ? "Save Changes" : "Add Task"}</span>
          )}
        </Button>
      </div>
    </form>
  );
}
