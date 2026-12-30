"use client";

import { useState } from "react";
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
import { useFocusTimer } from "@/components/providers/FocusTimerProvider";
import { Button, Card, CardTitle, Input } from "@/components/ui";
import { FlipClock } from "@/components/ui/FlipClock";
import { cn } from "@/lib/utils/cn";
import { isTaskCompletedForDate } from "@/lib/utils/recurrence";
import type { TaskRow } from "@/types";

const PRESETS = [
  { label: "15m", seconds: 15 * 60 },
  { label: "25m", seconds: 25 * 60 },
  { label: "45m", seconds: 45 * 60 },
  { label: "60m", seconds: 60 * 60 },
];

interface FocusSessionCardProps {
  todayIso: string;
  sessionTasks: TaskRow[];
  busyKey: string | null;
  onAddSessionTask: (title: string) => Promise<void>;
  onToggleTask: (task: TaskRow) => Promise<void>;
}

export function FocusSessionCard({
  todayIso,
  sessionTasks,
  busyKey,
  onAddSessionTask,
  onToggleTask,
}: FocusSessionCardProps) {
  const {
    totalSeconds,
    remaining,
    running,
    progress,
    toggleRunning,
    reset,
    selectPreset,
  } = useFocusTimer();

  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);

  const mins = String(Math.floor(remaining / 60)).padStart(2, "0");
  const secs = String(remaining % 60).padStart(2, "0");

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

  const completedCount = sessionTasks.filter((t) =>
    isTaskCompletedForDate(t, todayIso)
  ).length;

  return (
    <Card tone="lavender" className="grid min-w-0 gap-5 overflow-hidden p-4 sm:p-5 lg:grid-cols-12 items-center">
      {/* Left: Shared Synced Focus Timer */}
      <div className="min-w-0 space-y-3 lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-rose-deep" strokeWidth={1.75} />
            <CardTitle className="text-lg">Focus Session</CardTitle>
          </div>
          <div className="flex gap-1">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => selectPreset(p.seconds)}
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-all cursor-pointer",
                  totalSeconds === p.seconds
                    ? "bg-white text-ink shadow-[var(--shadow-card)]"
                    : "text-ink-muted hover:bg-white/60"
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-center rounded-2xl border border-white/80 bg-white/55 px-4 py-3.5 backdrop-blur-md">
          <FlipClock
            left={mins}
            right={secs}
            leftLabel="Min"
            rightLabel="Sec"
            size="md"
          />

          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/75">
            <div
              className="progress-shimmer h-full rounded-full bg-gradient-to-r from-[#e598b0] to-[#b89fd8] transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="mt-3 flex items-center gap-2">
            <Button size="sm" onClick={toggleRunning}>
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
            <Button variant="outline" size="sm" onClick={reset}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Right: Mini To-Do List (Synced to Tasks table!) */}
      <div className="flex h-full flex-col justify-between space-y-2.5 lg:col-span-7">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-semibold text-ink">
              Session Mini To-Do
            </h3>
            <p className="text-[11px] text-ink-muted">
              Synced automatically to your Daily Planner tasks.
            </p>
          </div>
          {sessionTasks.length > 0 && (
            <span className="rounded-full border border-white/80 bg-white/65 px-2.5 py-0.5 text-xs font-medium text-rose-deep">
              {completedCount}/{sessionTasks.length} done
            </span>
          )}
        </div>

        <form onSubmit={handleAdd} className="flex flex-wrap gap-2 sm:flex-nowrap">
          <div className="min-w-0 flex-1 basis-40">
            <Input
              id="focus-mini-todo"
              placeholder="What will you finish in this session?"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={adding}
              className="h-9"
            />
          </div>
          <Button
            type="submit"
            size="sm"
            className="h-9 px-4"
            disabled={adding || !draft.trim()}
          >
            {adding ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </>
            )}
          </Button>
        </form>

        {sessionTasks.length === 0 ? (
          <p className="rounded-2xl border border-white/75 bg-white/40 px-4 py-4 text-center text-xs text-ink-muted">
            Add 1–3 mini goals for this focus block — they&apos;ll sync to your Tasks.
          </p>
        ) : (
          <ul className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
            {sessionTasks.map((task) => {
              const done = isTaskCompletedForDate(task, todayIso);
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
