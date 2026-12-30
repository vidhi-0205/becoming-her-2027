import type { TaskRow } from "@/types";

export const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const WEEKLY_TAG_REGEX = /\[weekly:([0-6])\]/;

export function isDailyTask(notes: string | null | undefined): boolean {
  return Boolean(notes?.includes("[daily]"));
}

export function getLocalDateIsoFromTimestamp(timestamp: string): string {
  const d = new Date(timestamp);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Determines whether a task counts as completed on a given local date (YYYY-MM-DD).
 *
 * - Normal tasks stay completed once marked complete.
 * - Daily recurring tasks ([daily]) only count as completed on the day they were
 *   actually checked off; as soon as a new day arrives they automatically appear
 *   unchecked again.
 */
export function isTaskCompletedForDate(
  task: Pick<TaskRow, "status" | "completed_at" | "notes">,
  dateIso: string
): boolean {
  if (task.status !== "completed") return false;
  if (!isDailyTask(task.notes)) return true;
  if (!task.completed_at || !dateIso) return false;
  return getLocalDateIsoFromTimestamp(task.completed_at) === dateIso;
}

/**
 * Extracts the recurring weekday (0=Sun .. 6=Sat) from `[weekly:N]` in notes.
 */
export function getWeeklyEventDay(notes: string | null | undefined): number | null {
  if (!notes) return null;
  const match = notes.match(WEEKLY_TAG_REGEX);
  return match ? Number(match[1]) : null;
}

/**
 * Adds, updates, or removes the `[weekly:N]` recurrence tag inside notes.
 */
export function setWeeklyEventTag(
  notes: string | null | undefined,
  dayOfWeek: number | null
): string | null {
  const cleaned = (notes ?? "").replace(/\[weekly:[0-6]\]/g, "").trim();
  if (dayOfWeek === null || dayOfWeek < 0 || dayOfWeek > 6) {
    return cleaned || null;
  }
  const tag = `[weekly:${dayOfWeek}]`;
  return cleaned ? `${cleaned} ${tag}` : tag;
}

export function stripRecurrenceTags(notes: string | null | undefined): string {
  if (!notes) return "";
  return notes
    .replace(/\[daily\]/g, "")
    .replace(/\[weekly:[0-6]\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
