export type LeetCodeDifficulty = "easy" | "medium" | "hard";

export type ProblemStatus = "unsolved" | "attempted" | "solved" | "review";

export interface LeetCodeProblem {
  id: string;
  number?: number;
  title: string;
  topic: string;
  difficulty: LeetCodeDifficulty;
  status: ProblemStatus;
  pattern?: string;
  timeSpentMinutes?: number;
  lastPracticedAt?: string;
  notes?: string;
  url?: string;
}

export interface DsaTopicProgress {
  topic: string;
  solvedCount: number;
  targetCount: number;
  confidence: 1 | 2 | 3 | 4 | 5;
}
