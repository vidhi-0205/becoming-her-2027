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
import { CsvImportSection } from "@/components/dsa/CsvImportSection";
import { DsaCharts } from "@/components/dsa/DsaCharts";
import { LeetCodeProfileCard } from "@/components/dsa/LeetCodeProfileCard";
import { ProblemDetailDrawer } from "@/components/dsa/ProblemDetailDrawer";
import { ProblemForm, type ProblemFormValues } from "@/components/dsa/ProblemForm";
import { StriverChecklist } from "@/components/dsa/StriverChecklist";
import { TodayRevisionCard } from "@/components/dsa/TodayRevisionCard";
import { WeeklyPlanSection } from "@/components/dsa/WeeklyPlanSection";
import { WeeklyReviewSection } from "@/components/dsa/WeeklyReviewSection";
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
  type StriverSheetItem,
} from "@/lib/constants/striverA2z";
import {
  archiveWeeklyPlan,
  createDailyRevision,
  createDsaContest,
  createDsaProblem,
  createDsaRevision,
  createWeeklyPlanWithItems,
  deleteDsaContest,
  deleteDsaProblem,
  deleteDsaRevision,
  deleteWeeklyPlanItem,
  listDailyRevisions,
  listDsaContests,
  listDsaProblems,
  listDsaRevisions,
  listWeeklyPlanItems,
  listWeeklyPlans,
  updateDailyRevision,
  updateDsaProblem,
  updateWeeklyPlanItem,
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
import { getWeekDates } from "@/lib/utils/calendar";
import {
  computeNextReviewDate,
  computeRevisionCompletionRate,
  selectDailyRevisionCandidate,
  selectDailyRevisionCandidates,
} from "@/lib/utils/dailyRevision";
import { addDaysIso, formatShortDate } from "@/lib/utils/habits";
import { normalizeProblemSlug } from "@/lib/utils/leetcodeCsv";
import {
  computeWeeklyCollection,
  computeWeeklyReviewInsights,
  generateWeeklyPlanDraft,
} from "@/lib/utils/weeklyPlan";
import type {
  DsaContestRow,
  DsaDailyRevisionRow,
  DsaProblemRow,
  DsaRevisionRow,
  DsaWeeklyPlanItemRow,
  DsaWeeklyPlanRow,
} from "@/types";

type DsaTab =
  | "overview"
  | "problems"
  | "striver"
  | "revisions"
  | "weekly_plan"
  | "weekly_review"
  | "contests"
  | "profile";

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
  const { user, profile, loading: authLoading, refresh: refreshProfile } =
    useAuthUser();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const todayIso = isClient ? getTodayIsoDate() : "";

  const [activeTab, setActiveTab] = useState<DsaTab>("overview");
  const [problems, setProblems] = useState<DsaProblemRow[]>([]);
  const [revisions, setRevisions] = useState<DsaRevisionRow[]>([]);
  const [dailyRevisions, setDailyRevisions] = useState<DsaDailyRevisionRow[]>([]);
  const [weeklyPlans, setWeeklyPlans] = useState<DsaWeeklyPlanRow[]>([]);
  const [weeklyPlanItems, setWeeklyPlanItems] = useState<DsaWeeklyPlanItemRow[]>([]);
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

  // Problem filters, search & sorting
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"date" | "difficulty" | "revision_due">(
    "date"
  );
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [detailProblem, setDetailProblem] = useState<DsaProblemRow | null>(null);
  const [topicFilter, setTopicFilter] = useState("all");
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const fetchAll = useCallback(async () => {
    try {
      const supabase = createClient();
      const [probRes, revRes, dailyRes, plansRes, contestRes] = await Promise.all([
        listDsaProblems(supabase),
        listDsaRevisions(supabase),
        listDailyRevisions(supabase),
        listWeeklyPlans(supabase),
        listDsaContests(supabase),
      ]);
      const error =
        probRes.error ||
        revRes.error ||
        dailyRes.error ||
        plansRes.error ||
        contestRes.error;
      if (error) {
        return {
          problems: [],
          revisions: [],
          dailyRevisions: [],
          weeklyPlans: [],
          weeklyPlanItems: [],
          contests: [],
          error,
        };
      }
      const plans = plansRes.data ?? [];
      const active = plans.find((p) => p.status === "active") ?? null;
      const itemsRes = active
        ? await listWeeklyPlanItems(supabase, active.id)
        : { data: [], error: null };

      return {
        problems: probRes.data ?? [],
        revisions: revRes.data ?? [],
        dailyRevisions: dailyRes.data ?? [],
        weeklyPlans: plans,
        weeklyPlanItems: itemsRes.data ?? [],
        contests: contestRes.data ?? [],
        error: itemsRes.error,
      };
    } catch (err) {
      return {
        problems: [],
        revisions: [],
        dailyRevisions: [],
        weeklyPlans: [],
        weeklyPlanItems: [],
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
    setDailyRevisions(res.dailyRevisions);
    setWeeklyPlans(res.weeklyPlans);
    setWeeklyPlanItems(res.weeklyPlanItems);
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
      setDailyRevisions(res.dailyRevisions);
      setWeeklyPlans(res.weeklyPlans);
      setWeeklyPlanItems(res.weeklyPlanItems);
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

  const existingSlugs = useMemo(() => {
    const set = new Set<string>();
    for (const p of problems) {
      if (p.problem_slug) set.add(p.problem_slug);
      else {
        const fallback = normalizeProblemSlug(p.problem_url, p.title);
        if (fallback) set.add(fallback);
      }
    }
    return set;
  }, [problems]);

  const nextRevisionByProblem = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of upcomingRevisions) {
      if (item.revision.next_review_date) {
        map.set(item.revision.problem_id, item.revision.next_review_date);
      }
    }
    return map;
  }, [upcomingRevisions]);

  const filteredProblems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const diffRank = { easy: 0, medium: 1, hard: 2 };

    const list = problems.filter((p) => {
      if (q && !p.title.toLowerCase().includes(q) && !p.topic.toLowerCase().includes(q)) {
        return false;
      }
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

    return [...list].sort((a, b) => {
      if (sortBy === "difficulty") {
        return diffRank[a.difficulty] - diffRank[b.difficulty];
      }
      if (sortBy === "revision_due") {
        const aDue = nextRevisionByProblem.get(a.id) ?? "9999-12-31";
        const bDue = nextRevisionByProblem.get(b.id) ?? "9999-12-31";
        return aDue.localeCompare(bDue);
      }
      const aDate = a.solved_date ?? a.attempted_date ?? a.updated_at.slice(0, 10);
      const bDate = b.solved_date ?? b.attempted_date ?? b.updated_at.slice(0, 10);
      return bDate.localeCompare(aDate);
    });
  }, [
    problems,
    searchQuery,
    topicFilter,
    difficultyFilter,
    platformFilter,
    statusFilter,
    sortBy,
    nextRevisionByProblem,
  ]);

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
        attempted_date: values.attempted_date || null,
        problem_url: values.problem_url || null,
        problem_slug: values.problem_slug,
        solution_url: values.solution_url || null,
        notes: values.notes || null,
        is_difficult: values.is_difficult,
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
        attempted_date: values.attempted_date || null,
        problem_url: values.problem_url || null,
        problem_slug: values.problem_slug,
        solution_url: values.solution_url || null,
        notes: values.notes || null,
        is_difficult: values.is_difficult,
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

  const problemMap = useMemo(
    () => new Map(problems.map((p) => [p.id, p])),
    [problems]
  );

  const todayAssignment = useMemo(() => {
    if (!todayIso) return null;
    return (
      dailyRevisions.find(
        (a) => a.assigned_date === todayIso && a.status !== "rescheduled"
      ) ?? null
    );
  }, [dailyRevisions, todayIso]);

  const todayAssignedProblem = todayAssignment
    ? problemMap.get(todayAssignment.problem_id) ?? null
    : null;

  const todayLastRevisedDate = useMemo(() => {
    if (!todayAssignment) return null;
    const match = revisions.find(
      (r) => r.problem_id === todayAssignment.problem_id
    );
    return match ? match.revised_at.slice(0, 10) : null;
  }, [todayAssignment, revisions]);

  const hasEligibleRevisionProblems = useMemo(
    () =>
      problems.some(
        (p) =>
          p.status === "solved" ||
          p.status === "review" ||
          p.status === "attempted"
      ),
    [problems]
  );

  const revisionCompletionStats = useMemo(
    () => computeRevisionCompletionRate(dailyRevisions),
    [dailyRevisions]
  );

  const upcomingRevisionCandidates = useMemo(() => {
    if (!todayIso) return [];
    return selectDailyRevisionCandidates(
      problems,
      revisions,
      dailyRevisions,
      todayIso
    ).slice(0, 5);
  }, [problems, revisions, dailyRevisions, todayIso]);

  const handleAssignTodayRevision = async () => {
    if (!user || !todayIso) return;
    const candidate = selectDailyRevisionCandidate(
      problems,
      revisions,
      dailyRevisions,
      todayIso
    );
    if (!candidate) return;

    setBusyKey("daily-rev-op");
    setActionError(null);
    try {
      const supabase = createClient();
      const res = await createDailyRevision(supabase, {
        user_id: user.id,
        problem_id: candidate.problem.id,
        assigned_date: todayIso,
        selection_reason: candidate.reason,
        priority_score: candidate.score,
      });
      if (res.error) setActionError(res.error);
      else if (res.data) setDailyRevisions((prev) => [res.data!, ...prev]);
    } finally {
      setBusyKey(null);
    }
  };

  const handleSwapTodayRevision = async () => {
    if (!user || !todayIso || !todayAssignment) return;
    const nextCandidate = selectDailyRevisionCandidate(
      problems,
      revisions,
      dailyRevisions,
      todayIso,
      { excludeProblemIds: new Set([todayAssignment.problem_id]) }
    );
    if (!nextCandidate) return;

    setBusyKey("daily-rev-op");
    setActionError(null);
    try {
      const supabase = createClient();
      const res = await updateDailyRevision(supabase, todayAssignment.id, {
        problem_id: nextCandidate.problem.id,
        selection_reason: nextCandidate.reason,
        priority_score: nextCandidate.score,
        status: "assigned",
      });
      if (res.error) setActionError(res.error);
      else if (res.data) {
        setDailyRevisions((prev) =>
          prev.map((a) => (a.id === todayAssignment.id ? res.data! : a))
        );
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleCompleteDailyRevision = async (confidence: 1 | 2 | 3 | 4 | 5) => {
    if (!user || !todayAssignment || !todayAssignedProblem || !todayIso) return;
    setBusyKey("daily-rev-op");
    setActionError(null);
    try {
      const supabase = createClient();
      const prevCount = revisions.filter(
        (r) => r.problem_id === todayAssignedProblem.id
      ).length;
      const nextDue = computeNextReviewDate(
        todayIso,
        confidence,
        prevCount,
        Boolean(todayAssignedProblem.is_difficult)
      );

      const [assignRes, revRes] = await Promise.all([
        updateDailyRevision(supabase, todayAssignment.id, {
          status: "completed",
          completed_at: new Date().toISOString(),
        }),
        createDsaRevision(supabase, {
          user_id: user.id,
          problem_id: todayAssignedProblem.id,
          next_review_date: nextDue,
          confidence_after: confidence,
          notes: "Completed via Smart Daily Revision",
        }),
      ]);

      if (assignRes.error || revRes.error) {
        setActionError(assignRes.error || revRes.error);
        return;
      }
      if (assignRes.data) {
        setDailyRevisions((prev) =>
          prev.map((a) => (a.id === todayAssignment.id ? assignRes.data! : a))
        );
      }
      if (revRes.data) {
        setRevisions((prev) => [revRes.data!, ...prev]);
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleSkipDailyRevision = async () => {
    if (!todayAssignment) return;
    setBusyKey("daily-rev-op");
    setActionError(null);
    try {
      const supabase = createClient();
      const res = await updateDailyRevision(supabase, todayAssignment.id, {
        status: "skipped",
      });
      if (res.error) setActionError(res.error);
      else if (res.data) {
        setDailyRevisions((prev) =>
          prev.map((a) => (a.id === todayAssignment.id ? res.data! : a))
        );
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleRescheduleDailyRevision = async (targetDate: string) => {
    if (!todayAssignment) return;
    setBusyKey("daily-rev-op");
    setActionError(null);
    try {
      const supabase = createClient();
      const res = await updateDailyRevision(supabase, todayAssignment.id, {
        status: "rescheduled",
        rescheduled_to: targetDate,
      });
      if (res.error) setActionError(res.error);
      else if (res.data) {
        setDailyRevisions((prev) =>
          prev.map((a) => (a.id === todayAssignment.id ? res.data! : a))
        );
      }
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

  const currentWeekStartIso = useMemo(
    () => (todayIso ? getWeekDates(todayIso)[0] : ""),
    [todayIso]
  );

  const activeWeeklyPlan = useMemo(
    () =>
      weeklyPlans.find(
        (p) => p.week_start_date === currentWeekStartIso && p.status === "active"
      ) ?? null,
    [weeklyPlans, currentWeekStartIso]
  );

  const weeklyCollection = useMemo(
    () =>
      currentWeekStartIso
        ? computeWeeklyCollection(problems, revisions, currentWeekStartIso)
        : null,
    [problems, revisions, currentWeekStartIso]
  );

  const weeklyReviewInsights = useMemo(
    () =>
      weeklyCollection
        ? computeWeeklyReviewInsights(
            weeklyCollection,
            problems,
            dailyRevisions,
            activeWeeklyPlan,
            weeklyPlanItems,
            profile?.dsa_weekly_target ?? 12,
            revisions,
            todayIso
          )
        : null,
    [
      weeklyCollection,
      problems,
      dailyRevisions,
      activeWeeklyPlan,
      weeklyPlanItems,
      profile,
      revisions,
      todayIso,
    ]
  );

  const handleGenerateWeeklyPlan = async (regenerate: boolean) => {
    if (!user || !currentWeekStartIso) return;
    setBusyKey("weekly-plan-op");
    setActionError(null);
    try {
      const supabase = createClient();
      const dailyTarget = profile?.dsa_daily_target ?? 2;
      const weeklyTarget = profile?.dsa_weekly_target ?? 12;
      let nextVersion = 1;

      if (regenerate && activeWeeklyPlan) {
        nextVersion = activeWeeklyPlan.generation_version + 1;
        const archRes = await archiveWeeklyPlan(supabase, activeWeeklyPlan.id);
        if (archRes.error) {
          setActionError(archRes.error);
          return;
        }
      }

      const draftItems = generateWeeklyPlanDraft(
        problems,
        revisions,
        dailyRevisions,
        currentWeekStartIso,
        dailyTarget
      );

      const res = await createWeeklyPlanWithItems(
        supabase,
        {
          user_id: user.id,
          week_start_date: currentWeekStartIso,
          week_end_date: addDaysIso(currentWeekStartIso, 6),
          daily_target: dailyTarget,
          weekly_target: weeklyTarget,
          generation_version: nextVersion,
        },
        draftItems
      );

      if (res.error || !res.data) {
        setActionError(res.error ?? "Could not generate weekly plan.");
        return;
      }

      setWeeklyPlans((prev) => [
        res.data!.plan,
        ...prev.map((p) =>
          regenerate && activeWeeklyPlan && p.id === activeWeeklyPlan.id
            ? { ...p, status: "archived" as const }
            : p
        ),
      ]);
      setWeeklyPlanItems(res.data.items);
    } finally {
      setBusyKey(null);
    }
  };

  const handleTogglePlanItem = async (item: DsaWeeklyPlanItemRow) => {
    setBusyKey("weekly-plan-op");
    try {
      const supabase = createClient();
      const nextDone = !item.completed;
      const res = await updateWeeklyPlanItem(supabase, item.id, {
        completed: nextDone,
        completed_at: nextDone ? new Date().toISOString() : null,
      });
      if (res.data) {
        setWeeklyPlanItems((prev) =>
          prev.map((i) => (i.id === item.id ? res.data! : i))
        );
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeletePlanItem = async (itemId: string) => {
    setBusyKey("weekly-plan-op");
    try {
      const supabase = createClient();
      const res = await deleteWeeklyPlanItem(supabase, itemId);
      if (!res.error) {
        setWeeklyPlanItems((prev) => prev.filter((i) => i.id !== itemId));
      }
    } finally {
      setBusyKey(null);
    }
  };

  const tabs: Array<{ id: DsaTab; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "problems", label: `Problems (${problems.length})` },
    { id: "revisions", label: dueRevisionCount > 0 ? `Revisions (${dueRevisionCount} due)` : "Revisions" },
    { id: "weekly_plan", label: "Weekly Plan" },
    { id: "weekly_review", label: "Weekly Review" },
    { id: "striver", label: "Striver A2Z" },
    { id: "contests", label: `Contests (${contests.length})` },
    { id: "profile", label: "LeetCode Profile" },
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
        description={
          profile?.leetcode_username
            ? `Tracking @${profile.leetcode_username} · Daily target: ${profile.dsa_daily_target ?? 2}/day · Weekly target: ${profile.dsa_weekly_target ?? 12}/week`
            : "Track daily solved problems, Striver A2Z progress, spaced-repetition revisions, CSV imports, and contests."
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {profile?.leetcode_profile_url && (
              <a
                href={profile.leetcode_profile_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/80 bg-white/60 px-4 text-xs font-medium text-rose-deep backdrop-blur-md hover:bg-white/90 transition-colors"
              >
                <span>@{profile.leetcode_username}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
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
          </div>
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
              existingSlugs={existingSlugs}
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
                {revisionCompletionStats.rate !== null
                  ? `Completion rate: ${revisionCompletionStats.rate}%`
                  : `${upcomingRevisions.length} total scheduled`}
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
              <TodayRevisionCard
                assignment={todayAssignment}
                problem={todayAssignedProblem}
                lastRevisedDate={todayLastRevisedDate}
                busy={busyKey === "daily-rev-op"}
                hasEligibleProblems={hasEligibleRevisionProblems}
                upcomingCandidates={upcomingRevisionCandidates}
                onAssignToday={handleAssignTodayRevision}
                onSwap={handleSwapTodayRevision}
                onComplete={handleCompleteDailyRevision}
                onSkip={handleSkipDailyRevision}
                onReschedule={handleRescheduleDailyRevision}
                onAddProblemClick={() => {
                  setEditingProblem(null);
                  setShowProblemForm(true);
                }}
              />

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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-ink-muted">
                  Showing {filteredProblems.length} of {problems.length} tracked problems
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setShowCsvImport((prev) => !prev)}
                >
                  {showCsvImport ? "Hide CSV Import" : "Import CSV"}
                </Button>
              </div>

              {showCsvImport && user && (
                <CsvImportSection
                  userId={user.id}
                  existingSlugs={existingSlugs}
                  onImported={(added) => {
                    setProblems((prev) => [...added, ...prev]);
                  }}
                />
              )}

              <Card tone="surface" className="p-4 sm:p-5 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                  <div className="sm:col-span-2">
                    <Input
                      id="dsa-search"
                      label="Search"
                      placeholder="Search by title or topic..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <Select
                    id="dsa-sort"
                    label="Sort By"
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(
                        e.target.value as "date" | "difficulty" | "revision_due"
                      )
                    }
                  >
                    <option value="date">Date</option>
                    <option value="difficulty">Difficulty</option>
                    <option value="revision_due">Revision Due</option>
                  </Select>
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
                    id="dsa-filter-status"
                    label="Status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">All Statuses</option>
                    <option value="solved">Solved</option>
                    <option value="review">Revision Needed</option>
                    <option value="attempted">Attempted</option>
                    <option value="unsolved">Not Started</option>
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
                            existingSlugs={existingSlugs}
                            submitting={submitting}
                            errorMessage={actionError}
                            onSubmit={handleUpdateProblem}
                            onCancel={() => setEditingProblem(null)}
                          />
                        ) : (
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setDetailProblem(p)}
                                  className="font-medium text-ink hover:text-rose-deep hover:underline underline-offset-4 text-left cursor-pointer"
                                >
                                  {p.title}
                                </button>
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
              <TodayRevisionCard
                assignment={todayAssignment}
                problem={todayAssignedProblem}
                lastRevisedDate={todayLastRevisedDate}
                busy={busyKey === "daily-rev-op"}
                hasEligibleProblems={hasEligibleRevisionProblems}
                upcomingCandidates={upcomingRevisionCandidates}
                onAssignToday={handleAssignTodayRevision}
                onSwap={handleSwapTodayRevision}
                onComplete={handleCompleteDailyRevision}
                onSkip={handleSkipDailyRevision}
                onReschedule={handleRescheduleDailyRevision}
                onAddProblemClick={() => {
                  setEditingProblem(null);
                  setShowProblemForm(true);
                }}
              />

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

          {/* TAB: Weekly Study Plan */}
          {activeTab === "weekly_plan" && currentWeekStartIso && (
            <WeeklyPlanSection
              weekStartIso={currentWeekStartIso}
              activePlan={activeWeeklyPlan}
              items={weeklyPlanItems}
              problems={problems}
              dailyTarget={profile?.dsa_daily_target ?? 2}
              weeklyTarget={profile?.dsa_weekly_target ?? 12}
              busy={busyKey === "weekly-plan-op"}
              onGeneratePlan={handleGenerateWeeklyPlan}
              onToggleItem={handleTogglePlanItem}
              onDeleteItem={handleDeletePlanItem}
            />
          )}

          {/* TAB: Weekly Review & Insights */}
          {activeTab === "weekly_review" &&
            weeklyCollection &&
            weeklyReviewInsights && (
              <WeeklyReviewSection
                collection={weeklyCollection}
                insights={weeklyReviewInsights}
                revisionCompletionRate={revisionCompletionStats.rate}
                weeklyTarget={
                  activeWeeklyPlan?.weekly_target ??
                  profile?.dsa_weekly_target ??
                  12
                }
              />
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

          {/* TAB 6: LeetCode Profile Settings */}
          {activeTab === "profile" && user && (
            <LeetCodeProfileCard
              userId={user.id}
              profile={profile}
              onSaved={refreshProfile}
            />
          )}

          {/* Problem Detail Drawer */}
          {detailProblem && (
            <ProblemDetailDrawer
              problem={detailProblem}
              revisions={revisions}
              onClose={() => setDetailProblem(null)}
              onLogRevision={() => {
                const targetId = detailProblem.id;
                setDetailProblem(null);
                setActiveTab("problems");
                openQuickRevise(targetId);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
