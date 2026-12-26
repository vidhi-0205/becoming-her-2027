"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import type { CalendarSourceKind, UnifiedCalendarItem } from "@/lib/queries/calendar";
import { cn } from "@/lib/utils/cn";
import { formatShortDate, parseIsoDate } from "@/lib/utils/habits";

interface DayTimelineViewProps {
  todayIso: string;
  selectedIso: string;
  weekDates: string[];
  itemsByDate: Map<string, UnifiedCalendarItem[]>;
  busyId: string | null;
  onSelectDate: (dateIso: string) => void;
  onAddEventForDate: (dateIso: string) => void;
  onEditEvent: (item: UnifiedCalendarItem) => void;
  onDeleteEvent: (rawId: string) => void;
}

const START_HOUR = 6;
const END_HOUR = 23;
const HOUR_HEIGHT = 56;
const TOTAL_HOURS = END_HOUR - START_HOUR + 1;
const TOTAL_HEIGHT = TOTAL_HOURS * HOUR_HEIGHT;

const WEEKDAY_INITIAL = ["S", "M", "T", "W", "T", "F", "S"];

const SOURCE_DOT_COLOR: Record<CalendarSourceKind, string> = {
  event: "bg-[#b091d8]",
  task: "bg-[#d97c98]",
  assignment: "bg-[#c7a189]",
  exam: "bg-[#c24f72]",
  interview: "bg-[#b5476e]",
  goal: "bg-[#7ea88e]",
  class: "bg-[#e3a884]",
};

const SOURCE_BLOCK_STYLE: Record<CalendarSourceKind, string> = {
  event:
    "bg-[#eee6f9]/90 border-[#c5ace0]/75 text-[#3c2754] dark:bg-[#3f2c52]/90 dark:border-[#a986cc]/50 dark:text-[#f5ecff]",
  task:
    "bg-[#f9dee7]/90 border-[#e5a2b8]/75 text-[#542133] dark:bg-[#4e2638]/90 dark:border-[#d88aa4]/50 dark:text-[#ffebf2]",
  assignment:
    "bg-[#f3eae4]/90 border-[#d5b8a4]/75 text-[#4a362a] dark:bg-[#46332c]/90 dark:border-[#c8a089]/50 dark:text-[#f9eee7]",
  exam:
    "bg-[#f4c7d6]/95 border-[#d37694]/80 text-[#57192d] dark:bg-[#592335]/95 dark:border-[#e285a4]/55 dark:text-[#ffe6ef]",
  interview:
    "bg-[#f5cddc]/95 border-[#cf7396]/80 text-[#551a31] dark:bg-[#572238]/95 dark:border-[#de84a8]/55 dark:text-[#ffe6f0]",
  goal:
    "bg-[#e2f1e8]/90 border-[#9ec5ad]/75 text-[#234732] dark:bg-[#243d32]/90 dark:border-[#78a88b]/50 dark:text-[#e6f7ed]",
  class:
    "bg-[#fae8dc]/90 border-[#e2bfa8]/75 text-[#53331f] dark:bg-[#4a3226]/90 dark:border-[#d4a384]/50 dark:text-[#fff0e6]",
};

const SOURCE_BADGE_TONE: Record<
  CalendarSourceKind,
  "rose" | "lavender" | "champagne" | "sage" | "neutral"
> = {
  event: "lavender",
  task: "champagne",
  assignment: "neutral",
  exam: "rose",
  interview: "rose",
  goal: "sage",
  class: "champagne",
};

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function formatHourLabel(hour: number): string {
  if (hour === 0 || hour === 24) return "12 AM";
  if (hour === 12) return "12 PM";
  return hour > 12 ? `${hour - 12} PM` : `${hour} AM`;
}

function formatTime12(mins: number): string {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

interface PositionedBlock {
  item: UnifiedCalendarItem;
  startMin: number;
  endMin: number;
  col: number;
  colCount: number;
}

function layoutOverlappingBlocks(items: UnifiedCalendarItem[]): PositionedBlock[] {
  const raw = items
    .map((item) => {
      const startMin = item.timeLabel ? parseMinutes(item.timeLabel) : 0;
      const endMin = item.endTimeLabel
        ? Math.max(startMin + 30, parseMinutes(item.endTimeLabel))
        : startMin + 45;
      return { item, startMin, endMin };
    })
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  const clusters: Array<Array<{ item: UnifiedCalendarItem; startMin: number; endMin: number }>> = [];
  let currentCluster: Array<{ item: UnifiedCalendarItem; startMin: number; endMin: number }> = [];
  let clusterEnd = -1;

  for (const entry of raw) {
    if (currentCluster.length === 0 || entry.startMin < clusterEnd) {
      currentCluster.push(entry);
      clusterEnd = Math.max(clusterEnd, entry.endMin);
    } else {
      clusters.push(currentCluster);
      currentCluster = [entry];
      clusterEnd = entry.endMin;
    }
  }
  if (currentCluster.length > 0) clusters.push(currentCluster);

  const result: PositionedBlock[] = [];
  for (const cluster of clusters) {
    const laneEnds: number[] = [];
    const placed: Array<{ item: UnifiedCalendarItem; startMin: number; endMin: number; col: number }> = [];

    for (const entry of cluster) {
      let lane = laneEnds.findIndex((end) => end <= entry.startMin);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(entry.endMin);
      } else {
        laneEnds[lane] = entry.endMin;
      }
      placed.push({ ...entry, col: lane });
    }

    const colCount = Math.max(1, laneEnds.length);
    for (const p of placed) {
      result.push({ ...p, colCount });
    }
  }

  return result;
}

