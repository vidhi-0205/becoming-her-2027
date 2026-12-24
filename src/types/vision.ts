import type { LifePillarId } from "./common";

export interface Goal2027 {
  id: string;
  title: string;
  pillar: Exclude<LifePillarId, "overview">;
  quarter?: "Q1" | "Q2" | "Q3" | "Q4" | "Full Year";
  progress: number; // 0 - 100
  whyItMatters?: string;
  completed: boolean;
  createdAt: string;
}

export interface ManifestationEntry {
  id: string;
  date: string;
  prompt: string;
  reflection: string;
  gratitude: string[];
}
