import { DEFAULT_DSA_TOPICS } from "@/lib/constants/striverA2z";
import type {
  DsaDailyRevisionRow,
  DsaProblemRow,
  DsaRevisionRow,
  DsaWeeklyPlanItemRow,
  DsaWeeklyPlanRow,
  LeetCodeDifficulty,
  WeeklyPlanTaskKind,
} from "@/types";
import { addDaysIso } from "./habits";
import { getWeekDates } from "./calendar";
import { selectDailyRevisionCandidate } from "./dailyRevision";

export const DAILY_POTD_TITLE = "LeetCode Problem of the Day (POTD)";
export const DAILY_POTD_TOPIC = "LeetCode POTD";

export interface WeeklyCollectionSummary {
  weekStartIso: string;
  weekEndIso: string;
  added: DsaProblemRow[];
  attempted: DsaProblemRow[];
  solved: DsaProblemRow[];
  revisedProblemIds: string[];
  revisedCount: number;
  difficultyCounts: { easy: number; medium: number; hard: number };
  topicsCovered: string[];
  pendingCount: number;
  needsRevisionCount: number;
}

export function computeWeeklyCollection(
  problems: DsaProblemRow[],
  revisions: DsaRevisionRow[],
  weekStartIso: string
): WeeklyCollectionSummary {
  const weekEndIso = addDaysIso(weekStartIso, 6);
  const inWeek = (iso: string | null | undefined) =>
    Boolean(iso && iso >= weekStartIso && iso <= weekEndIso);

  const added = problems.filter((p) => inWeek(p.created_at.slice(0, 10)));
  const attempted = problems.filter(
    (p) =>
      p.status === "attempted" &&
      inWeek(p.attempted_date ?? p.updated_at.slice(0, 10))
  );
  const solved = problems.filter(
    (p) => p.status === "solved" && inWeek(p.solved_date)
  );

  const revisedIds = new Set<string>();
  let revisedCount = 0;
  for (const rev of revisions) {
    if (inWeek(rev.revised_at.slice(0, 10))) {
      revisedIds.add(rev.problem_id);
      revisedCount += 1;
    }
  }

  const difficultyCounts = { easy: 0, medium: 0, hard: 0 };
  const topicsSet = new Set<string>();
  for (const p of solved) {
    difficultyCounts[p.difficulty] += 1;
    topicsSet.add(p.topic);
  }
  for (const p of attempted) topicsSet.add(p.topic);

  const pendingCount = problems.filter(
    (p) => p.status === "unsolved" || p.status === "attempted"
  ).length;
  const needsRevisionCount = problems.filter(
    (p) => p.status === "review" || p.is_difficult
  ).length;

  return {
    weekStartIso,
    weekEndIso,
    added,
    attempted,
    solved,
    revisedProblemIds: Array.from(revisedIds),
    revisedCount,
    difficultyCounts,
    topicsCovered: Array.from(topicsSet),
    pendingCount,
    needsRevisionCount,
  };
}

export interface PlannedItemDraft {
  problem_id: string | null;
  planned_date: string;
  task_kind: WeeklyPlanTaskKind;
  recommended_topic: string;
  target_difficulty: LeetCodeDifficulty;
  title_override: string | null;
  sort_order: number;
  notes: string | null;
}

/**
 * Generates a realistic 7-day study plan using ONLY real tracked questions:
 *   1. A DIFFERENT daily revision question each day (cycles through all tracked
 *      problems before repeating).
 *   2. Daily official LeetCode Problem of the Day (POTD) slot (links directly
 *      to LeetCode without inventing fake titles or URLs).
 *   3. Remaining daily target slots filled with pending tracked problems first,
 *      then weak-topic practice recommendations.
 */
