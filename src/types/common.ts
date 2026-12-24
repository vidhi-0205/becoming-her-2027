export type LifePillarId =
  | "overview"
  | "career"
  | "dsa"
  | "college"
  | "wellness"
  | "habits"
  | "vision";

export type NavSectionId =
  | "dashboard"
  | "planner"
  | "habits"
  | "goals"
  | "dsa"
  | "placements"
  | "college"
  | "wellness"
  | "glow-up"
  | "calendar"
  | "analytics"
  | "settings";

export type PriorityLevel = "low" | "medium" | "high";

export type TaskStatus = "pending" | "in_progress" | "completed" | "archived";

export interface DailyIntention {
  id: string;
  date: string; // YYYY-MM-DD
  focusWord: string;
  affirmation: string;
  topPriority: string;
  updatedAt: string;
}

export interface NavItemConfig {
  id: NavSectionId;
  label: string;
  shortLabel: string;
  href: string;
  group: "core" | "growth" | "life" | "system";
  description: string;
}
