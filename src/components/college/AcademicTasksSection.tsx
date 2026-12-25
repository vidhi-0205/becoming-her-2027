"use client";

import { useMemo, useState } from "react";
import { Calendar, CheckCircle2, Circle, Loader2, Plus, Trash2 } from "lucide-react";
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
import {
  createAcademicTask,
  deleteAcademicTask,
  updateAcademicTask,
} from "@/lib/queries/college";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { formatShortDate } from "@/lib/utils/habits";
import type { AcademicTaskRow, CourseRow, PriorityLevel } from "@/types";

interface AcademicTasksSectionProps {
  userId: string;
  courses: CourseRow[];
  tasks: AcademicTaskRow[];
  todayIso: string;
  onTasksChange: (tasks: AcademicTaskRow[]) => void;
}

export function AcademicTasksSection({
  userId,
  courses,
  tasks,
  todayIso,
  onTasksChange,
}: AcademicTasksSectionProps) {
  const activeCourses = useMemo(
    () => courses.filter((c) => !c.archived),
    [courses]
  );

  const [courseId, setCourseId] = useState(activeCourses[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [taskType, setTaskType] =
    useState<AcademicTaskRow["task_type"]>("assignment");
  const [dueDate, setDueDate] = useState(todayIso);
  const [priority, setPriority] = useState<PriorityLevel>("medium");
  const [typeFilter, setTypeFilter] = useState("all");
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

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!effectiveCourseId) {
      setError("Add a course first.");
      return;
    }
    if (!title.trim()) {
      setError("Please enter a title.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const res = await createAcademicTask(supabase, {
        user_id: userId,
        course_id: effectiveCourseId,
        title: title.trim(),
        task_type: taskType,
        due_date: dueDate || todayIso,
        priority,
        status: "pending",
        notes: null,
      });
      if (res.error || !res.data) {
        setError(res.error ?? "Could not add academic task.");
        return;
      }
      onTasksChange([...tasks, res.data]);
      setTitle("");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (task: AcademicTaskRow) => {
    setBusyId(task.id);
    try {
      const supabase = createClient();
      const nextStatus = task.status === "completed" ? "pending" : "completed";
      const res = await updateAcademicTask(supabase, task.id, {
        status: nextStatus,
      });
      if (res.data) {
        onTasksChange(tasks.map((t) => (t.id === task.id ? res.data! : t)));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      const supabase = createClient();
      const res = await deleteAcademicTask(supabase, id);
      if (!res.error) {
        onTasksChange(tasks.filter((t) => t.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  };

  if (activeCourses.length === 0) {
    return (
      <EmptyState
        title="Add a subject first"
        description="Once your courses are added, you can track assignments, exams, labs, and projects here."
      />
    );
  }

  const visible =
    typeFilter === "all"
      ? tasks
      : tasks.filter((t) => t.task_type === typeFilter);

  return (
    <div className="space-y-6">
      <Card tone="champagne">
        <CardHeader>
          <CardTitle>Add Assignment, Exam, or Lab</CardTitle>
          <CardDescription>
            Deadlines automatically surface on your Dashboard.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="space-y-3">
            {error && (
              <p role="alert" className="text-xs text-rose-deep">
                {error}
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Select
                id="at-course"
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
              <Input
                id="at-title"
                label="Title"
                placeholder="e.g., OS Lab 4"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <Select
                id="at-type"
                label="Type"
                value={taskType}
                onChange={(e) =>
                  setTaskType(e.target.value as AcademicTaskRow["task_type"])
                }
              >
                <option value="assignment">Assignment</option>
                <option value="exam">Exam</option>
                <option value="project">Project</option>
                <option value="lab">Lab</option>
              </Select>
              <Input
                id="at-due"
                type="date"
                label="Due Date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
              <Select
                id="at-priority"
                label="Priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </Select>
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Task</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        {["all", "assignment", "exam", "project", "lab"].map((t) => (
          <Button
            key={t}
            size="sm"
            variant={typeFilter === t ? "primary" : "outline"}
            onClick={() => setTypeFilter(t)}
            className="capitalize"
          >
            {t}
          </Button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="No academic tasks here"
          description="Add upcoming assignments, exams, labs, or projects above."
        />
      ) : (
        <div className="space-y-3">
          {visible.map((task) => {
            const course = courseMap.get(task.course_id);
            const isDone = task.status === "completed";
            return (
              <Card key={task.id} tone="surface" className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      type="button"
                      disabled={busyId === task.id}
                      onClick={() => handleToggle(task)}
                      className="shrink-0 cursor-pointer"
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-5 w-5 text-sage" />
                      ) : (
                        <Circle className="h-5 w-5 text-border-strong hover:text-rose-deep" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={cn(
                          "font-medium text-ink",
                          isDone && "line-through text-ink-subtle"
                        )}
                      >
                        {task.title}
                      </p>
                      <p className="inline-flex items-center gap-2 text-xs text-ink-muted">
                        <span>{course ? course.code : "Course"}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatShortDate(task.due_date)}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      tone={task.task_type === "exam" ? "rose" : "lavender"}
                      className="capitalize"
                    >
                      {task.task_type}
                    </Badge>
                    <Badge tone="neutral">{task.priority}</Badge>
                    <button
                      type="button"
                      aria-label={`Delete ${task.title}`}
                      disabled={busyId === task.id}
                      onClick={() => handleDelete(task.id)}
                      className="text-ink-subtle hover:text-rose-deep cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
