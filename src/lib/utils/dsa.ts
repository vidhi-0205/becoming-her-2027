import type { DsaProblemRow, DsaRevisionRow } from "@/types";
import { addDaysIso, getRecentIsoDates } from "./habits";

export interface DsaDifficultyStats {
  easy: number;
  medium: number;
  hard: number;
  totalSolved: number;
}

export function computeDifficultyStats(
  problems: DsaProblemRow[]
): DsaDifficultyStats {
  let easy = 0;
  let medium = 0;
  let hard = 0;

  for (const p of problems) {
    if (p.status !== "solved") continue;
    if (p.difficulty === "easy") easy += 1;
    else if (p.difficulty === "medium") medium += 1;
    else if (p.difficulty === "hard") hard += 1;
  }

  return {
    easy,
    medium,
    hard,
    totalSolved: easy + medium + hard,
  };
}

export function getActivityCountByDate(
  problems: DsaProblemRow[],
  revisions: DsaRevisionRow[]
): Map<string, number> {
  const counts = new Map<string, number>();

  for (const p of problems) {
    if (p.status === "solved" && p.solved_date) {
      counts.set(p.solved_date, (counts.get(p.solved_date) ?? 0) + 1);
    }
  }

  for (const r of revisions) {
    const revDate = r.revised_at.slice(0, 10);
    counts.set(revDate, (counts.get(revDate) ?? 0) + 1);
  }

  return counts;
}

export function computeDsaStreaks(
  activityByDate: Map<string, number>,
  todayIso: string
): { currentStreak: number; longestStreak: number; solvedToday: number } {
  const dates = Array.from(activityByDate.entries())
    .filter(([, count]) => count > 0)
    .map(([d]) => d)
    .sort();

  const dateSet = new Set(dates);
  const solvedToday = activityByDate.get(todayIso) ?? 0;

  let currentStreak = 0;
  let cursor = dateSet.has(todayIso) ? todayIso : addDaysIso(todayIso, -1);
  while (dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysIso(cursor, -1);
  }

  let longestStreak = 0;
  let running = 0;
  let prev: string | null = null;
  for (const d of dates) {
    if (prev && addDaysIso(prev, 1) === d) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prev = d;
  }

  return { currentStreak, longestStreak, solvedToday };
}

export interface HeatmapCell {
  date: string;
  count: number;
}

export function buildActivityHeatmap(
  activityByDate: Map<string, number>,
  days: number,
  todayIso: string
): HeatmapCell[] {
  return getRecentIsoDates(days, todayIso).map((date) => ({
    date,
    count: activityByDate.get(date) ?? 0,
  }));
}

export interface TopicProgressStat {
  topic: string;
  solved: number;
  total: number;
  percentage: number;
}

export function computeTopicProgress(
  problems: DsaProblemRow[]
): TopicProgressStat[] {
  const byTopic = new Map<string, { solved: number; total: number }>();

  for (const p of problems) {
    const entry = byTopic.get(p.topic) ?? { solved: 0, total: 0 };
    entry.total += 1;
    if (p.status === "solved") entry.solved += 1;
    byTopic.set(p.topic, entry);
  }

  return Array.from(byTopic.entries())
    .map(([topic, stats]) => ({
      topic,
      solved: stats.solved,
      total: stats.total,
      percentage:
        stats.total > 0 ? Math.round((stats.solved / stats.total) * 100) : 0,
    }))
    .sort((a, b) => b.solved - a.solved || b.total - a.total);
}

export interface UpcomingRevisionItem {
  revision: DsaRevisionRow;
  problemTitle: string;
  topic: string;
  difficulty: DsaProblemRow["difficulty"];
  isDueOrOverdue: boolean;
}

export function getUpcomingRevisions(
  revisions: DsaRevisionRow[],
  problems: DsaProblemRow[],
  todayIso: string
): UpcomingRevisionItem[] {
  const problemMap = new Map(problems.map((p) => [p.id, p]));
  // Keep latest revision per problem to determine its next review date
  const latestByProblem = new Map<string, DsaRevisionRow>();

  for (const rev of revisions) {
    const existing = latestByProblem.get(rev.problem_id);
    if (!existing || rev.revised_at > existing.revised_at) {
      latestByProblem.set(rev.problem_id, rev);
    }
  }

  const items: UpcomingRevisionItem[] = [];
  for (const rev of latestByProblem.values()) {
    if (!rev.next_review_date) continue;
    const problem = problemMap.get(rev.problem_id);
    if (!problem) continue;
    items.push({
      revision: rev,
      problemTitle: problem.title,
      topic: problem.topic,
      difficulty: problem.difficulty,
      isDueOrOverdue: rev.next_review_date <= todayIso,
    });
  }

  return items.sort((a, b) =>
    (a.revision.next_review_date ?? "").localeCompare(
      b.revision.next_review_date ?? ""
    )
  );
}
