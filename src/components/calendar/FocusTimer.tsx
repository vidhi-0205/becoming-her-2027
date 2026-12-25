"use client";

import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, Timer } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";

const PRESETS = [
  { label: "15m", seconds: 15 * 60 },
  { label: "25m", seconds: 25 * 60 },
  { label: "45m", seconds: 45 * 60 },
  { label: "60m", seconds: 60 * 60 },
];

export function FocusTimer() {
  const [totalSeconds, setTotalSeconds] = useState(25 * 60);
  const [remaining, setRemaining] = useState(25 * 60);
  const [running, setRunning] = useState(false);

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

  return (
    <Card tone="lavender" className="space-y-4">
      <CardHeader className="mb-0">
        <div className="flex items-center gap-2">
          <Timer className="h-4 w-4 text-rose-deep" strokeWidth={1.75} />
          <CardTitle>Focus Timer</CardTitle>
        </div>
        <CardDescription>
          Quiet deep-work sessions without distractions.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="text-center">
          <p className="font-mono text-5xl font-medium tracking-tight text-ink tabular-nums">
            {mins}:{secs}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {remaining === 0
              ? "Session complete — take a gentle breath."
              : running
              ? "In deep focus..."
              : "Ready when you are"}
          </p>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface/80">
          <div
            className="h-full rounded-full bg-rose transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex justify-center gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => selectPreset(p.seconds)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                totalSeconds === p.seconds
                  ? "bg-surface text-ink shadow-[var(--shadow-card)]"
                  : "text-ink-muted hover:bg-surface/60"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-center gap-2">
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
      </CardContent>
    </Card>
  );
}
