import type {
  DsaDailyRevisionRow,
  DsaProblemRow,
  DsaRevisionRow,
} from "@/types";
import { addDaysIso, parseIsoDate } from "./habits";

export interface RevisionCandidate {
  problem: DsaProblemRow;
  score: number;
  reason: string;
  lastRevisedDate: string | null;
  revisionCount: number;
  nextDueDate: string | null;
  isOverdue: boolean;
}

export interface SelectRevisionOptions {
  excludeProblemIds?: Set<string>;
  cooldownDays?: number;
}

function daysBetween(fromIso: string, toIso: string): number {
  const from = parseIsoDate(fromIso).getTime();
  const to = parseIsoDate(toIso).getTime();
  return Math.max(0, Math.round((to - from) / (1000 * 60 * 60 * 24)));
}

/**
 * Deterministic small daily hash so equal-priority questions naturally rotate
 * to different problems each day instead of picking the same one repeatedly.
 */
function dailyRotationJitter(problemId: string, dateIso: string): number {
  const input = `${problemId}:${dateIso}`;
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash % 45;
}

/**
 * Spaced-repetition interval calculator (days until next review).
 */
export function computeNextReviewDate(
  todayIso: string,
  confidence: 1 | 2 | 3 | 4 | 5,
  previousRevisionCount: number,
  isDifficult: boolean
): string {
  const baseIntervals = [1, 3, 7, 14, 28];
  const stageIdx = Math.min(baseIntervals.length - 1, previousRevisionCount);
  let interval = baseIntervals[stageIdx];

  if (confidence <= 2) interval = 1;
  else if (confidence === 3) interval = Math.max(2, Math.round(interval * 0.75));
  else if (confidence === 5) interval = Math.min(45, Math.round(interval * 1.4));

  if (isDifficult) {
    interval = Math.max(1, Math.round(interval * 0.7));
  }

  return addDaysIso(todayIso, interval);
}

/**
 * Returns ranked, distinct daily revision candidates from the user's tracked
 * problems with true multi-day cooldown rotation so the same question is NOT
 * assigned day after day.
 */
