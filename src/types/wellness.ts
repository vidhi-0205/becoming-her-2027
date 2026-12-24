export type RoutineTimeOfDay = "morning" | "evening" | "weekly";

export interface SkincareStep {
  id: string;
  name: string;
  product?: string;
  timeOfDay: RoutineTimeOfDay;
  order: number;
  activeIngredients?: string[];
}

export interface WellnessDailyLog {
  date: string; // YYYY-MM-DD
  waterGlasses: number;
  sleepHours: number;
  movementMinutes: number;
  moodScore: 1 | 2 | 3 | 4 | 5;
  morningSkincareDone: boolean;
  eveningSkincareDone: boolean;
  notes?: string;
}