export function generateWeeklyPlanDraft(
  problems: DsaProblemRow[],
  revisions: DsaRevisionRow[],
  dailyRevisions: DsaDailyRevisionRow[],
  weekStartIso: string,
  dailyTarget: number
): PlannedItemDraft[] {
  const weekDates = getWeekDates(weekStartIso);
  const draft: PlannedItemDraft[] = [];

  // Identify weakest / least-solved topics from actual tracker
  const topicCounts = new Map<string, number>();
  for (const topic of DEFAULT_DSA_TOPICS) topicCounts.set(topic, 0);
  for (const p of problems) {
    if (p.status === "solved") {
      topicCounts.set(p.topic, (topicCounts.get(p.topic) ?? 0) + 1);
    }
  }
  const weakTopics = Array.from(topicCounts.entries())
    .sort((a, b) => a[1] - b[1])
    .map(([topic]) => topic);

  // Determine suitable target difficulty progression from actual solved mix
  const solvedCount = problems.filter((p) => p.status === "solved").length;
  const defaultDifficulty: LeetCodeDifficulty =
    solvedCount < 10 ? "easy" : solvedCount < 40 ? "medium" : "hard";

  const eligibleRevisionPoolSize = problems.filter(
    (p) =>
      p.status === "solved" || p.status === "review" || p.status === "attempted"
  ).length;

  const pendingPool = problems.filter(
    (p) =>
      p.status === "unsolved" || p.status === "attempted" || p.status === "review"
  );
  const usedProblemIds = new Set<string>();
  const usedRevisionIds = new Set<string>();
  let usedTopicIdx = 0;

  // Track simulated recent revisions so we never repeat within the same week
  const simulatedDaily: DsaDailyRevisionRow[] = [...dailyRevisions];

  for (const dateIso of weekDates) {
    let order = 0;

    // 1. Daily POTD (official LeetCode Problem of the Day)
    draft.push({
      problem_id: null,
      planned_date: dateIso,
      task_kind: "topic_practice",
      recommended_topic: DAILY_POTD_TOPIC,
      target_difficulty: defaultDifficulty,
      title_override: DAILY_POTD_TITLE,
      sort_order: order++,
      notes: "Solve today's official LeetCode POTD and log it in your tracker",
    });

    // 2. One DISTINCT daily revision question from tracked problems
    if (
      eligibleRevisionPoolSize > 0 &&
      usedRevisionIds.size >= eligibleRevisionPoolSize
    ) {
      usedRevisionIds.clear();
    }

    const candidate = selectDailyRevisionCandidate(
      problems,
      revisions,
      simulatedDaily,
      dateIso,
      { excludeProblemIds: usedRevisionIds }
    );
    if (candidate) {
      usedRevisionIds.add(candidate.problem.id);
      draft.push({
        problem_id: candidate.problem.id,
        planned_date: dateIso,
        task_kind: "revision",
        recommended_topic: candidate.problem.topic,
        target_difficulty: candidate.problem.difficulty,
        title_override: null,
        sort_order: order++,
        notes: candidate.reason,
      });
      simulatedDaily.push({
        id: `sim-${dateIso}`,
        user_id: "",
        problem_id: candidate.problem.id,
        assigned_date: dateIso,
        selection_reason: candidate.reason,
        priority_score: candidate.score,
        status: "assigned",
        rescheduled_to: null,
        completed_at: null,
        notes: null,
        created_at: "",
        updated_at: "",
      });
    }

    // 3. Fill remaining daily target slots with pending tracked problems first,
    //    then weak topic practice recommendations.
    const slotsLeft = Math.max(0, dailyTarget - 1);
    for (let s = 0; s < slotsLeft; s++) {
      const nextPending = pendingPool.find(
        (p) => !usedProblemIds.has(p.id) && p.id !== candidate?.problem.id
      );
      if (nextPending) {
        usedProblemIds.add(nextPending.id);
        draft.push({
          problem_id: nextPending.id,
          planned_date: dateIso,
          task_kind: nextPending.status === "attempted" ? "pending" : "new",
          recommended_topic: nextPending.topic,
          target_difficulty: nextPending.difficulty,
          title_override: null,
          sort_order: order++,
          notes:
            nextPending.status === "attempted"
              ? "Carry-over attempted problem"
              : "From your tracked queue",
        });
      } else {
        const focusTopic =
          weakTopics[usedTopicIdx % weakTopics.length] ?? "Arrays & Hashing";
        usedTopicIdx += 1;
        draft.push({
          problem_id: null,
          planned_date: dateIso,
          task_kind: "topic_practice",
          recommended_topic: focusTopic,
          target_difficulty: defaultDifficulty,
          title_override: `Practice 1 ${defaultDifficulty} ${focusTopic} problem`,
          sort_order: order++,
          notes: "Recommended weak topic — add your chosen problem to tracker",
        });
      }
    }
  }

  return draft;
}

