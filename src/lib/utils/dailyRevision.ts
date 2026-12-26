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

function daysBetween(fromIso: string, toIso: string): number {
  const from = parseIsoDate(fromIso).getTime();
  const to = parseIsoDate(toIso).getTime();
  return Math.max(0, Math.round((to - from) / (1000 * 60 * 60 * 24)));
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
 * Selects ONE daily revision question from the user's actual tracked problems.
 * Priority:
 *   1. Overdue scheduled revisions
 *   2. Marked difficult / status = 'review'
 *   3. Previously skipped revisions
 *   4. Older solved/revised questions
 * Avoids repeating yesterday's assigned question when other candidates exist.
 */
export function selectDailyRevisionCandidate(
  problems: DsaProblemRow[],
  revisions: DsaRevisionRow[],
  dailyAssignments: DsaDailyRevisionRow[],
  todayIso: string
): RevisionCandidate | null {
  const eligible = problems.filter(
    (p) =>
      p.status === "solved" || p.status === "review" || p.status === "attempted"
  );
  if (eligible.length === 0) return null;

  const yesterdayIso = addDaysIso(todayIso, -1);
  const yesterdayProblemIds = new Set(
    dailyAssignments
      .filter((a) => a.assigned_date === yesterdayIso && a.status !== "rescheduled")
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

  const nonYesterday = eligible.filter((p) => !yesterdayProblemIds.has(p.id));
  const pool = nonYesterday.length > 0 ? nonYesterday : eligible;

  let best: RevisionCandidate | null = null;

  for (const problem of pool) {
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
      score += 1000 + Math.min(300, overdueDays * 20);
      reasons.push(
        overdueDays > 0
          ? `Overdue by ${overdueDays} day${overdueDays === 1 ? "" : "s"}`
          : "Scheduled review due today"
      );
    }

    if (problem.status === "review" || problem.is_difficult) {
      score += 500;
      reasons.push(
        problem.is_difficult ? "Marked difficult" : "Marked Revision Needed"
      );
    }

    if (skippedIds.has(problem.id)) {
      score += 350;
      reasons.push("Previously skipped");
    }

    const diffWeight =
      problem.difficulty === "hard"
        ? 180
        : problem.difficulty === "medium"
        ? 120
        : 60;
    score += diffWeight;

    const anchorDate =
      lastRevisedDate ?? problem.solved_date ?? problem.attempted_date;
    if (anchorDate) {
      const ageDays = daysBetween(anchorDate, todayIso);
      score += Math.min(300, ageDays * 15);
      if (reasons.length === 0 && ageDays > 0) {
        reasons.push(`Last practiced ${ageDays} day${ageDays === 1 ? "" : "s"} ago`);
      }
    }

    // Slight boost for fewer completed revisions
    score += Math.max(0, 100 - revCount * 20);

    if (reasons.length === 0) {
      reasons.push(
        revCount === 0
          ? "First revision recommended"
          : `Due in rotation (${problem.difficulty})`
      );
    }

    const candidate: RevisionCandidate = {
      problem,
      score,
      reason: reasons.slice(0, 2).join(" · "),
      lastRevisedDate,
      revisionCount: revCount,
      nextDueDate,
      isOverdue,
    };

    if (!best || candidate.score > best.score) {
      best = candidate;
    }
  }

  return best;
}

export function computeRevisionCompletionRate(
  dailyAssignments: DsaDailyRevisionRow[]
): { completed: number; skipped: number; totalResolved: number; rate: number | null } {
  const completed = dailyAssignments.filter((a) => a.status === "completed").length;
  const skipped = dailyAssignments.filter((a) => a.status === "skipped").length;
  const totalResolved = completed + skipped;
  return {
    completed,
    skipped,
    totalResolved,
    rate: totalResolved > 0 ? Math.round((completed / totalResolved) * 100) : null,
  };
}
