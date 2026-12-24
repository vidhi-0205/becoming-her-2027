export function parseIsoDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const d = parseIsoDate(isoDate);
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

export function getRecentIsoDates(count: number, endDateIso: string): string[] {
  const dates: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    dates.push(addDaysIso(endDateIso, -i));
  }
  return dates;
}

export function formatShortDayLabel(isoDate: string): string {
  return new Intl.DateTimeFormat("en-US", { weekday: "short" })
    .format(parseIsoDate(isoDate))
    .slice(0, 2);
}

export function formatShortDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return isoDate;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(year, month - 1, day));
}

export interface HabitStats {
  completedToday: boolean;
  currentStreak: number;
  longestStreak: number;
  weeklyCompleted: number;
  weeklyTotal: number;
  weeklyRate: number;
  monthlyCompleted: number;
  monthlyTotal: number;
  monthlyRate: number;
}

/**
 * Computes real streak and consistency metrics strictly from persisted habit_logs.
 */
export function computeHabitStats(
  completedDateList: string[],
  todayIso: string
): HabitStats {
  const uniqueDates = Array.from(new Set(completedDateList)).sort();
  const dateSet = new Set(uniqueDates);
  const completedToday = dateSet.has(todayIso);

  // Current streak: count backwards from today, or from yesterday if today isn't logged yet
  let currentStreak = 0;
  let cursor = completedToday ? todayIso : addDaysIso(todayIso, -1);
  while (dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysIso(cursor, -1);
  }

  // Longest streak across all logged dates
  let longestStreak = 0;
  let running = 0;
  let prevDate: string | null = null;
  for (const iso of uniqueDates) {
    if (prevDate && addDaysIso(prevDate, 1) === iso) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) {
      longestStreak = running;
    }
    prevDate = iso;
  }

  // Weekly consistency (rolling 7 days ending today)
  const last7 = getRecentIsoDates(7, todayIso);
  const weeklyCompleted = last7.filter((d) => dateSet.has(d)).length;
  const weeklyTotal = 7;
  const weeklyRate = Math.round((weeklyCompleted / weeklyTotal) * 100);

  // Monthly consistency (rolling 30 days ending today)
  const last30 = getRecentIsoDates(30, todayIso);
  const monthlyCompleted = last30.filter((d) => dateSet.has(d)).length;
  const monthlyTotal = 30;
  const monthlyRate = Math.round((monthlyCompleted / monthlyTotal) * 100);

  return {
    completedToday,
    currentStreak,
    longestStreak,
    weeklyCompleted,
    weeklyTotal,
    weeklyRate,
    monthlyCompleted,
    monthlyTotal,
    monthlyRate,
  };
}
