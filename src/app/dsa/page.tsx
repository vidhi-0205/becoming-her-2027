"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  CalendarClock,
  ExternalLink,
  Flame,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { ActivityHeatmap } from "@/components/dsa/ActivityHeatmap";
import { ContestSection } from "@/components/dsa/ContestSection";
import { DsaCharts } from "@/components/dsa/DsaCharts";
import { ProblemForm, type ProblemFormValues } from "@/components/dsa/ProblemForm";
import { StriverChecklist } from "@/components/dsa/StriverChecklist";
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
} from "@/components/ui";
import { useAuthUser } from "@/hooks/useAuthUser";
import {
  DEFAULT_DSA_TOPICS,
  DSA_PLATFORMS,
  type StriverSheetItem,
} from "@/lib/constants/striverA2z";
import {
  createDsaContest,
  createDsaProblem,
  createDsaRevision,
  deleteDsaContest,
  deleteDsaProblem,
  deleteDsaRevision,
  listDsaContests,
  listDsaProblems,
  listDsaRevisions,
  updateDsaProblem,
  type DsaContestInsertInput,
} from "@/lib/queries/dsa";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { getTodayIsoDate } from "@/lib/utils/date";
import {
  buildActivityHeatmap,
  computeDifficultyStats,
  computeDsaStreaks,
  computeTopicProgress,
  getActivityCountByDate,
  getUpcomingRevisions,
} from "@/lib/utils/dsa";
import { addDaysIso, formatShortDate } from "@/lib/utils/habits";
import type { DsaContestRow, DsaProblemRow, DsaRevisionRow } from "@/types";

type DsaTab = "overview" | "problems" | "striver" | "revisions" | "contests";

const emptySubscribe = () => () => {};

const DIFF_BADGE: Record<DsaProblemRow["difficulty"], "sage" | "rose" | "lavender"> = {
  easy: "sage",
  medium: "rose",
  hard: "lavender",
};

const STATUS_BADGE: Record<
  DsaProblemRow["status"],
  "sage" | "rose" | "champagne" | "neutral"
> = {
  solved: "sage",
  review: "rose",
  attempted: "champagne",
  unsolved: "neutral",
};

