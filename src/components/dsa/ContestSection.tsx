"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2, Trophy, X } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Select,
} from "@/components/ui";
import { DSA_PLATFORMS } from "@/lib/constants/striverA2z";
import type { DsaContestInsertInput } from "@/lib/queries/dsa";
import { formatShortDate } from "@/lib/utils/habits";
import type { DsaContestRow } from "@/types";

interface ContestSectionProps {
  contests: DsaContestRow[];
  defaultDate: string;
  busyKey: string | null;
  onAddContest: (payload: DsaContestInsertInput) => Promise<boolean>;
  onDeleteContest: (contestId: string) => Promise<void>;
}

export function ContestSection({
  contests,
  defaultDate,
  busyKey,
  onAddContest,
  onDeleteContest,
}: ContestSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [contestName, setContestName] = useState("");
  const [platform, setPlatform] = useState("LeetCode");
  const [contestDate, setContestDate] = useState(defaultDate);
  const [rank, setRank] = useState("");
  const [ratingAfter, setRatingAfter] = useState("");
  const [ratingChange, setRatingChange] = useState("");
  const [solved, setSolved] = useState("0");
  const [total, setTotal] = useState("4");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!contestName.trim()) {
      setError("Please enter a contest name.");
      return;
    }

    setSubmitting(true);
    const ok = await onAddContest({
      contest_name: contestName.trim(),
      platform,
      contest_date: contestDate || defaultDate,
      rank: rank ? Number(rank) : null,
      rating_after: ratingAfter ? Number(ratingAfter) : null,
      rating_change: ratingChange ? Number(ratingChange) : null,
      problems_solved: Math.max(0, Number(solved) || 0),
      total_problems: Math.max(1, Number(total) || 4),
    });
    setSubmitting(false);

    if (ok) {
      setContestName("");
      setRank("");
      setRatingAfter("");
      setRatingChange("");
      setSolved("0");
      setTotal("4");
      setShowForm(false);
    }
  };

  return (
    <Card tone="surface">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Contest Participation History</CardTitle>
            <CardDescription>
              Log weekly contests, ranks, problems solved, and rating deltas.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowForm((prev) => !prev)}
          >
            {showForm ? (
              <>
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" />
                <span>Log Contest</span>
              </>
            )}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="space-y-3 rounded-2xl border border-border bg-champagne/40 p-4"
          >
            {error && (
              <p role="alert" className="text-xs text-rose-deep">
                {error}
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                id="contest-name"
                label="Contest Name"
                placeholder="e.g., Weekly Contest 430"
                value={contestName}
                onChange={(e) => setContestName(e.target.value)}
                disabled={submitting}
                required
              />
              <Select
                id="contest-platform"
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
              <Input
                id="contest-date"
                type="date"
                label="Date"
                value={contestDate}
                onChange={(e) => setContestDate(e.target.value)}
                disabled={submitting}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-5">
              <Input
                id="contest-solved"
                type="number"
                min={0}
                label="Solved"
                value={solved}
                onChange={(e) => setSolved(e.target.value)}
                disabled={submitting}
              />
              <Input
                id="contest-total"
                type="number"
                min={1}
                label="Total"
                value={total}
                onChange={(e) => setTotal(e.target.value)}
                disabled={submitting}
              />
              <Input
                id="contest-rank"
                type="number"
                min={1}
                label="Rank"
                placeholder="Optional"
                value={rank}
                onChange={(e) => setRank(e.target.value)}
                disabled={submitting}
              />
              <Input
                id="contest-rating"
                type="number"
                min={0}
                label="Rating After"
                placeholder="Optional"
                value={ratingAfter}
                onChange={(e) => setRatingAfter(e.target.value)}
                disabled={submitting}
              />
              <Input
                id="contest-delta"
                type="number"
                label="Rating Δ"
                placeholder="+24 / -10"
                value={ratingChange}
                onChange={(e) => setRatingChange(e.target.value)}
                disabled={submitting}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save Contest</span>
                )}
              </Button>
            </div>
          </form>
        )}

        {contests.length === 0 ? (
          <EmptyState
            title="No contests logged yet"
            description="Record your LeetCode Weekly, Biweekly, or Codeforces rounds to track growth over 2027."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-[11px] font-medium tracking-wider text-ink-subtle uppercase">
                  <th className="py-2.5 pr-4">Contest</th>
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Solved</th>
                  <th className="py-2.5 pr-4">Rank</th>
                  <th className="py-2.5 pr-4">Rating</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {contests.map((contest) => (
                  <tr key={contest.id}>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <Trophy className="h-3.5 w-3.5 text-rose-deep shrink-0" />
                        <div>
                          <p className="font-medium text-ink">
                            {contest.contest_name}
                          </p>
                          <p className="text-[11px] text-ink-subtle">
                            {contest.platform}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-ink-muted whitespace-nowrap">
                      {formatShortDate(contest.contest_date)}
                    </td>
                    <td className="py-3 pr-4 font-medium text-ink">
                      {contest.problems_solved}/{contest.total_problems}
                    </td>
                    <td className="py-3 pr-4 text-ink-muted">
                      {contest.rank ? `#${contest.rank}` : "—"}
                    </td>
                    <td className="py-3 pr-4">
                      {contest.rating_after !== null ? (
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-ink">
                            {contest.rating_after}
                          </span>
                          {contest.rating_change !== null && (
                            <Badge
                              tone={
                                contest.rating_change >= 0 ? "sage" : "rose"
                              }
                            >
                              {contest.rating_change >= 0
                                ? `+${contest.rating_change}`
                                : contest.rating_change}
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <span className="text-ink-subtle">—</span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        aria-label={`Delete ${contest.contest_name}`}
                        disabled={busyKey === `contest-del-${contest.id}`}
                        onClick={() => onDeleteContest(contest.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-blush/70 hover:text-rose-deep disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
