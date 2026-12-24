import type { PriorityLevel } from "./common";

export type ApplicationStage =
  | "saved"
  | "applied"
  | "oa"
  | "interview"
  | "offer"
  | "rejected";

export interface PlacementApplication {
  id: string;
  company: string;
  role: string;
  location: string;
  stage: ApplicationStage;
  priority: PriorityLevel;
  appliedDate?: string;
  nextStepDate?: string;
  compensation?: string;
  notes?: string;
  url?: string;
  updatedAt: string;
}

export interface CareerMilestone {
  id: string;
  title: string;
  targetDate: string;
  completed: boolean;
  category: "resume" | "networking" | "portfolio" | "interview_prep";
}