export interface WeeklyReviewInsights {
  solvedVsTargetPct: number | null;
  missedRevisions: number;
  completedRevisions: number;
  overdueCount: number;
  previousWeekSolvedCount: number;
  weekOverWeekDelta: number;
  difficultyShare: { easyPct: number; mediumPct: number; hardPct: number };
  strongTopics: Array<{ topic: string; solved: number }>;
  weakTopics: string[];
  planCompletedCount: number;
  planTotalCount: number;
  recommendations: string[];
}

export function computeWeeklyReviewInsights(
  collection: WeeklyCollectionSummary,
  problems: DsaProblemRow[],
  dailyRevisions: DsaDailyRevisionRow[],
  activePlan: DsaWeeklyPlanRow | null,
  planItems: DsaWeeklyPlanItemRow[],
  weeklyTarget: number,
  revisions: DsaRevisionRow[] = [],
  todayIso: string = collection.weekEndIso
): WeeklyReviewInsights {
  const solvedCount = collection.solved.length;
  const target = activePlan?.weekly_target ?? weeklyTarget;
  const solvedVsTargetPct =
    target > 0 ? Math.round((solvedCount / target) * 100) : null;

  // Previous week solved count for real week-over-week trend
  const prevStart = addDaysIso(collection.weekStartIso, -7);
  const prevEnd = addDaysIso(collection.weekStartIso, -1);
  const previousWeekSolvedCount = problems.filter(
    (p) =>
      p.status === "solved" &&
      Boolean(p.solved_date && p.solved_date >= prevStart && p.solved_date <= prevEnd)
  ).length;
  const weekOverWeekDelta = solvedCount - previousWeekSolvedCount;

  // Daily revision stats in this week
  const weekDaily = dailyRevisions.filter(
    (d) =>
      d.assigned_date >= collection.weekStartIso &&
      d.assigned_date <= collection.weekEndIso
  );
  const missedRevisions = weekDaily.filter((d) => d.status === "skipped").length;
  const completedRevisions = weekDaily.filter(
    (d) => d.status === "completed"
  ).length;

  // Overdue revisions from latest revision record per problem
  const latestByProblem = new Map<string, DsaRevisionRow>();
  for (const rev of revisions) {
    const prev = latestByProblem.get(rev.problem_id);
    if (!prev || rev.revised_at > prev.revised_at) {
      latestByProblem.set(rev.problem_id, rev);
    }
  }
  let overdueCount = 0;
  for (const rev of latestByProblem.values()) {
    if (rev.next_review_date && rev.next_review_date <= todayIso) {
      overdueCount += 1;
    }
  }

  // Difficulty share across solved problems this week (or overall if none yet)
  const { easy, medium, hard } = collection.difficultyCounts;
  const diffTotal = easy + medium + hard;
  const difficultyShare =
    diffTotal > 0
      ? {
          easyPct: Math.round((easy / diffTotal) * 100),
          mediumPct: Math.round((medium / diffTotal) * 100),
          hardPct: Math.round((hard / diffTotal) * 100),
        }
      : { easyPct: 0, mediumPct: 0, hardPct: 0 };

  // Strongest & weakest topics from actual solved counts
  const topicSolved = new Map<string, number>();
  for (const t of DEFAULT_DSA_TOPICS.slice(0, 8)) topicSolved.set(t, 0);
  for (const p of problems) {
    if (p.status === "solved") {
      topicSolved.set(p.topic, (topicSolved.get(p.topic) ?? 0) + 1);
    }
  }
  const sortedTopics = Array.from(topicSolved.entries()).sort(
    (a, b) => a[1] - b[1]
  );
  const weakTopics = sortedTopics.slice(0, 3).map(([topic]) => topic);
  const strongTopics = Array.from(topicSolved.entries())
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([topic, solved]) => ({ topic, solved }));

  const planCompletedCount = planItems.filter((i) => i.completed).length;
  const planTotalCount = planItems.length;

  const recommendations: string[] = [];

  if (overdueCount > 0) {
    recommendations.push(
      `You have ${overdueCount} overdue revision${overdueCount === 1 ? "" : "s"} due now — clear them first through Daily Revision so concepts stay fresh.`
    );
  }
  if (collection.needsRevisionCount > 0) {
    recommendations.push(
      `${collection.needsRevisionCount} question(s) are marked difficult or Revision Needed — rotate them across different days next week instead of cramming.`
    );
  }
  if (previousWeekSolvedCount > 0) {
    if (weekOverWeekDelta > 0) {
      recommendations.push(
        `Strong momentum: you solved ${weekOverWeekDelta} more problem${weekOverWeekDelta === 1 ? "" : "s"} than last week (${solvedCount} vs ${previousWeekSolvedCount}).`
      );
    } else if (weekOverWeekDelta < 0) {
      recommendations.push(
        `Output dipped by ${Math.abs(weekOverWeekDelta)} vs last week (${solvedCount} vs ${previousWeekSolvedCount}) — pair one quick Easy/POTD with your daily revision to rebuild rhythm.`
      );
    }
  }
  if (diffTotal >= 3 && difficultyShare.easyPct >= 70) {
    recommendations.push(
      `${difficultyShare.easyPct}% of your solves this week were Easy — try swapping 1–2 slots next week for Medium problems.`
    );
  }
  if (missedRevisions > 0) {
    recommendations.push(
      `You skipped ${missedRevisions} daily revision(s) this week — use the Swap button if a question feels too repetitive rather than skipping.`
    );
  }
  if (solvedVsTargetPct !== null && solvedVsTargetPct < 50 && target > 3) {
    recommendations.push(
      `You completed ${solvedCount}/${target} (${solvedVsTargetPct}%) of your weekly target — consider lowering next week's target slightly for sustainable consistency.`
    );
  } else if (solvedVsTargetPct !== null && solvedVsTargetPct >= 100) {
    recommendations.push(
      `You hit ${solvedVsTargetPct}% of your weekly target (${solvedCount}/${target}) — try adding 1–2 Medium or Hard problems next week.`
    );
  }
  if (weakTopics.length > 0) {
    recommendations.push(
      `Lowest solved counts right now: ${weakTopics.join(", ")}. Allocate 1–2 focused blocks (plus POTDs) to these topics next week.`
    );
  }
  if (planTotalCount > 0 && planCompletedCount === 0) {
    recommendations.push(
      `None of this week's ${planTotalCount} planned items are checked off yet — start with today's POTD and one daily revision.`
    );
  }

  if (recommendations.length === 0) {
    recommendations.push(
      "Keep logging your solved problems, POTDs, and daily revisions consistently to unlock tailored weekly insights."
    );
  }

  return {
    solvedVsTargetPct,
    missedRevisions,
    completedRevisions,
    overdueCount,
    previousWeekSolvedCount,
    weekOverWeekDelta,
    difficultyShare,
    strongTopics,
    weakTopics,
    planCompletedCount,
    planTotalCount,
    recommendations,
  };
}