export default function DsaPage() {
  const { user, loading: authLoading } = useAuthUser();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const todayIso = isClient ? getTodayIsoDate() : "";

  const [activeTab, setActiveTab] = useState<DsaTab>("overview");
  const [problems, setProblems] = useState<DsaProblemRow[]>([]);
  const [revisions, setRevisions] = useState<DsaRevisionRow[]>([]);
  const [contests, setContests] = useState<DsaContestRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [showProblemForm, setShowProblemForm] = useState(false);
  const [editingProblem, setEditingProblem] = useState<DsaProblemRow | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Quick revision logging
  const [reviseTargetId, setReviseTargetId] = useState<string | null>(null);
  const [nextReviewDate, setNextReviewDate] = useState("");
  const [reviseConfidence, setReviseConfidence] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [reviseNotes, setReviseNotes] = useState("");

  // Problem filters
  const [topicFilter, setTopicFilter] = useState("all");
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const fetchAll = useCallback(async () => {
    try {
      const supabase = createClient();
      const [probRes, revRes, contestRes] = await Promise.all([
        listDsaProblems(supabase),
        listDsaRevisions(supabase),
        listDsaContests(supabase),
      ]);
      const error = probRes.error || revRes.error || contestRes.error;
      if (error) {
        return { problems: [], revisions: [], contests: [], error };
      }
      return {
        problems: probRes.data ?? [],
        revisions: revRes.data ?? [],
        contests: contestRes.data ?? [],
        error: null,
      };
    } catch (err) {
      return {
        problems: [],
        revisions: [],
        contests: [],
        error: err instanceof Error ? err.message : "Failed to load DSA HQ.",
      };
    }
  }, []);

  const handleRetry = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    const res = await fetchAll();
    setProblems(res.problems);
    setRevisions(res.revisions);
    setContests(res.contests);
    setFetchError(res.error);
    setLoading(false);
  }, [fetchAll]);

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
      setProblems(res.problems);
      setRevisions(res.revisions);
      setContests(res.contests);
      setFetchError(res.error);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [authLoading, user, fetchAll]);

  // Derived analytics strictly from real DB records
  const difficultyStats = useMemo(
    () => computeDifficultyStats(problems),
    [problems]
  );
  const topicStats = useMemo(() => computeTopicProgress(problems), [problems]);
  const activityByDate = useMemo(
    () => getActivityCountByDate(problems, revisions),
    [problems, revisions]
  );
  const streakStats = useMemo(
    () =>
      todayIso
        ? computeDsaStreaks(activityByDate, todayIso)
        : { currentStreak: 0, longestStreak: 0, solvedToday: 0 },
    [activityByDate, todayIso]
  );
  const heatmapCells = useMemo(
    () => (todayIso ? buildActivityHeatmap(activityByDate, 90, todayIso) : []),
    [activityByDate, todayIso]
  );
  const upcomingRevisions = useMemo(
    () =>
      todayIso ? getUpcomingRevisions(revisions, problems, todayIso) : [],
    [revisions, problems, todayIso]
  );
  const dueRevisionCount = upcomingRevisions.filter(
    (r) => r.isDueOrOverdue
  ).length;

  const filteredProblems = useMemo(() => {
    return problems.filter((p) => {
      if (topicFilter !== "all" && p.topic !== topicFilter) return false;
      if (difficultyFilter !== "all" && p.difficulty !== difficultyFilter) {
        return false;
      }
      if (platformFilter !== "all" && p.platform !== platformFilter) {
        return false;
      }
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      return true;
    });
  }, [problems, topicFilter, difficultyFilter, platformFilter, statusFilter]);

  const handleCreateProblem = async (values: ProblemFormValues) => {
    if (!user) return;
    setSubmitting(true);
    setActionError(null);
    try {
      const supabase = createClient();
      const res = await createDsaProblem(supabase, {
        user_id: user.id,
        title: values.title,
        platform: values.platform,
        topic: values.topic,
        difficulty: values.difficulty,
        status: values.status,
        solved_date: values.solved_date || null,
        problem_url: values.problem_url || null,
        solution_url: values.solution_url || null,
        notes: values.notes || null,
        is_striver_a2z: values.is_striver_a2z,
        striver_step: values.striver_step || null,
      });
      if (res.error) {
        setActionError(res.error);
      } else if (res.data) {
        setProblems((prev) => [res.data!, ...prev]);
        setShowProblemForm(false);
        setActiveTab("problems");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateProblem = async (values: ProblemFormValues) => {
    if (!editingProblem) return;
    setSubmitting(true);
    setActionError(null);
    try {
      const supabase = createClient();
      const res = await updateDsaProblem(supabase, editingProblem.id, {
        title: values.title,
        platform: values.platform,
        topic: values.topic,
        difficulty: values.difficulty,
        status: values.status,
        solved_date: values.solved_date || null,
        problem_url: values.problem_url || null,
        solution_url: values.solution_url || null,
        notes: values.notes || null,
        is_striver_a2z: values.is_striver_a2z,
        striver_step: values.striver_step || null,
      });
      if (res.error) {
        setActionError(res.error);
      } else if (res.data) {
        setProblems((prev) =>
          prev.map((p) => (p.id === editingProblem.id ? res.data! : p))
        );
        setEditingProblem(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProblem = async (problemId: string) => {
    setBusyKey(`del-p-${problemId}`);
    setActionError(null);
    try {
      const supabase = createClient();
      const res = await deleteDsaProblem(supabase, problemId);
      if (res.error) {
        setActionError(res.error);
      } else {
        setProblems((prev) => prev.filter((p) => p.id !== problemId));
        setRevisions((prev) => prev.filter((r) => r.problem_id !== problemId));
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleStriver = async (
    item: StriverSheetItem,
    existing: DsaProblemRow | null
  ) => {
    if (!user) return;
    const key = `striver:${item.title}`;
    setBusyKey(key);
    setActionError(null);

    try {
      const supabase = createClient();
      if (!existing) {
        const res = await createDsaProblem(supabase, {
          user_id: user.id,
          title: item.title,
          platform: item.platform,
          topic: item.topic,
          difficulty: item.difficulty,
          status: "solved",
          solved_date: todayIso || getTodayIsoDate(),
          is_striver_a2z: true,
          striver_step: item.step,
        });
        if (res.error) setActionError(res.error);
        else if (res.data) setProblems((prev) => [res.data!, ...prev]);
      } else {
        const nextStatus = existing.status === "solved" ? "unsolved" : "solved";
        const res = await updateDsaProblem(supabase, existing.id, {
          status: nextStatus,
          solved_date:
            nextStatus === "solved" ? todayIso || getTodayIsoDate() : null,
          is_striver_a2z: true,
          striver_step: item.step,
        });
        if (res.error) setActionError(res.error);
        else if (res.data) {
          setProblems((prev) =>
            prev.map((p) => (p.id === existing.id ? res.data! : p))
          );
        }
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleLogRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !reviseTargetId) return;

    setBusyKey(`revise-${reviseTargetId}`);
    setActionError(null);
    try {
      const supabase = createClient();
      const res = await createDsaRevision(supabase, {
        user_id: user.id,
        problem_id: reviseTargetId,
        next_review_date: nextReviewDate || null,
        confidence_after: reviseConfidence,
        notes: reviseNotes.trim() || null,
      });
      if (res.error) {
        setActionError(res.error);
      } else if (res.data) {
        setRevisions((prev) => [res.data!, ...prev]);
        setReviseTargetId(null);
        setNextReviewDate("");
        setReviseNotes("");
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteRevision = async (revisionId: string) => {
    setBusyKey(`del-rev-${revisionId}`);
    setActionError(null);
    try {
      const supabase = createClient();
      const res = await deleteDsaRevision(supabase, revisionId);
      if (res.error) setActionError(res.error);
      else setRevisions((prev) => prev.filter((r) => r.id !== revisionId));
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddContest = async (payload: DsaContestInsertInput) => {
    if (!user) return false;
    setActionError(null);
    const supabase = createClient();
    const res = await createDsaContest(supabase, {
      ...payload,
      user_id: user.id,
    });
    if (res.error) {
      setActionError(res.error);
      return false;
    }
    if (res.data) {
      setContests((prev) => [res.data!, ...prev]);
    }
    return true;
  };

  const handleDeleteContest = async (contestId: string) => {
    setBusyKey(`contest-del-${contestId}`);
    setActionError(null);
    try {
      const supabase = createClient();
      const res = await deleteDsaContest(supabase, contestId);
      if (res.error) setActionError(res.error);
      else setContests((prev) => prev.filter((c) => c.id !== contestId));
    } finally {
      setBusyKey(null);
    }
  };

  const openQuickRevise = (problemId: string) => {
    setReviseTargetId(problemId);
    setReviseConfidence(3);
    setReviseNotes("");
    setNextReviewDate(
      todayIso ? addDaysIso(todayIso, 3) : ""
    );
  };

  const tabs: Array<{ id: DsaTab; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "problems", label: `Problems (${problems.length})` },
    { id: "striver", label: "Striver A2Z" },
    {
      id: "revisions",
      label:
        dueRevisionCount > 0 ? `Revisions (${dueRevisionCount} due)` : "Revisions",
    },
    { id: "contests", label: `Contests (${contests.length})` },
  ];

  const problemTitleMap = useMemo(
    () => new Map(problems.map((p) => [p.id, p.title])),
    [problems]
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Career & Study"
        title="DSA & LeetCode HQ"
        description="Track daily solved problems, Striver A2Z progress, spaced-repetition revisions, streaks, and contests — powered by your real Supabase records."
        action={
          <Button
            onClick={() => {
              setEditingProblem(null);
              setActionError(null);
              setShowProblemForm((prev) => !prev);
            }}
          >
            {showProblemForm ? (
              <>
                <X className="h-4 w-4" />
                <span>Close Form</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                <span>Log Problem</span>
              </>
            )}
          </Button>
        }
      />

      {actionError && !showProblemForm && !editingProblem && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-xl border border-rose/30 bg-blush/70 px-4 py-3 text-sm text-rose-deep"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs font-medium underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {showProblemForm && (
        <Card tone="champagne">
          <CardHeader>
            <CardTitle>Log a DSA Problem</CardTitle>
            <CardDescription>
              Saved directly to Supabase with platform, difficulty, topic, and links.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ProblemForm
              defaultDate={todayIso}
              submitting={submitting}
              errorMessage={actionError}
              onSubmit={handleCreateProblem}
              onCancel={() => {
                setShowProblemForm(false);
                setActionError(null);
              }}
            />
          </CardContent>
        </Card>
      )}

      {authLoading || loading ? (
        <LoadingState message="Loading your DSA & LeetCode HQ..." />
      ) : fetchError ? (
        <ErrorState
          title="Could not load DSA data"
          message={
            fetchError.includes("dsa_contests") ||
            fetchError.includes("solved_date") ||
            fetchError.includes("platform")
              ? `${fetchError} — Please run migration 20261224000004_dsa_hq_extensions.sql in Supabase SQL Editor.`
              : fetchError
          }
          onRetry={handleRetry}
        />
      ) : (
        <>
          {/* KPI Summary Row */}
          <section aria-label="DSA Summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                Total Solved
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-ink">
                {difficultyStats.totalSolved}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {difficultyStats.easy}E · {difficultyStats.medium}M ·{" "}
                {difficultyStats.hard}H
              </p>
            </Card>

            <Card>
              <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                Current Streak
              </p>
              <p className="mt-2 inline-flex items-center gap-1.5 font-display text-3xl font-semibold text-ink">
                <Flame className="h-5 w-5 text-rose-deep" />
                {streakStats.currentStreak}d
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Longest: {streakStats.longestStreak}d
              </p>
            </Card>

            <Card>
              <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                Activity Today
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-ink">
                {streakStats.solvedToday}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Problems solved or revised
              </p>
            </Card>

            <Card>
              <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                Due Revisions
              </p>
              <p className="mt-2 inline-flex items-center gap-1.5 font-display text-3xl font-semibold text-ink">
                <CalendarClock className="h-5 w-5 text-rose-deep" />
                {dueRevisionCount}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {upcomingRevisions.length} total scheduled
              </p>
            </Card>
          </section>

          {/* Navigation Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-border pb-3">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "rounded-xl px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer",
                  activeTab === tab.id
                    ? "bg-blush/80 text-ink shadow-[var(--shadow-card)]"
                    : "text-ink-muted hover:bg-champagne/50 hover:text-ink"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* TAB 1: Overview */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              <ActivityHeatmap cells={heatmapCells} />

              {difficultyStats.totalSolved > 0 || topicStats.length > 0 ? (
                <DsaCharts
                  difficultyStats={difficultyStats}
                  topicStats={topicStats}
                />
              ) : (
                <EmptyState
                  title="Charts appear as you solve problems"
                  description="Log your first solved problem or check off an item from the Striver A2Z sheet to unlock real difficulty and topic visualizations."
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button size="sm" onClick={() => setShowProblemForm(true)}>
                        <Plus className="h-4 w-4" />
                        <span>Log First Problem</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setActiveTab("striver")}
                      >
                        Open Striver A2Z
                      </Button>
                    </div>
                  }
                />
              )}

              {/* Topic-wise progress list */}
              {topicStats.length > 0 && (
                <Card tone="surface">
                  <CardHeader>
                    <CardTitle>Topic-Wise Progress</CardTitle>
                    <CardDescription>
                      Solved vs. total logged problems in each topic.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {topicStats.map((t) => (
                      <div key={t.topic} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-ink">{t.topic}</span>
                          <span className="text-ink-muted">
                            {t.solved}/{t.total} ({t.percentage}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-champagne">
                          <div
                            className="h-full rounded-full bg-rose transition-all duration-300"
                            style={{ width: `${t.percentage}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Upcoming Revision Reminders */}
              {upcomingRevisions.length > 0 && (
                <Card tone="champagne">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle>Upcoming Revision Reminders</CardTitle>
                        <CardDescription>
                          Spaced-repetition reviews scheduled from your problem log.
                        </CardDescription>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setActiveTab("revisions")}
                      >
                        Manage
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {upcomingRevisions.slice(0, 6).map((item) => (
                      <div
                        key={item.revision.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface/90 p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink">
                            {item.problemTitle}
                          </p>
                          <p className="text-xs text-ink-muted">
                            {item.revision.next_review_date
                              ? formatShortDate(item.revision.next_review_date)
                              : "—"}
                          </p>
                        </div>
                        <Badge tone={item.isDueOrOverdue ? "rose" : "lavender"}>
                          {item.isDueOrOverdue ? "Due" : item.difficulty}
                        </Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* TAB 2: Problem Log */}
          {activeTab === "problems" && (
            <div className="space-y-4">
              <Card tone="surface" className="p-4 sm:p-5">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Select
                    id="dsa-filter-topic"
                    label="Topic"
                    value={topicFilter}
                    onChange={(e) => setTopicFilter(e.target.value)}
                  >
                    <option value="all">All Topics</option>
                    {DEFAULT_DSA_TOPICS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </Select>
                  <Select
                    id="dsa-filter-diff"
                    label="Difficulty"
                    value={difficultyFilter}
                    onChange={(e) => setDifficultyFilter(e.target.value)}
                  >
                    <option value="all">All Difficulties</option>
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </Select>
                  <Select
                    id="dsa-filter-platform"
                    label="Platform"
                    value={platformFilter}
                    onChange={(e) => setPlatformFilter(e.target.value)}
                  >
                    <option value="all">All Platforms</option>
                    {DSA_PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </Select>
                  <Select
                    id="dsa-filter-status"
                    label="Status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">All Statuses</option>
                    <option value="solved">Solved</option>
                    <option value="review">Needs Review</option>
                    <option value="attempted">Attempted</option>
                    <option value="unsolved">Unsolved</option>
                  </Select>
                </div>
              </Card>

              {reviseTargetId && (
                <Card tone="champagne">
                  <CardHeader>
                    <CardTitle className="text-lg">
                      Log Revision ·{" "}
                      {problemTitleMap.get(reviseTargetId) ?? "Problem"}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form
                      onSubmit={handleLogRevision}
                      className="grid gap-3 sm:grid-cols-4 items-end"
                    >
                      <Input
                        id="rev-next-date"
                        type="date"
                        label="Next Review Date"
                        value={nextReviewDate}
                        onChange={(e) => setNextReviewDate(e.target.value)}
                      />
                      <Select
                        id="rev-confidence"
                        label="Confidence (1–5)"
                        value={String(reviseConfidence)}
                        onChange={(e) =>
                          setReviseConfidence(
                            Number(e.target.value) as 1 | 2 | 3 | 4 | 5
                          )
                        }
                      >
                        <option value="1">1 · Need full revisit</option>
                        <option value="2">2 · Shaky</option>
                        <option value="3">3 · Okay</option>
                        <option value="4">4 · Confident</option>
                        <option value="5">5 · Mastered</option>
                      </Select>
                      <Input
                        id="rev-notes"
                        label="Revision Note"
                        placeholder="Optional takeaway"
                        value={reviseNotes}
                        onChange={(e) => setReviseNotes(e.target.value)}
                      />
                      <div className="flex gap-2">
                        <Button type="submit" size="sm">
                          Save
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setReviseTargetId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              )}

              {problems.length === 0 ? (
                <EmptyState
                  title="No problems logged yet"
                  description="Start logging your daily LeetCode or GFG problems to build streaks and track mastery."
                  action={
                    <Button size="sm" onClick={() => setShowProblemForm(true)}>
                      <Plus className="h-4 w-4" />
                      <span>Log First Problem</span>
                    </Button>
                  }
                />
              ) : filteredProblems.length === 0 ? (
                <EmptyState
                  title="No problems match your filters"
                  description="Try clearing one of the filters to see more problems."
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setTopicFilter("all");
                        setDifficultyFilter("all");
                        setPlatformFilter("all");
                        setStatusFilter("all");
                      }}
                    >
                      Reset Filters
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-3">
                  {filteredProblems.map((p) => {
                    const isEditing = editingProblem?.id === p.id;
                    return (
                      <Card
                        key={p.id}
                        tone={isEditing ? "champagne" : "surface"}
                        className="p-4 sm:p-5"
                      >
                        {isEditing ? (
                          <ProblemForm
                            initialProblem={p}
                            defaultDate={todayIso}
                            submitting={submitting}
                            errorMessage={actionError}
                            onSubmit={handleUpdateProblem}
                            onCancel={() => setEditingProblem(null)}
                          />
                        ) : (
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-medium text-ink">
                                  {p.title}
                                </h3>
                                <Badge tone={DIFF_BADGE[p.difficulty]}>
                                  {p.difficulty}
                                </Badge>
                                <Badge tone={STATUS_BADGE[p.status]}>
                                  {p.status}
                                </Badge>
                                {p.is_striver_a2z && (
                                  <Badge tone="champagne">Striver A2Z</Badge>
                                )}
                              </div>
                              <p className="text-xs text-ink-muted">
                                {p.platform} · {p.topic}
                                {p.solved_date
                                  ? ` · Solved ${formatShortDate(p.solved_date)}`
                                  : ""}
                              </p>
                              {p.notes && (
                                <p className="text-sm text-ink-muted">{p.notes}</p>
                              )}
                              {(p.problem_url || p.solution_url) && (
                                <div className="flex flex-wrap gap-3 pt-1 text-xs">
                                  {p.problem_url && (
                                    <a
                                      href={p.problem_url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 text-rose-deep hover:underline"
                                    >
                                      Problem <ExternalLink className="h-3 w-3" />
                                    </a>
                                  )}
                                  {p.solution_url && (
                                    <a
                                      href={p.solution_url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 text-ink-muted hover:text-rose-deep hover:underline"
                                    >
                                      Solution <ExternalLink className="h-3 w-3" />
                                    </a>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                title="Log Revision"
                                aria-label={`Log revision for ${p.title}`}
                                onClick={() => openQuickRevise(p.id)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-lavender-soft hover:text-ink cursor-pointer"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Edit ${p.title}`}
                                onClick={() => {
                                  setShowProblemForm(false);
                                  setEditingProblem(p);
                                }}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-champagne/60 hover:text-ink cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${p.title}`}
                                disabled={busyKey === `del-p-${p.id}`}
                                onClick={() => handleDeleteProblem(p.id)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-blush/70 hover:text-rose-deep disabled:opacity-50 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Striver A2Z Sheet */}
          {activeTab === "striver" && (
            <StriverChecklist
              problems={problems}
              busyKey={busyKey}
              onToggleItem={handleToggleStriver}
            />
          )}

          {/* TAB 4: Revisions */}
          {activeTab === "revisions" && (
            <div className="space-y-6">
              {upcomingRevisions.length > 0 ? (
                <Card tone="champagne">
                  <CardHeader>
                    <CardTitle>Scheduled Revision Queue</CardTitle>
                    <CardDescription>
                      Sorted by earliest next review date.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {upcomingRevisions.map((item) => (
                      <div
                        key={item.revision.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface/90 p-3.5"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-ink">
                            {item.problemTitle}
                          </p>
                          <p className="text-xs text-ink-muted">
                            {item.topic} · Next review:{" "}
                            {item.revision.next_review_date
                              ? formatShortDate(item.revision.next_review_date)
                              : "—"}
                            {" · "}Confidence: {item.revision.confidence_after}/5
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge tone={item.isDueOrOverdue ? "rose" : "lavender"}>
                            {item.isDueOrOverdue ? "Due now" : "Upcoming"}
                          </Badge>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setActiveTab("problems");
                              openQuickRevise(item.revision.problem_id);
                            }}
                          >
                            Log Review
                          </Button>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ) : (
                <EmptyState
                  title="No revisions scheduled yet"
                  description="Open any problem in the Problems tab and click the refresh icon to log a revision and set its next review date."
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setActiveTab("problems")}
                    >
                      Go to Problem Log
                    </Button>
                  }
                />
              )}

              {revisions.length > 0 && (
                <Card tone="surface">
                  <CardHeader>
                    <CardTitle>Revision History</CardTitle>
                  </CardHeader>
                  <CardContent className="divide-y divide-border/70">
                    {revisions.map((rev) => (
                      <div
                        key={rev.id}
                        className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-ink">
                            {problemTitleMap.get(rev.problem_id) ?? "Problem"}
                          </p>
                          <p className="text-xs text-ink-muted">
                            Revised {formatShortDate(rev.revised_at.slice(0, 10))} ·
                            Confidence {rev.confidence_after}/5
                            {rev.notes ? ` · ${rev.notes}` : ""}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label="Delete revision"
                          disabled={busyKey === `del-rev-${rev.id}`}
                          onClick={() => handleDeleteRevision(rev.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-blush/70 hover:text-rose-deep disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* TAB 5: Contests */}
          {activeTab === "contests" && (
            <ContestSection
              contests={contests}
              defaultDate={todayIso}
              busyKey={busyKey}
              onAddContest={handleAddContest}
              onDeleteContest={handleDeleteContest}
            />
          )}
        </>
      )}
    </div>
  );
}
