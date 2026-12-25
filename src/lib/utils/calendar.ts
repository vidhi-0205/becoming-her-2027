import { addDaysIso, parseIsoDate, toIsoDate } from "./habits";

/**
 * Returns the 42 (6×7) ISO date cells for a Monday-first monthly calendar grid.
 */
export function getMonthGridDates(year: number, monthIndex: number): string[] {
  const firstDay = new Date(year, monthIndex, 1);
  // Convert JS Sun=0..Sat=6 to Mon=0..Sun=6
  const offset = (firstDay.getDay() + 6) % 7;
  const startIso = addDaysIso(toIsoDate(firstDay), -offset);

  const cells: string[] = [];
  for (let i = 0; i < 42; i++) {
    cells.push(addDaysIso(startIso, i));
  }
  return cells;
}

/**
 * Returns the 7 ISO dates (Mon..Sun) of the week containing anchorIso.
 */
export function getWeekDates(anchorIso: string): string[] {
  const d = parseIsoDate(anchorIso);
  const offset = (d.getDay() + 6) % 7;
  const mondayIso = addDaysIso(anchorIso, -offset);
  return Array.from({ length: 7 }, (_, i) => addDaysIso(mondayIso, i));
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, monthIndex, 1));
}
