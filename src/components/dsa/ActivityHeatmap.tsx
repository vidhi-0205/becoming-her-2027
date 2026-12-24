import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { cn } from "@/lib/utils/cn";
import type { HeatmapCell } from "@/lib/utils/dsa";
import { formatShortDate } from "@/lib/utils/habits";

interface ActivityHeatmapProps {
  cells: HeatmapCell[];
  title?: string;
  description?: string;
}

function getIntensityClass(count: number): string {
  if (count <= 0) return "bg-champagne/55 border-border/60";
  if (count === 1) return "bg-blush border-rose/25";
  if (count === 2) return "bg-rose/45 border-rose/40";
  if (count === 3) return "bg-rose/75 border-rose-deep/40";
  return "bg-rose-deep border-rose-deep";
}

export function ActivityHeatmap({
  cells,
  title = "Activity Heatmap",
  description = "Problems solved and revisions completed over the past 90 days.",
}: ActivityHeatmapProps) {
  const totalActivity = cells.reduce((sum, c) => sum + c.count, 0);

  return (
    <Card tone="surface">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-ink-subtle">
            <span>Less</span>
            <span className="h-3 w-3 rounded-[3px] border bg-champagne/55 border-border/60" />
            <span className="h-3 w-3 rounded-[3px] border bg-blush border-rose/25" />
            <span className="h-3 w-3 rounded-[3px] border bg-rose/45 border-rose/40" />
            <span className="h-3 w-3 rounded-[3px] border bg-rose/75 border-rose-deep/40" />
            <span className="h-3 w-3 rounded-[3px] border bg-rose-deep border-rose-deep" />
            <span>More</span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {cells.length === 0 ? (
          <p className="text-xs text-ink-subtle">Loading activity grid...</p>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {cells.map((cell) => (
                <div
                  key={cell.date}
                  title={`${formatShortDate(cell.date)}: ${cell.count} ${
                    cell.count === 1 ? "activity" : "activities"
                  }`}
                  className={cn(
                    "h-4 w-4 rounded-[4px] border transition-transform hover:scale-125",
                    getIntensityClass(cell.count)
                  )}
                />
              ))}
            </div>
            <p className="text-xs text-ink-muted">
              {totalActivity === 0
                ? "No solved problems or revisions logged in this window yet."
                : `${totalActivity} total ${
                    totalActivity === 1 ? "entry" : "entries"
                  } logged across the last ${cells.length} days.`}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
