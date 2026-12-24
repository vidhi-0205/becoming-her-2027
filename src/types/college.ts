import type { PriorityLevel, TaskStatus } from "./common";

export interface Course {
  id: string;
  code: string;
  name: string;
  credits: number;
  instructor?: string;
  attendancePercentage?: number;
  targetGrade?: string;
}

export interface AcademicTask {
  id: string;
  courseId: string;
  title: string;
  type: "assignment" | "exam" | "project" | "lab";
  dueDate: string;
  priority: PriorityLevel;
  status: TaskStatus;
  notes?: string;
}