export function DayTimelineView({
  todayIso,
  selectedIso,
  weekDates,
  itemsByDate,
  busyId,
  onSelectDate,
  onAddEventForDate,
  onEditEvent,
  onDeleteEvent,
}: DayTimelineViewProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [nowMinutes, setNowMinutes] = useState<number | null>(null);

  useEffect(() => {
    const update = () => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
    };
    update();
    const id = window.setInterval(update, 30000);
    return () => window.clearInterval(id);
  }, []);

  const dayItems = useMemo(
    () => itemsByDate.get(selectedIso) ?? [],
    [itemsByDate, selectedIso]
  );

  const { timedBlocks, allDayItems } = useMemo(() => {
    const timed: UnifiedCalendarItem[] = [];
    const anytime: UnifiedCalendarItem[] = [];
    for (const item of dayItems) {
      if (item.timeLabel) timed.push(item);
      else anytime.push(item);
    }
    return {
      timedBlocks: layoutOverlappingBlocks(timed),
      allDayItems: anytime,
    };
  }, [dayItems]);

  // Smoothly scroll timeline near first event or current hour
  useEffect(() => {
    if (!scrollRef.current) return;
    let focusHour = 9;
    if (selectedIso === todayIso && nowMinutes !== null) {
      focusHour = Math.max(START_HOUR, nowMinutes / 60 - 1.5);
    } else if (timedBlocks.length > 0) {
      focusHour = Math.max(START_HOUR, timedBlocks[0].startMin / 60 - 0.75);
    }
    scrollRef.current.scrollTo({
      top: (focusHour - START_HOUR) * HOUR_HEIGHT,
      behavior: "smooth",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIso]);

  const hours = Array.from({ length: TOTAL_HOURS }, (_, i) => START_HOUR + i);
  const nowTop =
    selectedIso === todayIso && nowMinutes !== null
      ? ((nowMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
      : null;

  return (
    <Card tone="surface" className="min-w-0 overflow-hidden p-3 sm:p-5 space-y-4">
      {/* Google Calendar–Style 7-Day Horizontal Strip */}
      <div className="grid grid-cols-7 gap-1 border-b border-border/70 pb-3">
        {weekDates.map((dIso) => {
          const d = parseIsoDate(dIso);
          const isSelected = dIso === selectedIso;
          const isToday = dIso === todayIso;
          const count = (itemsByDate.get(dIso) ?? []).length;

          return (
            <button
              key={dIso}
              type="button"
              onClick={() => onSelectDate(dIso)}
              className="group flex min-w-0 flex-col items-center gap-1 rounded-2xl py-1 transition-colors cursor-pointer"
            >
              <span
                className={cn(
                  "text-[10px] font-semibold tracking-wider uppercase",
                  isSelected
                    ? "text-rose-deep"
                    : isToday
                    ? "text-rose"
                    : "text-ink-subtle"
                )}
              >
                {WEEKDAY_INITIAL[d.getDay()]}
              </span>
              <span
                className={cn(
                  "inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full text-xs sm:text-sm font-semibold transition-all duration-200",
                  isSelected
                    ? "bg-rose text-white shadow-sm scale-105"
                    : isToday
                    ? "border border-rose/50 bg-blush/60 text-rose-deep"
                    : "text-ink group-hover:bg-champagne/60"
                )}
              >
                {d.getDate()}
              </span>
              <div className="flex h-1.5 items-center justify-center gap-0.5">
                {count > 0 &&
                  (itemsByDate.get(dIso) ?? []).slice(0, 3).map((item) => (
                    <span
                      key={item.id}
                      className={cn(
                        "h-1 w-1 rounded-full",
                        SOURCE_DOT_COLOR[item.source]
                      )}
                    />
                  ))}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Day Sub-header + Quick Add */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-lg sm:text-xl font-semibold text-ink truncate">
              {formatShortDate(selectedIso)}
            </h3>
            {selectedIso === todayIso && (
              <Badge tone="rose" className="shrink-0">
                Today
              </Badge>
            )}
          </div>
          <p className="text-xs text-ink-subtle">
            {dayItems.length === 0
              ? "Open, peaceful day"
              : `${dayItems.length} scheduled item${dayItems.length === 1 ? "" : "s"}`}
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => onAddEventForDate(selectedIso)}
          className="shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add</span>
        </Button>
      </div>

      {/* All-Day & Anytime Chips */}
      {allDayItems.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border/70 bg-cream/40 px-3 py-2">
          <span className="text-[10px] font-semibold tracking-wider text-ink-subtle uppercase mr-1">
            All day
          </span>
          {allDayItems.map((item) => (
            <div
              key={item.id}
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-surface/90 px-2.5 py-1 text-xs"
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 shrink-0 rounded-full",
                  SOURCE_DOT_COLOR[item.source]
                )}
              />
              <Link
                href={item.href}
                className={cn(
                  "truncate font-medium text-ink hover:text-rose-deep",
                  item.completed && "line-through text-ink-subtle"
                )}
              >
                {item.title}
              </Link>
              <Badge
                tone={SOURCE_BADGE_TONE[item.source]}
                className="hidden sm:inline-flex text-[9px] px-1.5 py-0 capitalize"
              >
                {item.badgeLabel}
              </Badge>
              {item.editableEvent && (
                <button
                  type="button"
                  aria-label={`Edit ${item.title}`}
                  onClick={() => onEditEvent(item)}
                  className="text-ink-subtle hover:text-ink cursor-pointer shrink-0"
                >
                  <Pencil className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Scrollable Hourly Google Calendar Grid */}
      <div
        ref={scrollRef}
        className="relative h-[460px] sm:h-[520px] w-full overflow-x-hidden overflow-y-auto rounded-2xl border border-border/80 bg-white/35 dark:bg-black/15 pr-1 sm:pr-2"
      >
        <div className="relative w-full" style={{ height: TOTAL_HEIGHT }}>
          {/* Hour Lines */}
          {hours.map((hour, idx) => (
            <div
              key={hour}
              className="absolute inset-x-0 flex items-start"
              style={{ top: idx * HOUR_HEIGHT, height: HOUR_HEIGHT }}
            >
              <span className="w-12 sm:w-14 shrink-0 pr-2 text-right text-[10px] font-medium text-ink-subtle -translate-y-1.5 select-none">
                {formatHourLabel(hour)}
              </span>
              <div className="flex-1 border-t border-rose/15" />
            </div>
          ))}

          {/* Live Current-Time Line */}
          {nowTop !== null && nowTop >= 0 && nowTop <= TOTAL_HEIGHT && (
            <div
              className="pointer-events-none absolute left-11 sm:left-13 right-1 z-20 flex items-center"
              style={{ top: nowTop }}
            >
              <span className="now-dot h-2.5 w-2.5 shrink-0 rounded-full bg-rose-deep" />
              <div className="h-[2px] flex-1 bg-gradient-to-r from-rose-deep to-rose/20" />
            </div>
          )}

          {/* Positioned Event Blocks */}
          {timedBlocks.map(({ item, startMin, endMin, col, colCount }) => {
            const clampedStart = Math.max(START_HOUR * 60, startMin);
            const top = ((clampedStart - START_HOUR * 60) / 60) * HOUR_HEIGHT;
            const height = Math.max(
              40,
              ((endMin - clampedStart) / 60) * HOUR_HEIGHT - 3
            );
            const widthPercent = 100 / colCount;
            const leftPercent = col * widthPercent;

            return (
              <div
                key={item.id}
                style={{
                  top,
                  height,
                }}
                className="absolute left-12 sm:left-14 right-1.5 sm:right-2 z-10 pointer-events-none"
              >
                <div
                  style={{
                    width: `calc(${widthPercent}% - 3px)`,
                    marginLeft: `${leftPercent}%`,
                    height: "100%",
                  }}
                  className={cn(
                    "pointer-events-auto flex items-start justify-between gap-1.5 overflow-hidden rounded-xl border px-2.5 py-1.5 shadow-sm backdrop-blur-sm transition-all duration-200 hover:shadow-md",
                    SOURCE_BLOCK_STYLE[item.source],
                    item.completed && "opacity-60"
                  )}
                >
                  <Link href={item.href} className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "truncate text-xs font-semibold leading-tight",
                        item.completed && "line-through"
                      )}
                    >
                      {item.title}
                    </p>
                    <p className="truncate text-[10px] opacity-80 mt-0.5 capitalize">
                      {formatTime12(startMin)}
                      {item.endTimeLabel ? ` – ${formatTime12(endMin)}` : ""}
                      {item.badgeLabel ? ` · ${item.badgeLabel}` : ""}
                    </p>
                  </Link>

                  {item.editableEvent && (
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        aria-label={`Edit ${item.title}`}
                        onClick={() => onEditEvent(item)}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-lg hover:bg-black/10 cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${item.title}`}
                        disabled={busyId === item.rawId}
                        onClick={() => onDeleteEvent(item.rawId)}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-lg hover:bg-black/10 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Subtle Color Legend */}
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 pt-1 text-[10px] sm:text-[11px] text-ink-muted">
        {(
          [
            ["class", "Class"],
            ["task", "Task"],
            ["event", "Event"],
            ["assignment", "Assignment"],
            ["exam", "Exam"],
            ["interview", "Interview"],
            ["goal", "Goal"],
          ] as const
        ).map(([key, label]) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                SOURCE_DOT_COLOR[key]
              )}
            />
            <span>{label}</span>
          </span>
        ))}
      </div>
    </Card>
  );
}
