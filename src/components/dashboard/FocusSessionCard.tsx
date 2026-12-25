"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Circle,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
} from "lucide-react";
import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from "@/components/ui";
import { cn } from "@/lib/utils/cn";
import type { TaskRow } from "@/types";

const PRESETS = [
  { label: "15m", seconds: 15 * 60 },
  { label: "25m", seconds: 25 * 60 },
  { label: "45m", seconds: 45 * 60 },
  { label: "60m", seconds: 60 * 60 },
];

interface FocusSessionCardProps {
  sessionTasks: TaskRow[];
  busyKey: string | null;
  onAddSessionTask: (title: string) => Promise<void>;
  onToggleTask: (task: TaskRow) => Promise<void>;
}

export function FocusSessionCard({
  sessionTasks,
  busyKey,
  onAddSessionTask,
  onToggleTask,
}: FocusSessionCardProps) {
  const [totalSeconds, setTotalSeconds] = useState(25 * 60);
  const [remaining, setRemaining] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const mins = String(Math.floor(remaining / 60)).padStart(2, "0");
  const secs = String(remaining % 60).padStart(2, "0");
  const progress =
    totalSeconds > 0
      ? Math.round(((totalSeconds - remaining) / totalSeconds) * 100)
      : 0;

  const selectPreset = (seconds: number) => {
    setRunning(false);
    setTotalSeconds(seconds);
    setRemaining(seconds);
  };

  const handleReset = () => {
    setRunning(false);
    setRemaining(totalSeconds);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setAdding(true);
    try {
      await onAddSessionTask(draft.trim());
      setDraft("");
    } finally {
      setAdding(false);
    }
  };

  const completedCount = sessionTasks.filter(
    (t) => t.status === "completed"
  ).length;

  return (
    <Card tone="lavender" className="grid gap-6 lg:grid-cols-12 items-center">
      {/* Left: Focus Timer */}
      <div className="space-y-4 lg:col-span-5">
        <CardHeader className="mb-0">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-rose-deep" strokeWidth={1.75} />
            <CardTitle className="text-xl">Focus Session</CardTitle>
          </div>
          <CardDescription>
            Pick a duration, list 2–3 mini goals, and glide through them.
          </CardDescription>
        </CardHeader>

        <div className="flex flex-col items-center rounded-2xl border border-white/80 bg-white/55 px-4 py-5 backdrop-blur-md">
          <p className="font-mono text-5xl font-medium tracking-tight text-ink tabular-nums">
            {mins}:{secs}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {remaining === 0
              ? "Session complete — celebrate your focus!"
              : running
              ? "In deep focus..."
              : "Ready when you are"}
          </p>

          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/75">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#e598b0] to-[#b89fd8] transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="mt-3 flex gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => selectPreset(p.seconds)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer",
                  totalSeconds === p.seconds
                    ? "bg-white text-ink shadow-[var(--shadow-card)]"
                    : "text-ink-muted hover:bg-white/60"
                )}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => {
                if (remaining === 0) setRemaining(totalSeconds);
                setRunning((prev) => !prev);
              }}
            >
              {running ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Start</span>
                </>
              )}
            </Button>
            <Button variant="outline" size="sm" onClick={handleReset}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Right: Mini To-Do List (Synced to Tasks table!) */}
      <div className="space-y-3.5 lg:col-span-7">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-semibold text-ink">
              Session Mini To-Do
            </h3>
            <p className="text-xs text-ink-muted">
              Every item also saves directly to your Daily Planner tasks.
            </p>
          </div>
          {sessionTasks.length > 0 && (
            <span className="rounded-full border border-white/80 bg-white/65 px-2.5 py-0.5 text-xs font-medium text-rose-deep">
              {completedCount}/{sessionTasks.length} done
            </span>
          )}
        </div>

        <form onSubmit={handleAdd} className="flex gap-2">
          <div className="flex-1">
            <Input
              id="focus-mini-todo"
              placeholder="What will you finish in this session?"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={adding}
            />
          </div>
          <Button type="submit" size="md" disabled={adding || !draft.trim()}>
            {adding ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Plus className="h-4 w-4" />
                <span>Add</span>
              </>
            )}
          </Button>
        </form>

        {sessionTasks.length === 0 ? (
          <p className="rounded-2xl border border-white/75 bg-white/40 px-4 py-6 text-center text-xs text-ink-muted">
            Add 1–3 bite-sized goals for this focus block — they&apos;ll sync to your Tasks automatically.
          </p>
        ) : (
          <ul className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
            {sessionTasks.map((task) => {
              const done = task.status === "completed";
              return (
                <li
                  key={task.id}
                  className="flex items-center gap-3 rounded-2xl border border-white/80 bg-white/55 px-3.5 py-2.5 transition-colors hover:bg-white/80"
                >
                  <button
                    type="button"
                    disabled={busyKey === `task-${task.id}`}
                    onClick={() => onToggleTask(task)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                  >
                    {done ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-sage" />
                    ) : (
                      <Circle className="h-5 w-5 shrink-0 text-rose/60 hover:text-rose-deep" />
                    )}
                    <span
                      className={cn(
                        "truncate text-sm font-medium text-ink",
                        done && "line-through text-ink-subtle"
                      )}
                    >
                      {task.title}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}
