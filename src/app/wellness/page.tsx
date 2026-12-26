"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  Check,
  Droplets,
  Heart,
  Loader2,
  Moon,
  Plus,
  Trash2,
} from "lucide-react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  PageHeader,
  Select,
  Textarea,
} from "@/components/ui";
import { useAuthUser } from "@/hooks/useAuthUser";
import {
  createExerciseLog,
  createWaterLog,
  deleteExerciseLog,
  deleteWaterLog,
  listExerciseLogs,
  listWaterLogs,
  listWellnessLogs,
  updateWaterGoal,
  upsertWellnessLog,
} from "@/lib/queries/wellness";
import { createClient } from "@/lib/supabase/client";
import { getTodayIsoDate } from "@/lib/utils/date";
import {
  formatShortDate,
  formatShortDayLabel,
  getRecentIsoDates,
} from "@/lib/utils/habits";
import {
  computePeriodWellnessSummary,
  sumExerciseForDate,
  sumWaterForDate,
} from "@/lib/utils/wellness";
import {
  BOTTLE_ML,
  bottlesToMl,
  formatBottles,
  mlToBottles,
} from "@/lib/utils/water";
import type { ExerciseLogRow, WaterLogRow, WellnessLogRow } from "@/types";

const emptySubscribe = () => () => { };

const MOOD_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: "Low",
  2: "Gentle",
  3: "Balanced",
  4: "Bright",
  5: "Radiant",
};

