"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button, Input, Select } from "@/components/ui";
import type { HabitCategory } from "@/lib/queries/habits";
import type { HabitFrequency, HabitRow } from "@/types";

export interface HabitFormValues {
  title: string;
  category: HabitCategory;
  frequency: HabitFrequency;
  target_streak: number;
}

interface HabitFormProps {
  initialHabit?: HabitRow | null;
  submitting: boolean;
  errorMessage?: string | null;
  onSubmit: (values: HabitFormValues) => Promise<void>;
  onCancel?: () => void;
}

export function HabitForm({
  initialHabit,
  submitting,
  errorMessage,
  onSubmit,
  onCancel,
}: HabitFormProps) {
  const [title, setTitle] = useState(initialHabit?.title ?? "");
  const [category, setCategory] = useState<HabitCategory>(
    initialHabit?.category ?? "mindset"
  );
  const [frequency, setFrequency] = useState<HabitFrequency>(
    initialHabit?.frequency ?? "daily"
  );
  const [targetStreak, setTargetStreak] = useState(
    String(initialHabit?.target_streak ?? 21)
  );
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!title.trim()) {
      setLocalError("Please enter a habit name.");
      return;
    }

    const parsedStreak = Number(targetStreak);
    if (!Number.isInteger(parsedStreak) || parsedStreak < 1) {
      setLocalError("Target streak must be a whole number of at least 1.");
      return;
    }

    await onSubmit({
      title: title.trim(),
      category,
      frequency,
      target_streak: parsedStreak,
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

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <Input
            id={initialHabit ? `edit-habit-${initialHabit.id}` : "new-habit-title"}
            label="Habit Name"
            placeholder="e.g., 20-min morning walk"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={submitting}
            required
          />
        </div>
        <Select
          id={initialHabit ? `edit-cat-${initialHabit.id}` : "new-habit-cat"}
          label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value as HabitCategory)}
          disabled={submitting}
        >
          <option value="mindset">Mindset</option>
          <option value="health">Health</option>
          <option value="career">Career</option>
          <option value="study">Study</option>
          <option value="lifestyle">Lifestyle</option>
        </Select>
        <Select
          id={initialHabit ? `edit-freq-${initialHabit.id}` : "new-habit-freq"}
          label="Frequency"
          value={frequency}
          onChange={(e) => setFrequency(e.target.value as HabitFrequency)}
          disabled={submitting}
        >
          <option value="daily">Daily</option>
          <option value="weekdays">Weekdays</option>
          <option value="weekends">Weekends</option>
          <option value="weekly">Weekly</option>
        </Select>
        <Input
          id={
            initialHabit ? `edit-streak-${initialHabit.id}` : "new-habit-streak"
          }
          type="number"
          min={1}
          label="Target Streak (days)"
          value={targetStreak}
          onChange={(e) => setTargetStreak(e.target.value)}
          disabled={submitting}
          required
        />
      </div>

      <div className="flex items-center justify-end gap-2.5">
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
              <span>{initialHabit ? "Saving..." : "Creating..."}</span>
            </>
          ) : (
            <span>{initialHabit ? "Save Habit" : "Create Habit"}</span>
          )}
        </Button>
      </div>
    </form>
  );
}
