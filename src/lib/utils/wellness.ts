import type { ExerciseLogRow, WaterLogRow, WellnessLogRow } from "@/types";
import { getRecentIsoDates } from "./habits";

export interface PeriodWellnessSummary {
  daysCount: number;
  totalWaterMl: number;
  avgWaterMl: number;
  waterGoalDaysMet: number;
  totalExerciseMinutes: number;
  activeDays: number;
  avgSleepHours: number | null;
  sleepLoggedDays: number;
}

export function sumWaterForDate(
  waterLogs: Pick<WaterLogRow, "log_date" | "amount_ml">[],
  dateIso: string
): number {
  let sum = 0;
  for (const l of waterLogs) {
    if (l.log_date === dateIso) sum += l.amount_ml;
  }
  return sum;
}

export function sumExerciseForDate(
  exerciseLogs: Pick<ExerciseLogRow, "log_date" | "duration_minutes">[],
  dateIso: string
): number {
  let sum = 0;
  for (const l of exerciseLogs) {
    if (l.log_date === dateIso) sum += l.duration_minutes;
  }
  return sum;
}

export function computePeriodWellnessSummary(
  waterLogs: Pick<WaterLogRow, "log_date" | "amount_ml">[],
  exerciseLogs: Pick<ExerciseLogRow, "log_date" | "duration_minutes">[],
  wellnessLogs: Pick<WellnessLogRow, "log_date" | "sleep_hours">[],
  waterGoalMl: number,
  days: number,
  endDateIso: string
): PeriodWellnessSummary {
  const windowDates = getRecentIsoDates(days, endDateIso);
  const windowSet = new Set(windowDates);

  let totalWaterMl = 0;
  const waterByDay = new Map<string, number>();
  for (const l of waterLogs) {
    if (!windowSet.has(l.log_date)) continue;
    totalWaterMl += l.amount_ml;
    waterByDay.set(l.log_date, (waterByDay.get(l.log_date) ?? 0) + l.amount_ml);
  }

  let waterGoalDaysMet = 0;
  for (const amount of waterByDay.values()) {
    if (amount >= waterGoalMl) waterGoalDaysMet += 1;
  }

  let totalExerciseMinutes = 0;
  const activeDaySet = new Set<string>();
  for (const l of exerciseLogs) {
    if (!windowSet.has(l.log_date)) continue;
    totalExerciseMinutes += l.duration_minutes;
    activeDaySet.add(l.log_date);
  }

  let sleepSum = 0;
  let sleepLoggedDays = 0;
  for (const l of wellnessLogs) {
    if (!windowSet.has(l.log_date)) continue;
    const hrs = Number(l.sleep_hours);
    if (hrs > 0) {
      sleepSum += hrs;
      sleepLoggedDays += 1;
    }
  }

  return {
    daysCount: days,
    totalWaterMl,
    avgWaterMl: Math.round(totalWaterMl / days),
    waterGoalDaysMet,
    totalExerciseMinutes,
    activeDays: activeDaySet.size,
    avgSleepHours:
      sleepLoggedDays > 0
        ? Math.round((sleepSum / sleepLoggedDays) * 10) / 10
        : null,
    sleepLoggedDays,
  };
}
