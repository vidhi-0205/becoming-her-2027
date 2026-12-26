"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button, Input, Select, Textarea } from "@/components/ui";
import { DEFAULT_DSA_TOPICS, DSA_PLATFORMS } from "@/lib/constants/striverA2z";
import { normalizeProblemSlug } from "@/lib/utils/leetcodeCsv";
import type { DsaProblemRow, LeetCodeDifficulty, ProblemStatus } from "@/types";

export interface ProblemFormValues {
  title: string;
  platform: string;
  topic: string;
  difficulty: LeetCodeDifficulty;
  status: ProblemStatus;
  solved_date: string;
  attempted_date: string;
  problem_url: string;
  problem_slug: string | null;
  solution_url: string;
  notes: string;
  is_difficult: boolean;
  is_striver_a2z: boolean;
  striver_step: string;
}

interface ProblemFormProps {
  initialProblem?: DsaProblemRow | null;
  defaultDate: string;
  existingSlugs?: Set<string>;
  submitting: boolean;
  errorMessage?: string | null;
  onSubmit: (values: ProblemFormValues) => Promise<void>;
  onCancel?: () => void;
}

export function ProblemForm({
  initialProblem,
  defaultDate,
  existingSlugs,
  submitting,
  errorMessage,
  onSubmit,
  onCancel,
}: ProblemFormProps) {
  const [title, setTitle] = useState(initialProblem?.title ?? "");
  const [platform, setPlatform] = useState(
    initialProblem?.platform ?? "LeetCode"
  );
  const [topic, setTopic] = useState(
    initialProblem?.topic ?? DEFAULT_DSA_TOPICS[0]
  );
  const [difficulty, setDifficulty] = useState<LeetCodeDifficulty>(
    initialProblem?.difficulty ?? "medium"
  );
  const [status, setStatus] = useState<ProblemStatus>(
    initialProblem?.status ?? "solved"
  );
  const [solvedDate, setSolvedDate] = useState(
    initialProblem?.solved_date ?? defaultDate
  );
  const [attemptedDate, setAttemptedDate] = useState(
    initialProblem?.attempted_date ?? defaultDate
  );
  const [problemUrl, setProblemUrl] = useState(
    initialProblem?.problem_url ?? ""
  );
  const [solutionUrl, setSolutionUrl] = useState(
    initialProblem?.solution_url ?? ""
  );
  const [notes, setNotes] = useState(initialProblem?.notes ?? "");
  const [isDifficult, setIsDifficult] = useState(
    initialProblem?.is_difficult ?? false
  );
  const [isStriver, setIsStriver] = useState(
    initialProblem?.is_striver_a2z ?? false
  );
  const [striverStep, setStriverStep] = useState(
    initialProblem?.striver_step ?? ""
  );
  const [localError, setLocalError] = useState<string | null>(null);

  const computedSlug = normalizeProblemSlug(problemUrl, title);
  const isDuplicateSlug =
    Boolean(computedSlug) &&
    existingSlugs?.has(computedSlug!) &&
    computedSlug !== initialProblem?.problem_slug;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!title.trim()) {
      setLocalError("Please enter a problem name.");
      return;
    }
    if (isDuplicateSlug) {
      setLocalError(
        `A problem with slug "${computedSlug}" already exists in your tracker.`
      );
      return;
    }

    await onSubmit({
      title: title.trim(),
      platform,
      topic: topic.trim() || "Arrays & Hashing",
      difficulty,
      status,
      solved_date: status === "solved" ? solvedDate : "",
      attempted_date: status === "attempted" ? attemptedDate : "",
      problem_url: problemUrl.trim(),
      problem_slug: computedSlug,
      solution_url: solutionUrl.trim(),
      notes: notes.trim(),
      is_difficult: isDifficult,
      is_striver_a2z: isStriver,
      striver_step: isStriver ? striverStep.trim() : "",
    });
  };

  const displayError = localError || errorMessage;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {displayError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose/30 bg-blush/70 px-3.5 py-2.5 text-xs text-rose-deep"
        >
          {displayError}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <Input
            id={initialProblem ? `edit-p-title-${initialProblem.id}` : "new-p-title"}
            label="Problem Name"
            placeholder="e.g., Longest Increasing Subsequence"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={submitting}
            required
          />
        </div>

        <Select
          id={initialProblem ? `edit-p-plat-${initialProblem.id}` : "new-p-plat"}
          label="Platform"
          value={platform}
          onChange={(e) => setPlatform(e.target.value)}
          disabled={submitting}
        >
          {DSA_PLATFORMS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </Select>

        <Select
          id={initialProblem ? `edit-p-topic-${initialProblem.id}` : "new-p-topic"}
          label="Topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          disabled={submitting}
        >
          {DEFAULT_DSA_TOPICS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Select
          id={initialProblem ? `edit-p-diff-${initialProblem.id}` : "new-p-diff"}
          label="Difficulty"
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value as LeetCodeDifficulty)}
          disabled={submitting}
        >
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </Select>

        <Select
          id={initialProblem ? `edit-p-status-${initialProblem.id}` : "new-p-status"}
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value as ProblemStatus)}
          disabled={submitting}
        >
          <option value="solved">Solved</option>
          <option value="review">Revision Needed</option>
          <option value="attempted">Attempted</option>
          <option value="unsolved">Not Started</option>
        </Select>

        {status === "attempted" ? (
          <Input
            id={initialProblem ? `edit-p-att-${initialProblem.id}` : "new-p-att"}
            type="date"
            label="Attempted Date"
            value={attemptedDate}
            onChange={(e) => setAttemptedDate(e.target.value)}
            disabled={submitting}
          />
        ) : (
          <Input
            id={initialProblem ? `edit-p-date-${initialProblem.id}` : "new-p-date"}
            type="date"
            label="Solved Date"
            value={solvedDate}
            onChange={(e) => setSolvedDate(e.target.value)}
            disabled={submitting || status !== "solved"}
          />
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          id={initialProblem ? `edit-p-url-${initialProblem.id}` : "new-p-url"}
          type="url"
          label="LeetCode / Problem Link"
          placeholder="https://leetcode.com/problems/..."
          value={problemUrl}
          onChange={(e) => setProblemUrl(e.target.value)}
          disabled={submitting}
          hint={
            computedSlug
              ? isDuplicateSlug
                ? `⚠ Duplicate slug detected: "${computedSlug}"`
                : `Normalized slug: ${computedSlug}`
              : undefined
          }
        />
        <Input
          id={initialProblem ? `edit-p-sol-${initialProblem.id}` : "new-p-sol"}
          type="url"
          label="Solution / Notes Link (optional)"
          placeholder="https://github.com/..."
          value={solutionUrl}
          onChange={(e) => setSolutionUrl(e.target.value)}
          disabled={submitting}
        />
      </div>

      <div className="flex flex-wrap items-center gap-5">
        <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={isDifficult}
            onChange={(e) => setIsDifficult(e.target.checked)}
            className="h-4 w-4 rounded border-border accent-rose"
          />
          <span>Mark as difficult (prioritized for revision)</span>
        </label>

        <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={isStriver}
            onChange={(e) => setIsStriver(e.target.checked)}
            className="h-4 w-4 rounded border-border accent-rose"
          />
          <span>Striver A2Z Sheet</span>
        </label>
      </div>

      {isStriver && (
        <Input
          id={initialProblem ? `edit-p-step-${initialProblem.id}` : "new-p-step"}
          placeholder="e.g., Step 16 · Dynamic Programming"
          value={striverStep}
          onChange={(e) => setStriverStep(e.target.value)}
          disabled={submitting}
          className="h-9 max-w-md"
        />
      )}

      <Textarea
        id={initialProblem ? `edit-p-notes-${initialProblem.id}` : "new-p-notes"}
        label="Approach & Takeaways"
        placeholder="Key intuition, time/space complexity, edge cases..."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        disabled={submitting}
        className="min-h-[68px]"
      />

      <div className="flex items-center justify-end gap-2.5">
        {onCancel && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCancel}
            disabled={submitting}
          >
            Cancel
          </Button>
        )}
        <Button type="submit" size="sm" disabled={submitting || Boolean(isDuplicateSlug)}>
          {submitting ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{initialProblem ? "Saving..." : "Logging..."}</span>
            </>
          ) : (
            <span>{initialProblem ? "Save Changes" : "Log Problem"}</span>
          )}
        </Button>
      </div>
    </form>
  );
}
