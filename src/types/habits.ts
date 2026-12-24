export type HabitFrequency = "daily" | "weekdays" | "weekends" | "weekly";

export interface Habit {
  id: string;
  title: string;
  category: "mindset" | "health" | "career" | "study" | "lifestyle";
  frequency: HabitFrequency;
  targetStreak: number;
  createdAt: string;
  archived?: boolean;
}

export interface HabitLog {
  date: string; // YYYY-MM-DD
  completedHabitIds: string[];
}