export default function WellnessPage() {
  const { user, profile, loading: authLoading, refresh: refreshProfile } =
    useAuthUser();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const todayIso = isClient ? getTodayIsoDate() : "";

  const [selectedDateOverride, setSelectedDateOverride] = useState<string | null>(
    null
  );
  const selectedDate = selectedDateOverride ?? todayIso;

  const [waterLogs, setWaterLogs] = useState<WaterLogRow[]>([]);
  const [exerciseLogs, setExerciseLogs] = useState<ExerciseLogRow[]>([]);
  const [wellnessLogs, setWellnessLogs] = useState<WellnessLogRow[]>([]);

  const [waterGoalDraft, setWaterGoalDraft] = useState<string>("");
  const [customWaterMl, setCustomWaterMl] = useState("");
  const [savingGoal, setSavingGoal] = useState(false);

  // Exercise form
  const [activity, setActivity] = useState("");
  const [duration, setDuration] = useState("30");
  const [intensity, setIntensity] =
    useState<ExerciseLogRow["intensity"]>("moderate");
  const [exNotes, setExNotes] = useState("");
  const [savingExercise, setSavingExercise] = useState(false);

  // Sleep & Notes form
  const [sleepHours, setSleepHours] = useState("");
  const [moodScore, setMoodScore] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [dailyNotes, setDailyNotes] = useState("");
  const [savingWellness, setSavingWellness] = useState(false);
  const [savedWellnessNotice, setSavedWellnessNotice] = useState(false);

  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const waterGoalMl = profile?.water_goal_ml ?? 2000;

  const fetchAll = useCallback(async () => {
    try {
      const supabase = createClient();
      const [wRes, eRes, dRes] = await Promise.all([
        listWaterLogs(supabase),
        listExerciseLogs(supabase),
        listWellnessLogs(supabase),
      ]);
      const error = wRes.error || eRes.error || dRes.error;
      if (error) return { error };
      return {
        error: null,
        waterLogs: wRes.data ?? [],
        exerciseLogs: eRes.data ?? [],
        wellnessLogs: dRes.data ?? [],
      };
    } catch (err) {
      return {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load Health & Wellness.",
      };
    }
  }, []);

  const applyData = useCallback((res: Awaited<ReturnType<typeof fetchAll>>) => {
    if (res.error) {
      setFetchError(res.error);
      return;
    }
    setWaterLogs(res.waterLogs ?? []);
    setExerciseLogs(res.exerciseLogs ?? []);
    setWellnessLogs(res.wellnessLogs ?? []);
    setFetchError(null);
  }, []);

  const handleRetry = useCallback(async () => {
    setLoading(true);
    const res = await fetchAll();
    applyData(res);
    setLoading(false);
  }, [fetchAll, applyData]);

  useEffect(() => {
    let active = true;
    if (authLoading) return;

    if (!user) {
      Promise.resolve().then(() => {
        if (active) setLoading(false);
      });
      return;
    }

    fetchAll().then((res) => {
      if (!active) return;
      applyData(res);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [authLoading, user, fetchAll, applyData]);

  const currentDayWellness = useMemo(
    () => wellnessLogs.find((l) => l.log_date === selectedDate) ?? null,
    [wellnessLogs, selectedDate]
  );

  // Selected day totals
  const dayWaterMl = useMemo(
    () => (selectedDate ? sumWaterForDate(waterLogs, selectedDate) : 0),
    [waterLogs, selectedDate]
  );
  const dayWaterLogs = useMemo(
    () => waterLogs.filter((l) => l.log_date === selectedDate),
    [waterLogs, selectedDate]
  );
  const dayWaterPct = Math.min(100, Math.round((dayWaterMl / waterGoalMl) * 100));

  const dayExerciseLogs = useMemo(
    () => exerciseLogs.filter((l) => l.log_date === selectedDate),
    [exerciseLogs, selectedDate]
  );
  const dayExerciseMinutes = useMemo(
    () => (selectedDate ? sumExerciseForDate(exerciseLogs, selectedDate) : 0),
    [exerciseLogs, selectedDate]
  );

  // Weekly & Monthly summaries
  const weeklySummary = useMemo(
    () =>
      todayIso
        ? computePeriodWellnessSummary(
          waterLogs,
          exerciseLogs,
          wellnessLogs,
          waterGoalMl,
          7,
          todayIso
        )
        : null,
    [waterLogs, exerciseLogs, wellnessLogs, waterGoalMl, todayIso]
  );
  const monthlySummary = useMemo(
    () =>
      todayIso
        ? computePeriodWellnessSummary(
          waterLogs,
          exerciseLogs,
          wellnessLogs,
          waterGoalMl,
          30,
          todayIso
        )
        : null,
    [waterLogs, exerciseLogs, wellnessLogs, waterGoalMl, todayIso]
  );

  const last7WaterChart = useMemo(() => {
    if (!todayIso) return [];
    return getRecentIsoDates(7, todayIso).map((iso) => ({
      day: formatShortDayLabel(iso),
      bottles: mlToBottles(sumWaterForDate(waterLogs, iso)),
    }));
  }, [waterLogs, todayIso]);

  const hasChartData = last7WaterChart.some((d) => d.bottles > 0);

  const handleSaveWaterGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const parsedBottles = Number(waterGoalDraft);
    if (!Number.isFinite(parsedBottles) || parsedBottles < 1 || parsedBottles > 12) {
      setActionError("Please enter a daily goal between 1 and 12 bottles.");
      return;
    }

    setSavingGoal(true);
    setActionError(null);
    try {
      const supabase = createClient();
      const res = await updateWaterGoal(
        supabase,
        user.id,
        bottlesToMl(parsedBottles)
      );
      if (res.error) {
        setActionError(res.error);
      } else {
        setWaterGoalDraft("");
        await refreshProfile();
      }
    } finally {
      setSavingGoal(false);
    }
  };

  const handleAddWater = async (amountMl: number) => {
    if (!user || !selectedDate || amountMl <= 0) return;
    setActionError(null);
    setBusyId(`water-add-${amountMl}`);
    try {
      const supabase = createClient();
      const res = await createWaterLog(supabase, {
        user_id: user.id,
        log_date: selectedDate,
        amount_ml: amountMl,
      });
      if (res.error || !res.data) {
        setActionError(res.error ?? "Could not log water.");
        return;
      }
      setWaterLogs((prev) => [res.data!, ...prev]);
      setCustomWaterMl("");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteWater = async (id: string) => {
    setBusyId(id);
    try {
      const supabase = createClient();
      const res = await deleteWaterLog(supabase, id);
      if (!res.error) {
        setWaterLogs((prev) => prev.filter((l) => l.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleAddExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedDate || !activity.trim()) return;
    const mins = Number(duration);
    if (!Number.isFinite(mins) || mins < 1 || mins > 600) {
      setActionError("Duration must be between 1 and 600 minutes.");
      return;
    }

    setSavingExercise(true);
    setActionError(null);
    try {
      const supabase = createClient();
      const res = await createExerciseLog(supabase, {
        user_id: user.id,
        log_date: selectedDate,
        activity: activity.trim(),
        duration_minutes: Math.round(mins),
        intensity,
        notes: exNotes.trim() || null,
      });
      if (res.error || !res.data) {
        setActionError(res.error ?? "Could not log movement.");
        return;
      }
      setExerciseLogs((prev) => [res.data!, ...prev]);
      setActivity("");
      setExNotes("");
    } finally {
      setSavingExercise(false);
    }
  };

  const handleDeleteExercise = async (id: string) => {
    setBusyId(id);
    try {
      const supabase = createClient();
      const res = await deleteExerciseLog(supabase, id);
      if (!res.error) {
        setExerciseLogs((prev) => prev.filter((l) => l.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveWellness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedDate) return;
    const hrs = sleepHours
      ? Number(sleepHours)
      : Number(currentDayWellness?.sleep_hours ?? 0);
    if (Number.isNaN(hrs) || hrs < 0 || hrs > 24) {
      setActionError("Sleep duration must be between 0 and 24 hours.");
      return;
    }

    setSavingWellness(true);
    setSavedWellnessNotice(false);
    setActionError(null);
    try {
      const supabase = createClient();
      const res = await upsertWellnessLog(supabase, {
        user_id: user.id,
        log_date: selectedDate,
        sleep_hours: Math.round(hrs * 10) / 10,
        mood_score: moodScore,
        notes:
          dailyNotes.trim() ||
          currentDayWellness?.notes ||
          null,
      });
      if (res.error || !res.data) {
        setActionError(res.error ?? "Could not save daily note.");
        return;
      }
      setWellnessLogs((prev) => {
        const exists = prev.some((l) => l.log_date === selectedDate);
        if (exists) {
          return prev.map((l) => (l.log_date === selectedDate ? res.data! : l));
        }
        return [res.data!, ...prev].sort((a, b) =>
          b.log_date.localeCompare(a.log_date)
        );
      });
      setSleepHours("");
      setDailyNotes("");
      setSavedWellnessNotice(true);
      setTimeout(() => setSavedWellnessNotice(false), 2500);
    } finally {
      setSavingWellness(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Wellness & Rituals"
        title="Health & Wellness"
        description="A gentle space to track hydration, sleep, movement, and daily energy at your own pace."
        action={
          <div className="flex items-end gap-2">
            <Input
              id="wellness-date"
              type="date"
              label="Viewing Date"
              max={todayIso}
              value={selectedDate}
              onChange={(e) => setSelectedDateOverride(e.target.value || null)}
              className="h-9"
            />
            {selectedDate && selectedDate !== todayIso && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedDateOverride(null)}
              >
                Today
              </Button>
            )}
          </div>
        }
      />

      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-xl border border-rose/30 bg-blush/70 px-4 py-3 text-sm text-rose-deep"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {authLoading || loading ? (
        <LoadingState message="Loading your wellness sanctuary..." />
      ) : fetchError ? (
        <ErrorState
          title="Could not load Health & Wellness"
          message={
            fetchError.includes("exercise_logs") ||
              fetchError.includes("water_goal_ml")
              ? `${fetchError} — Please run migration 20261225000007_wellness_extensions.sql in Supabase SQL Editor.`
              : fetchError
          }
          onRetry={handleRetry}
        />
      ) : (
        <>
          {/* 1. Weekly & Monthly Summaries */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card tone="blush">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium tracking-wider text-rose-deep uppercase">
                  Hydration ({selectedDate === todayIso ? "Today" : formatShortDate(selectedDate)})
                </p>
                <Droplets className="h-4 w-4 text-rose-deep" />
              </div>
              <p className="mt-2 font-display text-3xl font-semibold text-ink">
                {formatBottles(dayWaterMl)}{" "}
                <span className="text-base font-normal text-ink-muted">
                  / {formatBottles(waterGoalMl)} bottles
                </span>
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface/80">
                <div
                  className="h-full rounded-full bg-rose transition-all duration-300"
                  style={{ width: `${dayWaterPct}%` }}
                />
              </div>
            </Card>

            <Card tone="surface">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                  7-Day Avg Water
                </p>
                <Droplets className="h-4 w-4 text-ink-subtle" />
              </div>
              <p className="mt-2 font-display text-3xl font-semibold text-ink">
                {formatBottles(weeklySummary?.avgWaterMl ?? 0)} bottles
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Goal met {weeklySummary?.waterGoalDaysMet ?? 0}/7 days
              </p>
            </Card>

            <Card tone="lavender">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                  Avg Sleep (7d / 30d)
                </p>
                <Moon className="h-4 w-4 text-ink-subtle" />
              </div>
              <p className="mt-2 font-display text-3xl font-semibold text-ink">
                {weeklySummary?.avgSleepHours ?? "—"}
                <span className="text-base font-normal text-ink-muted"> hrs</span>
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                30d avg: {monthlySummary?.avgSleepHours ?? "—"} hrs
              </p>
            </Card>

            <Card tone="champagne">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                  Movement (7d / 30d)
                </p>
                <Heart className="h-4 w-4 text-rose-deep" />
              </div>
              <p className="mt-2 font-display text-3xl font-semibold text-ink">
                {weeklySummary?.totalExerciseMinutes ?? 0}
                <span className="text-base font-normal text-ink-muted"> min</span>
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                30d: {monthlySummary?.totalExerciseMinutes ?? 0} min ·{" "}
                {monthlySummary?.activeDays ?? 0} active days
              </p>
            </Card>
          </section>

          {/* 2. Hydration Controls + Sleep & Daily Notes */}
          <section className="grid gap-6 lg:grid-cols-12">
            {/* Water Intake Card */}
            <Card tone="surface" className="lg:col-span-6 space-y-4">
              <CardHeader className="mb-0">
                <CardTitle>Daily Water Bottles</CardTitle>
                <CardDescription>
                  Track by simple bottles — no need to count milliliters.
                </CardDescription>
              </CardHeader>

              <div className="flex flex-wrap gap-2">
                {[
                  { label: "+ ½ Bottle", ml: BOTTLE_ML / 2 },
                  { label: "+ 1 Bottle", ml: BOTTLE_ML },
                  { label: "+ 2 Bottles", ml: BOTTLE_ML * 2 },
                ].map((opt) => (
                  <Button
                    key={opt.label}
                    variant={opt.ml === BOTTLE_ML ? "primary" : "secondary"}
                    size="sm"
                    disabled={busyId === `water-add-${opt.ml}`}
                    onClick={() => handleAddWater(opt.ml)}
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>

              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Input
                    id="custom-water"
                    type="number"
                    step="0.5"
                    min={0.5}
                    max={10}
                    label="Custom bottles"
                    placeholder="e.g., 1.5"
                    value={customWaterMl}
                    onChange={(e) => setCustomWaterMl(e.target.value)}
                  />
                </div>
                <Button
                  size="md"
                  disabled={!customWaterMl || Number(customWaterMl) <= 0}
                  onClick={() =>
                    handleAddWater(bottlesToMl(Number(customWaterMl)))
                  }
                >
                  Log
                </Button>
              </div>

              <form
                onSubmit={handleSaveWaterGoal}
                className="flex items-end gap-2 border-t border-white/70 pt-3"
              >
                <div className="flex-1">
                  <Input
                    id="water-goal-input"
                    type="number"
                    step="0.5"
                    min={1}
                    max={12}
                    label={`Daily Goal (current: ${formatBottles(waterGoalMl)} bottles)`}
                    placeholder={formatBottles(waterGoalMl)}
                    value={waterGoalDraft}
                    onChange={(e) => setWaterGoalDraft(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  variant="secondary"
                  size="md"
                  disabled={savingGoal || !waterGoalDraft}
                >
                  {savingGoal ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Update Goal"
                  )}
                </Button>
              </form>

              {dayWaterLogs.length > 0 && (
                <div className="space-y-1.5 border-t border-white/70 pt-3">
                  <p className="text-[11px] font-medium tracking-wider text-ink-subtle uppercase">
                    Logged Entries ({dayWaterLogs.length})
                  </p>
                  <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                    {dayWaterLogs.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between rounded-xl bg-white/55 px-3 py-1.5 text-xs"
                      >
                        <span className="font-medium text-ink">
                          {formatBottles(entry.amount_ml)}{" "}
                          {mlToBottles(entry.amount_ml) === 1
                            ? "bottle"
                            : "bottles"}
                        </span>
                        <button
                          type="button"
                          aria-label="Delete water entry"
                          disabled={busyId === entry.id}
                          onClick={() => handleDeleteWater(entry.id)}
                          className="text-ink-subtle hover:text-rose-deep cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            {/* Sleep & Daily Wellness Notes */}
            <Card tone="champagne" className="lg:col-span-6 space-y-4">
              <CardHeader className="mb-0">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Sleep &amp; Daily Check-In</CardTitle>
                    <CardDescription>
                      {currentDayWellness
                        ? `Saved: ${currentDayWellness.sleep_hours} hrs sleep · Mood: ${MOOD_LABELS[currentDayWellness.mood_score]}`
                        : "How did you rest and feel today?"}
                    </CardDescription>
                  </div>
                  {savedWellnessNotice && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-sage">
                      <Check className="h-3.5 w-3.5" />
                      Saved
                    </span>
                  )}
                </div>
              </CardHeader>

              <form onSubmit={handleSaveWellness} className="space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    id="sleep-hours"
                    type="number"
                    step="0.5"
                    min={0}
                    max={24}
                    label="Sleep Duration (hours)"
                    placeholder={
                      currentDayWellness
                        ? String(currentDayWellness.sleep_hours)
                        : "e.g., 7.5"
                    }
                    value={sleepHours}
                    onChange={(e) => setSleepHours(e.target.value)}
                  />
                  <Select
                    id="wellness-mood"
                    label="Overall Energy / Mood"
                    value={String(moodScore)}
                    onChange={(e) =>
                      setMoodScore(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)
                    }
                  >
                    <option value="1">1 · Low</option>
                    <option value="2">2 · Gentle</option>
                    <option value="3">3 · Balanced</option>
                    <option value="4">4 · Bright</option>
                    <option value="5">5 · Radiant</option>
                  </Select>
                </div>

                <Textarea
                  id="wellness-notes"
                  label="Daily Wellness Note"
                  placeholder={
                    currentDayWellness?.notes ||
                    "How is your body feeling today? Any small wins or rest reminders..."
                  }
                  value={dailyNotes}
                  onChange={(e) => setDailyNotes(e.target.value)}
                  className="min-h-[96px]"
                />

                <Button type="submit" size="sm" disabled={savingWellness}>
                  {savingWellness ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save Check-In</span>
                  )}
                </Button>
              </form>
            </Card>
          </section>

          {/* 3. Exercise / Movement Activity Logs */}
          <Card tone="surface">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Movement &amp; Exercise Logs</CardTitle>
                  <CardDescription>
                    Total for {formatShortDate(selectedDate)}:{" "}
                    <span className="font-medium text-ink">
                      {dayExerciseMinutes} min
                    </span>
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={handleAddExercise}
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end"
              >
                <Input
                  id="ex-activity"
                  label="Activity"
                  placeholder="e.g., Morning walk, Pilates"
                  value={activity}
                  onChange={(e) => setActivity(e.target.value)}
                  required
                />
                <Input
                  id="ex-duration"
                  type="number"
                  min={1}
                  max={600}
                  label="Duration (min)"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                />
                <Select
                  id="ex-intensity"
                  label="Intensity"
                  value={intensity}
                  onChange={(e) =>
                    setIntensity(e.target.value as ExerciseLogRow["intensity"])
                  }
                >
                  <option value="gentle">Gentle</option>
                  <option value="moderate">Moderate</option>
                  <option value="vigorous">Vigorous</option>
                </Select>
                <Input
                  id="ex-notes"
                  label="Notes (opt.)"
                  placeholder="How did it feel?"
                  value={exNotes}
                  onChange={(e) => setExNotes(e.target.value)}
                />
                <Button type="submit" size="md" disabled={savingExercise}>
                  {savingExercise ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      <span>Log</span>
                    </>
                  )}
                </Button>
              </form>

              {dayExerciseLogs.length === 0 ? (
                <EmptyState
                  title="No movement logged for this day"
                  description="A gentle stretch, walk, or workout — every mindful minute counts."
                />
              ) : (
                <div className="divide-y divide-border/70">
                  {dayExerciseLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                    >
                      <div>
                        <p className="font-medium text-ink">{log.activity}</p>
                        <p className="text-xs text-ink-muted">
                          {log.duration_minutes} min
                          {log.notes ? ` · ${log.notes}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          tone={
                            log.intensity === "vigorous"
                              ? "rose"
                              : log.intensity === "moderate"
                                ? "lavender"
                                : "sage"
                          }
                          className="capitalize"
                        >
                          {log.intensity}
                        </Badge>
                        <button
                          type="button"
                          aria-label="Delete exercise log"
                          disabled={busyId === log.id}
                          onClick={() => handleDeleteExercise(log.id)}
                          className="text-ink-subtle hover:text-rose-deep cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 4. 7-Day Hydration Chart (only when real data exists) */}
          {hasChartData && (
            <Card tone="surface">
              <CardHeader>
                <CardTitle>7-Day Hydration Trend</CardTitle>
                <CardDescription>
                  Daily bottles logged (goal: {formatBottles(waterGoalMl)} bottles).
                </CardDescription>
              </CardHeader>
              <CardContent className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={last7WaterChart}
                    margin={{ top: 8, right: 12, left: -10, bottom: 0 }}
                  >
                    <XAxis
                      dataKey="day"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#725660", fontSize: 12 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#9D808B", fontSize: 11 }}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(255,255,255,0.45)" }}
                      contentStyle={{
                        backgroundColor: "rgba(255,255,255,0.88)",
                        border: "1px solid rgba(255,255,255,0.9)",
                        borderRadius: "16px",
                        fontSize: "12px",
                        color: "#38252B",
                        backdropFilter: "blur(12px)",
                      }}
                    />
                    <Bar
                      dataKey="bottles"
                      name="Bottles"
                      fill="#D97C98"
                      radius={[10, 10, 0, 0]}
                      maxBarSize={42}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* 5. Recent Wellness History */}
          {wellnessLogs.length > 0 && (
            <Card tone="surface">
              <CardHeader>
                <CardTitle>Recent Wellness History</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border/70">
                {wellnessLogs.slice(0, 14).map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-ink">
                        {formatShortDate(log.log_date)}
                      </p>
                      {log.notes && (
                        <p className="truncate text-xs text-ink-muted">
                          {log.notes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <Badge tone="lavender">{log.sleep_hours} hrs sleep</Badge>
                      <Badge tone="neutral">
                        {MOOD_LABELS[log.mood_score]}
                      </Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <p className="text-center text-[11px] text-ink-subtle">
            Becoming Her — 2027 supports gentle personal self-tracking only and does not provide medical advice or diagnosis.
          </p>
        </>
      )}
    </div>
  );
}
