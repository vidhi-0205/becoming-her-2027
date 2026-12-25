"use client";

import { useState } from "react";
import { Calendar, Check, CheckCircle2, Circle, Loader2, Plus, Trash2, X } from "lucide-react";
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
  Textarea,
} from "@/components/ui";
import {
  createGoal,
  createGoalMilestone,
  deleteGoal,
  deleteGoalMilestone,
  updateGoal,
  updateGoalMilestone,
} from "@/lib/queries/goals";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { formatShortDate } from "@/lib/utils/habits";
import type { Goal2027Row, GoalMilestoneRow } from "@/types";

interface GoalsSectionProps {
  userId: string;
  goals: Goal2027Row[];
  milestones: GoalMilestoneRow[];
  onGoalsChange: (list: Goal2027Row[]) => void;
  onMilestonesChange: (list: GoalMilestoneRow[]) => void;
}

export function GoalsSection({
  userId,
  goals,
  milestones,
  onGoalsChange,
  onMilestonesChange,
}: GoalsSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [pillar, setPillar] = useState<Goal2027Row["pillar"]>("career");
  const [quarter, setQuarter] = useState<Goal2027Row["quarter"]>("Full Year");
  const [targetDate, setTargetDate] = useState("");
  const [whyItMatters, setWhyItMatters] = useState("");

  const [milestoneDrafts, setMilestoneDrafts] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError("Please enter a goal title.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const res = await createGoal(supabase, {
        user_id: userId,
        title: title.trim(),
        pillar,
        quarter,
        progress: 0,
        target_date: targetDate || null,
        why_it_matters: whyItMatters.trim() || null,
      });
      if (res.error || !res.data) {
        setError(res.error ?? "Could not create goal.");
        return;
      }
      onGoalsChange([res.data, ...goals]);
      setTitle("");
      setTargetDate("");
      setWhyItMatters("");
      setShowForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleGoalComplete = async (goal: Goal2027Row) => {
    setBusyId(goal.id);
    try {
      const supabase = createClient();
      const nextCompleted = !goal.completed;
      const res = await updateGoal(supabase, goal.id, {
        completed: nextCompleted,
        progress: nextCompleted ? 100 : goal.progress === 100 ? 0 : goal.progress,
      });
      if (res.data) {
        onGoalsChange(goals.map((g) => (g.id === goal.id ? res.data! : g)));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteGoal = async (goalId: string) => {
    setBusyId(goalId);
    try {
      const supabase = createClient();
      const res = await deleteGoal(supabase, goalId);
      if (!res.error) {
        onGoalsChange(goals.filter((g) => g.id !== goalId));
        onMilestonesChange(milestones.filter((m) => m.goal_id !== goalId));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleAddMilestone = async (goalId: string) => {
    const draft = (milestoneDrafts[goalId] ?? "").trim();
    if (!draft) return;

    setBusyId(`ms-add-${goalId}`);
    try {
      const supabase = createClient();
      const res = await createGoalMilestone(supabase, {
        user_id: userId,
        goal_id: goalId,
        title: draft,
        due_date: null,
      });
      if (res.data) {
        const nextMilestones = [...milestones, res.data];
        onMilestonesChange(nextMilestones);
        setMilestoneDrafts((prev) => ({ ...prev, [goalId]: "" }));
        await syncGoalProgressFromMilestones(goalId, nextMilestones);
      }
    } finally {
      setBusyId(null);
    }
  };

  const syncGoalProgressFromMilestones = async (
    goalId: string,
    allMilestones: GoalMilestoneRow[]
  ) => {
    const list = allMilestones.filter((m) => m.goal_id === goalId);
    if (list.length === 0) return;
    const done = list.filter((m) => m.completed).length;
    const progress = Math.round((done / list.length) * 100);
    const completed = progress === 100;

    const supabase = createClient();
    const res = await updateGoal(supabase, goalId, { progress, completed });
    if (res.data) {
      onGoalsChange(goals.map((g) => (g.id === goalId ? res.data! : g)));
    }
  };

  const handleToggleMilestone = async (ms: GoalMilestoneRow) => {
    setBusyId(ms.id);
    try {
      const supabase = createClient();
      const res = await updateGoalMilestone(supabase, ms.id, {
        completed: !ms.completed,
      });
      if (res.data) {
        const nextMilestones = milestones.map((m) =>
          m.id === ms.id ? res.data! : m
        );
        onMilestonesChange(nextMilestones);
        await syncGoalProgressFromMilestones(ms.goal_id, nextMilestones);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteMilestone = async (ms: GoalMilestoneRow) => {
    setBusyId(ms.id);
    try {
      const supabase = createClient();
      const res = await deleteGoalMilestone(supabase, ms.id);
      if (!res.error) {
        const nextMilestones = milestones.filter((m) => m.id !== ms.id);
        onMilestonesChange(nextMilestones);
        await syncGoalProgressFromMilestones(ms.goal_id, nextMilestones);
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-display text-2xl font-semibold text-ink">
            2027 Goals &amp; Milestones
          </h3>
          <p className="text-sm text-ink-muted">
            Goal progress updates automatically as you complete milestones.
          </p>
        </div>
        <Button size="sm" onClick={() => setShowForm((prev) => !prev)}>
          {showForm ? (
            <>
              <X className="h-4 w-4" />
              <span>Close</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              <span>New Goal</span>
            </>
          )}
        </Button>
      </div>

      {showForm && (
        <Card tone="champagne">
          <CardHeader>
            <CardTitle>Create a 2027 Goal</CardTitle>
            <CardDescription>
              Saved directly to Supabase with child milestones.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateGoal} className="space-y-4">
              {error && (
                <p role="alert" className="text-xs text-rose-deep">
                  {error}
                </p>
              )}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2 lg:col-span-1">
                  <Input
                    id="goal-title"
                    label="Goal Title"
                    placeholder="e.g., Land dream SDE offer"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </div>
                <Select
                  id="goal-pillar"
                  label="Category"
                  value={pillar}
                  onChange={(e) =>
                    setPillar(e.target.value as Goal2027Row["pillar"])
                  }
                >
                  <option value="career">Career</option>
                  <option value="dsa">DSA & Engineering</option>
                  <option value="college">College</option>
                  <option value="wellness">Wellness</option>
                  <option value="habits">Habits</option>
                  <option value="vision">Vision & Lifestyle</option>
                </Select>
                <Select
                  id="goal-quarter"
                  label="Chapter"
                  value={quarter}
                  onChange={(e) =>
                    setQuarter(e.target.value as Goal2027Row["quarter"])
                  }
                >
                  <option value="Full Year">Full Year</option>
                  <option value="Q1">Q1</option>
                  <option value="Q2">Q2</option>
                  <option value="Q3">Q3</option>
                  <option value="Q4">Q4</option>
                </Select>
                <Input
                  id="goal-target-date"
                  type="date"
                  label="Target Date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
              </div>

              <Textarea
                id="goal-why"
                label="Why this matters to me"
                placeholder="Optional reflection..."
                value={whyItMatters}
                onChange={(e) => setWhyItMatters(e.target.value)}
                className="min-h-[68px]"
              />

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Create Goal</span>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {goals.length === 0 ? (
        <EmptyState
          title="Set your first 2027 goal"
          description="Turn your vision into calm, achievable milestones."
          action={
            <Button size="sm" onClick={() => setShowForm(true)}>
              <Plus className="h-4 w-4" />
              <span>Add First Goal</span>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {goals.map((goal) => {
            const goalMs = milestones.filter((m) => m.goal_id === goal.id);
            return (
              <Card
                key={goal.id}
                tone={goal.completed ? "champagne" : "surface"}
                className="flex flex-col gap-4 p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <button
                      type="button"
                      aria-label={goal.completed ? "Mark incomplete" : "Mark complete"}
                      disabled={busyId === goal.id}
                      onClick={() => handleToggleGoalComplete(goal)}
                      className="mt-0.5 shrink-0 cursor-pointer"
                    >
                      {goal.completed ? (
                        <CheckCircle2 className="h-5 w-5 text-sage" />
                      ) : (
                        <Circle className="h-5 w-5 text-border-strong hover:text-rose-deep" />
                      )}
                    </button>
                    <div className="min-w-0 space-y-1">
                      <h4
                        className={cn(
                          "font-display text-xl font-semibold text-ink",
                          goal.completed && "line-through text-ink-muted"
                        )}
                      >
                        {goal.title}
                      </h4>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="lavender" className="capitalize">
                          {goal.pillar}
                        </Badge>
                        <Badge tone="neutral">{goal.quarter}</Badge>
                        {goal.target_date && (
                          <span className="inline-flex items-center gap-1 text-xs text-ink-subtle">
                            <Calendar className="h-3 w-3" />
                            {formatShortDate(goal.target_date)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete ${goal.title}`}
                    disabled={busyId === goal.id}
                    onClick={() => handleDeleteGoal(goal.id)}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-blush/80 hover:text-rose-deep cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {goal.why_it_matters && (
                  <p className="text-xs italic text-ink-muted">
                    {goal.why_it_matters}
                  </p>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-ink-subtle">Progress</span>
                    <span className="font-medium text-ink">{goal.progress}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-champagne">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        goal.completed ? "bg-sage" : "bg-rose"
                      )}
                      style={{ width: `${goal.progress}%` }}
                    />
                  </div>
                </div>

                {/* Milestones */}
                <div className="space-y-2 border-t border-border/70 pt-3">
                  <p className="text-[11px] font-medium tracking-wider text-ink-subtle uppercase">
                    Milestones ({goalMs.filter((m) => m.completed).length}/{goalMs.length})
                  </p>
                  {goalMs.map((ms) => (
                    <div
                      key={ms.id}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <button
                        type="button"
                        disabled={busyId === ms.id}
                        onClick={() => handleToggleMilestone(ms)}
                        className="flex min-w-0 items-center gap-2 text-left cursor-pointer"
                      >
                        <span
                          className={cn(
                            "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                            ms.completed
                              ? "border-sage bg-sage text-surface"
                              : "border-border-strong bg-surface text-transparent"
                          )}
                        >
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </span>
                        <span
                          className={cn(
                            "truncate",
                            ms.completed && "line-through text-ink-subtle"
                          )}
                        >
                          {ms.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label="Delete milestone"
                        disabled={busyId === ms.id}
                        onClick={() => handleDeleteMilestone(ms)}
                        className="text-ink-subtle hover:text-rose-deep cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}

                  <div className="flex gap-2 pt-1">
                    <Input
                      id={`ms-input-${goal.id}`}
                      placeholder="Add milestone..."
                      value={milestoneDrafts[goal.id] ?? ""}
                      onChange={(e) =>
                        setMilestoneDrafts((prev) => ({
                          ...prev,
                          [goal.id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleAddMilestone(goal.id);
                        }
                      }}
                      className="h-8 text-xs"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === `ms-add-${goal.id}`}
                      onClick={() => handleAddMilestone(goal.id)}
                    >
                      Add
                    </Button>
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
