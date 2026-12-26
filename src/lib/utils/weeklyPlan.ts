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
    (p) => p.status === "attempted" && inWeek(p.attempted_date ?? p.updated_at.slice(0, 10))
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
 * Generates a realistic 7-day study plan using ONLY real tracked questions.
 * When no suitable tracked question exists, recommends a topic WITHOUT
 * inventing fake LeetCode problem titles, IDs, or URLs.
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

  const pendingPool = problems.filter(
    (p) => p.status === "unsolved" || p.status === "attempted" || p.status === "review"
  );
  const usedProblemIds = new Set<string>();
  let usedTopicIdx = 0;

  // Track simulated recent revisions so we don't assign the same question consecutively
  const simulatedDaily: DsaDailyRevisionRow[] = [...dailyRevisions];

  for (const dateIso of weekDates) {
    let order = 0;

    // 1. One daily revision question (from real tracked questions)
    const candidate = selectDailyRevisionCandidate(
      problems,
      revisions,
      simulatedDaily,
      dateIso
    );
    if (candidate) {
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

    // 2. Fill remaining daily target slots with pending tracked problems first,
    //    then topic-practice recommendations (never inventing fake URLs!).
    const slotsLeft = Math.max(1, dailyTarget - order);
    for (let s = 0; s < slotsLeft; s++) {
      const nextPending = pendingPool.find((p) => !usedProblemIds.has(p.id));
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
        const focusTopic = weakTopics[usedTopicIdx % weakTopics.length] ?? "Arrays & Hashing";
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
  weakTopics: string[];
  recommendations: string[];
}

export function computeWeeklyReviewInsights(
  collection: WeeklyCollectionSummary,
  problems: DsaProblemRow[],
  dailyRevisions: DsaDailyRevisionRow[],
  activePlan: DsaWeeklyPlanRow | null,
  planItems: DsaWeeklyPlanItemRow[],
  weeklyTarget: number
): WeeklyReviewInsights {
  const solvedCount = collection.solved.length;
  const target = activePlan?.weekly_target ?? weeklyTarget;
  const solvedVsTargetPct =
    target > 0 ? Math.round((solvedCount / target) * 100) : null;

  const missedRevisions = dailyRevisions.filter(
    (d) =>
      d.assigned_date >= collection.weekStartIso &&
      d.assigned_date <= collection.weekEndIso &&
      d.status === "skipped"
  ).length;

  const topicSolved = new Map<string, number>();
  for (const t of DEFAULT_DSA_TOPICS.slice(0, 8)) topicSolved.set(t, 0);
  for (const p of problems) {
    if (p.status === "solved") {
      topicSolved.set(p.topic, (topicSolved.get(p.topic) ?? 0) + 1);
    }
  }
  const weakTopics = Array.from(topicSolved.entries())
    .sort((a, b) => a[1] - b[1])
    .slice(0, 3)
    .map(([topic]) => topic);

  const recommendations: string[] = [];

  if (collection.needsRevisionCount > 0) {
    recommendations.push(
      `You have ${collection.needsRevisionCount} question(s) marked difficult or Revision Needed — prioritize them first next week.`
    );
  }
  if (missedRevisions > 0) {
    recommendations.push(
      `You skipped ${missedRevisions} daily revision(s) this week — keep daily revision at 1 focused question to rebuild momentum.`
    );
  }
  if (solvedVsTargetPct !== null && solvedVsTargetPct < 50 && target > 3) {
    recommendations.push(
      `You completed ${solvedCount}/${target} (${solvedVsTargetPct}%) of your weekly target — consider lowering next week's target slightly for sustainable consistency.`
    );
  } else if (solvedVsTargetPct !== null && solvedVsTargetPct >= 100) {
    recommendations.push(
      `You hit 100%+ of your weekly target (${solvedCount}/${target}) — try adding 1–2 Medium or Hard problems next week.`
    );
  }
  if (weakTopics.length > 0) {
    recommendations.push(
      `Lowest solved counts right now: ${weakTopics.join(", ")}. Allocate 1–2 focused blocks to these topics next week.`
    );
  }

  const completedPlanned = planItems.filter((i) => i.completed).length;
  if (planItems.length > 0 && completedPlanned === 0) {
    recommendations.push(
      `None of this week's ${planItems.length} planned items are checked off yet — start with just today's revision question.`
    );
  }

  if (recommendations.length === 0) {
    recommendations.push(
      "Keep logging your solved and attempted problems consistently to unlock tailored weekly insights."
    );
  }

  return { solvedVsTargetPct, missedRevisions, weakTopics, recommendations };
}
