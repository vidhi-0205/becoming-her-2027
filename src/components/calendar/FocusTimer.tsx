"use client";

import { Pause, Play, RotateCcw, Timer } from "lucide-react";
import { useFocusTimer } from "@/components/providers/FocusTimerProvider";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { FlipClock } from "@/components/ui/FlipClock";

const PRESETS = [
  { label: "15m", seconds: 15 * 60 },
  { label: "25m", seconds: 25 * 60 },
  { label: "45m", seconds: 45 * 60 },
  { label: "60m", seconds: 60 * 60 },
];

export function FocusTimer() {
  const {
    totalSeconds,
    remaining,
    running,
    progress,
    toggleRunning,
    reset,
    selectPreset,
  } = useFocusTimer();

  const mins = String(Math.floor(remaining / 60)).padStart(2, "0");
  const secs = String(remaining % 60).padStart(2, "0");

  return (
    <Card tone="lavender" className="min-w-0 overflow-hidden space-y-4">
      <CardHeader className="mb-0">
        <div className="flex items-center gap-2">
          <Timer className="h-4 w-4 text-rose-deep" strokeWidth={1.75} />
          <CardTitle>Focus Timer</CardTitle>
        </div>
        <CardDescription>
          Synced live with your Dashboard focus session.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-col items-center">
          <FlipClock
            left={mins}
            right={secs}
            leftLabel="Min"
            rightLabel="Sec"
            size="md"
          />
          <p className="mt-2 text-xs text-ink-muted">
            {remaining === 0
              ? "Session complete — take a gentle breath."
              : running
              ? "In deep focus..."
              : "Ready when you are"}
          </p>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface/80">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#e598b0] to-[#b89fd8] transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex flex-wrap justify-center gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => selectPreset(p.seconds)}
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                totalSeconds === p.seconds
                  ? "bg-white text-ink shadow-[var(--shadow-card)]"
                  : "text-ink-muted hover:bg-white/60"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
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
      </CardContent>
    </Card>
  );
}
