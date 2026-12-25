import type { AttendanceLogRow } from "@/types";

export interface AttendanceSummary {
  present: number;
  absent: number;
  cancelled: number;
  excused: number;
  totalConducted: number; // present + absent (cancelled & excused excluded from denominator)
  percentage: number | null; // null when no conducted sessions yet
  isBelowTarget: boolean;
  classesNeededForTarget: number; // consecutive classes to attend to reach target
  classesCanMiss: number; // additional classes missable while staying >= target
}

/**
 * Computes exact subject-wise attendance from persisted attendance_logs.
 * - Supports multiple sessions on the same date (counts every row individually).
 * - Cancelled and excused sessions do NOT penalize attendance percentage.
 */
export function computeAttendanceSummary(
  logs: Pick<AttendanceLogRow, "status">[],
  targetPercentage = 75
): AttendanceSummary {
  let present = 0;
  let absent = 0;
  let cancelled = 0;
  let excused = 0;

  for (const log of logs) {
    if (log.status === "present") present += 1;
    else if (log.status === "absent") absent += 1;
    else if (log.status === "cancelled") cancelled += 1;
    else if (log.status === "excused") excused += 1;
  }

  const totalConducted = present + absent;
  if (totalConducted === 0) {
    return {
      present,
      absent,
      cancelled,
      excused,
      totalConducted: 0,
      percentage: null,
      isBelowTarget: false,
      classesNeededForTarget: 0,
      classesCanMiss: 0,
    };
  }

  const percentage = Math.round((present / totalConducted) * 1000) / 10; // 1 decimal
  const targetRatio = targetPercentage / 100;
  const isBelowTarget = present / totalConducted < targetRatio;

  let classesNeededForTarget = 0;
  let classesCanMiss = 0;

  if (targetRatio > 0 && targetRatio < 1) {
    if (isBelowTarget) {
      // (present + x) / (totalConducted + x) >= targetRatio
      // => x >= (targetRatio * totalConducted - present) / (1 - targetRatio)
      classesNeededForTarget = Math.max(
        0,
        Math.ceil((targetRatio * totalConducted - present) / (1 - targetRatio))
      );
    } else {
      // present / (totalConducted + y) >= targetRatio
      // => y <= (present - targetRatio * totalConducted) / targetRatio
      classesCanMiss = Math.max(
        0,
        Math.floor((present - targetRatio * totalConducted) / targetRatio)
      );
    }
  } else if (targetRatio === 1 && isBelowTarget) {
    classesNeededForTarget = Infinity;
  }

  return {
    present,
    absent,
    cancelled,
    excused,
    totalConducted,
    percentage,
    isBelowTarget,
    classesNeededForTarget,
    classesCanMiss,
  };
}

/**
 * Returns the next available session_number for a given (course_id, session_date)
 * so multiple classes of the same subject on one day never collide.
 */
export function getNextSessionNumber(
  logs: Pick<AttendanceLogRow, "course_id" | "session_date" | "session_number">[],
  courseId: string,
  sessionDate: string
): number {
  let maxNum = 0;
  for (const log of logs) {
    if (log.course_id === courseId && log.session_date === sessionDate) {
      if (log.session_number > maxNum) {
        maxNum = log.session_number;
      }
    }
  }
  return maxNum + 1;
}