export function selectDailyRevisionCandidates(
  problems: DsaProblemRow[],
  revisions: DsaRevisionRow[],
  dailyAssignments: DsaDailyRevisionRow[],
  todayIso: string,
  options?: SelectRevisionOptions
): RevisionCandidate[] {
  const eligible = problems.filter(
    (p) =>
      p.status === "solved" || p.status === "review" || p.status === "attempted"
  );
  if (eligible.length === 0) return [];

  const excludeIds = options?.excludeProblemIds ?? new Set<string>();
  const dynamicCooldown =
    options?.cooldownDays ?? Math.min(7, Math.max(1, eligible.length - 1));
  const cooldownStartIso = addDaysIso(todayIso, -dynamicCooldown);

  // Problems already assigned or completed in the recent cooldown window
  const recentlyAssignedIds = new Set(
    dailyAssignments
      .filter(
        (a) =>
          a.status !== "rescheduled" &&
          a.assigned_date >= cooldownStartIso &&
          a.assigned_date < todayIso
      )
      .map((a) => a.problem_id)
  );

  // Check if any rescheduled row specifically targets today
  const rescheduledTodayIds = new Set(
    dailyAssignments
      .filter((a) => a.status === "rescheduled" && a.rescheduled_to === todayIso)
      .map((a) => a.problem_id)
  );

  const skippedIds = new Set(
    dailyAssignments
      .filter((a) => a.status === "skipped")
      .map((a) => a.problem_id)
  );

  const revCountByProblem = new Map<string, number>();
  const latestRevByProblem = new Map<string, DsaRevisionRow>();

  for (const rev of revisions) {
    revCountByProblem.set(
      rev.problem_id,
      (revCountByProblem.get(rev.problem_id) ?? 0) + 1
    );
    const prev = latestRevByProblem.get(rev.problem_id);
    if (!prev || rev.revised_at > prev.revised_at) {
      latestRevByProblem.set(rev.problem_id, rev);
    }
  }

  // First exclude explicitly excluded IDs (e.g. current card when swapping,
  // or problems already assigned earlier in the same weekly plan).
  const withoutExplicit = eligible.filter((p) => !excludeIds.has(p.id));
  const basePool = withoutExplicit.length > 0 ? withoutExplicit : eligible;

  // Then avoid anything revised or assigned inside the cooldown window.
  const freshPool = basePool.filter((p) => {
    if (rescheduledTodayIds.has(p.id)) return true;
    if (recentlyAssignedIds.has(p.id)) return false;
    const latest = latestRevByProblem.get(p.id);
    if (latest) {
      const revDate = latest.revised_at.slice(0, 10);
      if (revDate > addDaysIso(todayIso, -Math.min(3, dynamicCooldown))) {
        return false;
      }
    }
    return true;
  });

  // Fallback gracefully if every problem is inside the cooldown window
  const yesterdayIso = addDaysIso(todayIso, -1);
  const yesterdayIds = new Set(
    dailyAssignments
      .filter((a) => a.assigned_date === yesterdayIso && a.status !== "rescheduled")
      .map((a) => a.problem_id)
  );
  const nonYesterday = basePool.filter((p) => !yesterdayIds.has(p.id));
  const pool =
    freshPool.length > 0
      ? freshPool
      : nonYesterday.length > 0
      ? nonYesterday
      : basePool;

  const scored: RevisionCandidate[] = pool.map((problem) => {
    const latest = latestRevByProblem.get(problem.id) ?? null;
    const revCount = revCountByProblem.get(problem.id) ?? 0;
    const lastRevisedDate = latest ? latest.revised_at.slice(0, 10) : null;
    const nextDueDate = latest?.next_review_date ?? null;
    const isOverdue = Boolean(nextDueDate && nextDueDate <= todayIso);

    let score = 0;
    const reasons: string[] = [];

    if (rescheduledTodayIds.has(problem.id)) {
      score += 1400;
      reasons.push("Rescheduled for today");
    }

    if (isOverdue && nextDueDate) {
      const overdueDays = daysBetween(nextDueDate, todayIso);
      score += 900 + Math.min(280, overdueDays * 18);
      reasons.push(
        overdueDays > 0
          ? `Overdue by ${overdueDays} day${overdueDays === 1 ? "" : "s"}`
          : "Scheduled review due today"
      );
    }

    if (problem.status === "review" || problem.is_difficult) {
      score += 420;
      reasons.push(
        problem.is_difficult ? "Marked difficult" : "Marked Revision Needed"
      );
    }

    if (skippedIds.has(problem.id)) {
      score += 260;
      reasons.push("Previously skipped");
    }

    // Recency penalty if it was still recently assigned/revised
    if (recentlyAssignedIds.has(problem.id)) {
      score -= 650;
    }

    const diffWeight =
      problem.difficulty === "hard"
        ? 150
        : problem.difficulty === "medium"
        ? 100
        : 60;
    score += diffWeight;

    const anchorDate =
      lastRevisedDate ?? problem.solved_date ?? problem.attempted_date;
    if (anchorDate) {
      const ageDays = daysBetween(anchorDate, todayIso);
      score += Math.min(320, ageDays * 16);
      if (reasons.length === 0 && ageDays > 0) {
        reasons.push(
          `Last practiced ${ageDays} day${ageDays === 1 ? "" : "s"} ago`
        );
      }
    }

    // Boost problems with fewer revisions completed so everything rotates fairly
    score += Math.max(0, 140 - revCount * 25);

    // Deterministic daily tie-breaker for natural day-to-day variety
    score += dailyRotationJitter(problem.id, todayIso);

    if (reasons.length === 0) {
      reasons.push(
        revCount === 0
          ? "Fresh rotation · first revision"
          : `Due in rotation (${problem.difficulty})`
      );
    }

    return {
      problem,
      score,
      reason: reasons.slice(0, 2).join(" · "),
      lastRevisedDate,
      revisionCount: revCount,
      nextDueDate,
      isOverdue,
    };
  });

  return scored.sort((a, b) => b.score - a.score);
}

/**
 * Selects the single highest-priority daily revision question from the user's
 * tracked problems using the full cooldown & rotation algorithm.
 */
export function selectDailyRevisionCandidate(
  problems: DsaProblemRow[],
  revisions: DsaRevisionRow[],
  dailyAssignments: DsaDailyRevisionRow[],
  todayIso: string,
  options?: SelectRevisionOptions
): RevisionCandidate | null {
  return (
    selectDailyRevisionCandidates(
      problems,
      revisions,
      dailyAssignments,
      todayIso,
      options
    )[0] ?? null
  );
}

export function computeRevisionCompletionRate(
  dailyAssignments: DsaDailyRevisionRow[]
): {
  completed: number;
  skipped: number;
  totalResolved: number;
  rate: number | null;
} {
  const completed = dailyAssignments.filter(
    (a) => a.status === "completed"
  ).length;
  const skipped = dailyAssignments.filter((a) => a.status === "skipped").length;
  const totalResolved = completed + skipped;
  return {
    completed,
    skipped,
    totalResolved,
    rate: totalResolved > 0 ? Math.round((completed / totalResolved) * 100) : null,
  };
}
