"use client";

import { useMemo } from "react";
import { Check } from "lucide-react";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { STRIVER_A2Z_SHEET, type StriverSheetItem } from "@/lib/constants/striverA2z";
import { cn } from "@/lib/utils/cn";
import type { DsaProblemRow } from "@/types";

interface StriverChecklistProps {
  problems: DsaProblemRow[];
  busyKey: string | null;
  onToggleItem: (item: StriverSheetItem, existing: DsaProblemRow | null) => Promise<void>;
}

const DIFF_TONE: Record<StriverSheetItem["difficulty"], "sage" | "rose" | "lavender"> = {
  easy: "sage",
  medium: "rose",
  hard: "lavender",
};

export function StriverChecklist({
  problems,
  busyKey,
  onToggleItem,
}: StriverChecklistProps) {
  const problemsByTitle = useMemo(() => {
    const map = new Map<string, DsaProblemRow>();
    for (const p of problems) {
      map.set(p.title.toLowerCase(), p);
    }
    return map;
  }, [problems]);

  const grouped = useMemo(() => {
    const map = new Map<string, StriverSheetItem[]>();
    for (const item of STRIVER_A2Z_SHEET) {
      const list = map.get(item.step) ?? [];
      list.push(item);
      map.set(item.step, list);
    }
    return Array.from(map.entries());
  }, []);

  const totalItems = STRIVER_A2Z_SHEET.length;
  const completedCount = STRIVER_A2Z_SHEET.filter((item) => {
    const existing = problemsByTitle.get(item.title.toLowerCase());
    return existing?.status === "solved";
  }).length;
  const pct = Math.round((completedCount / totalItems) * 100);

  return (
    <Card tone="surface">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Striver A2Z Sheet Checklist</CardTitle>
            <CardDescription>
              Checking a problem saves it directly into your Supabase DSA problem log.
            </CardDescription>
          </div>
          <Badge tone="rose">
            {completedCount}/{totalItems} · {pct}%
          </Badge>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-champagne">
          <div
            className="h-full rounded-full bg-rose transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {grouped.map(([step, items]) => {
          const stepDone = items.filter(
            (item) => problemsByTitle.get(item.title.toLowerCase())?.status === "solved"
          ).length;

          return (
            <div key={step} className="space-y-2.5">
              <div className="flex items-center justify-between border-b border-border/70 pb-1.5">
                <h4 className="font-display text-lg font-semibold text-ink">
                  {step}
                </h4>
                <span className="text-xs text-ink-subtle">
                  {stepDone}/{items.length} solved
                </span>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {items.map((item) => {
                  const existing =
                    problemsByTitle.get(item.title.toLowerCase()) ?? null;
                  const isSolved = existing?.status === "solved";
                  const key = `striver:${item.title}`;

                  return (
                    <button
                      key={item.title}
                      type="button"
                      disabled={busyKey === key}
                      onClick={() => onToggleItem(item, existing)}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors disabled:opacity-50 cursor-pointer",
                        isSolved
                          ? "border-sage/30 bg-sage/10"
                          : "border-border bg-cream/50 hover:border-border-strong"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                            isSolved
                              ? "border-sage bg-sage text-surface"
                              : "border-border-strong bg-surface text-transparent"
                          )}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                        </span>
                        <div className="min-w-0">
                          <p
                            className={cn(
                              "truncate text-sm font-medium text-ink",
                              isSolved && "line-through text-ink-muted"
                            )}
                          >
                            {item.title}
                          </p>
                          <p className="text-[11px] text-ink-subtle">
                            {item.platform}
                          </p>
                        </div>
                      </div>
                      <Badge tone={DIFF_TONE[item.difficulty]}>
                        {item.difficulty}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
