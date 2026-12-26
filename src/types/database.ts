import type {
  ApplicationStage,
  CareerMilestone,
  HabitFrequency,
  LeetCodeDifficulty,
  LifePillarId,
  PriorityLevel,
  ProblemStatus,
  RoutineTimeOfDay,
  TaskStatus,
} from "./index";

export interface QueryResult<T> {
  data: T | null;
  error: string | null;
  isEmpty: boolean;
}

export interface ProfileRow {
  id: string;
  full_name: string | null;
  avatar_path: string | null;
  year_theme: string;
  water_goal_ml: number;
  leetcode_username: string | null;
  leetcode_profile_url: string | null;
  dsa_daily_target: number;
  dsa_weekly_target: number;
  created_at: string;
  updated_at: string;
}

export interface DailyIntentionRow {
  id: string;
  user_id: string;
  intention_date: string;
  focus_word: string;
  affirmation: string;
  top_priority: string;
  created_at: string;
  updated_at: string;
}

export interface PlacementApplicationRow {
  id: string;
  user_id: string;
  company: string;
  role: string;
  location: string;
  stage: ApplicationStage;
  priority: PriorityLevel;
  applied_date: string | null;
  next_step_date: string | null;
  compensation: string | null;
  notes: string | null;
  job_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface CareerMilestoneRow {
  id: string;
  user_id: string;
  title: string;
  category: CareerMilestone["category"];
  target_date: string | null;
  completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface DsaProblemRow {
  id: string;
  user_id: string;
  topic_id: string | null;
  problem_number: number | null;
  title: string;
  topic: string;
  pattern: string | null;
  difficulty: LeetCodeDifficulty;
  status: ProblemStatus;
  time_spent_minutes: number | null;
  last_practiced_at: string | null;
  notes: string | null;
  problem_url: string | null;
  problem_slug: string | null;
  attempted_date: string | null;
  is_difficult: boolean;
  platform: string;
  solved_date: string | null;
  solution_url: string | null;
  is_striver_a2z: boolean;
  striver_step: string | null;
  created_at: string;
  updated_at: string;
}

export interface DsaContestRow {
  id: string;
  user_id: string;
  contest_name: string;
  platform: string;
  contest_date: string;
  rank: number | null;
  rating_change: number | null;
  rating_after: number | null;
  problems_solved: number;
  total_problems: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type DailyRevisionStatus =
  | "assigned"
  | "completed"
  | "skipped"
  | "rescheduled";

export interface DsaDailyRevisionRow {
  id: string;
  user_id: string;
  problem_id: string;
  assigned_date: string;
  selection_reason: string;
  priority_score: number;
  status: DailyRevisionStatus;
  rescheduled_to: string | null;
  completed_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type WeeklyPlanStatus = "active" | "completed" | "archived";

export interface DsaWeeklyPlanRow {
  id: string;
  user_id: string;
  week_start_date: string;
  week_end_date: string;
  daily_target: number;
  weekly_target: number;
  generation_version: number;
  status: WeeklyPlanStatus;
  review_notes: string | null;
  created_at: string;
  updated_at: string;
}

export type WeeklyPlanTaskKind =
  | "revision"
  | "new"
  | "pending"
  | "topic_practice";

export interface DsaWeeklyPlanItemRow {
  id: string;
  user_id: string;
  plan_id: string;
  problem_id: string | null;
  planned_date: string;
  task_kind: WeeklyPlanTaskKind;
  recommended_topic: string;
  target_difficulty: LeetCodeDifficulty;
  title_override: string | null;
  completed: boolean;
  completed_at: string | null;
  sort_order: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CourseRow {
  id: string;
  user_id: string;
  code: string;
  name: string;
  credits: number;
  instructor: string | null;
  attendance_percentage: number | null;
  target_grade: string | null;
  semester: string;
  semester_id: string | null;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface AcademicTaskRow {
  id: string;
  user_id: string;
  course_id: string;
  title: string;
  task_type: "assignment" | "exam" | "project" | "lab";
  due_date: string;
  priority: PriorityLevel;
  status: TaskStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface SkincareStepRow {
  id: string;
  user_id: string;
  name: string;
  product: string | null;
  time_of_day: RoutineTimeOfDay;
  step_order: number;
  active_ingredients: string[];
  created_at: string;
  updated_at: string;
}

export interface WellnessLogRow {
  id: string;
  user_id: string;
  log_date: string;
  water_glasses: number;
  sleep_hours: number;
  movement_minutes: number;
  mood_score: 1 | 2 | 3 | 4 | 5;
  morning_skincare_done: boolean;
  evening_skincare_done: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface HabitRow {
  id: string;
  user_id: string;
  title: string;
  category: "mindset" | "health" | "career" | "study" | "lifestyle";
  frequency: HabitFrequency;
  target_streak: number;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface HabitLogRow {
  id: string;
  user_id: string;
  habit_id: string;
  completed_date: string;
  created_at: string;
}

export interface Goal2027Row {
  id: string;
  user_id: string;
  title: string;
  pillar: Exclude<LifePillarId, "overview">;
  quarter: "Q1" | "Q2" | "Q3" | "Q4" | "Full Year";
  progress: number;
  why_it_matters: string | null;
  target_date: string | null;
  completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface JournalEntryRow {
  id: string;
  user_id: string;
  entry_date: string;
  entry_type: "scripting" | "gratitude";
  prompt: string;
  reflection: string;
  gratitude: string[];
  image_path: string | null;
  created_at: string;
  updated_at: string;
}

export interface VisionBoardItemRow {
  id: string;
  user_id: string;
  title: string;
  pillar: Exclude<LifePillarId, "overview">;
  card_type: "image" | "text";
  accent_tone: "blush" | "champagne" | "lavender" | "sage";
  caption: string | null;
  image_path: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface AffirmationRow {
  id: string;
  user_id: string;
  text: string;
  category: "confidence" | "career" | "wellness" | "abundance" | "peace" | "growth";
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
}

export interface IdentityStatementRow {
  id: string;
  user_id: string;
  statement: string;
  category:
    | "career"
    | "mindset"
    | "wellness"
    | "academics"
    | "relationships"
    | "lifestyle";
  created_at: string;
  updated_at: string;
}

export interface SemesterRow {
  id: string;
  user_id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  target_gpa: number | null;
  actual_gpa: number | null;
  is_current: boolean;
  attendance_target: number;
  created_at: string;
  updated_at: string;
}

export interface TimetableSlotRow {
  id: string;
  user_id: string;
  course_id: string;
  day_of_week: number; // 0 = Sun .. 6 = Sat
  start_time: string;
  end_time: string;
  session_type: "lecture" | "lab" | "tutorial" | "seminar";
  room: string | null;
  created_at: string;
  updated_at: string;
}

export interface AttendanceLogRow {
  id: string;
  user_id: string;
  course_id: string;
  session_date: string;
  session_number: number;
  session_start_time: string | null;
  session_type: "lecture" | "lab" | "tutorial" | "seminar";
  status: "present" | "absent" | "cancelled" | "excused";
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskRow {
  id: string;
  user_id: string;
  title: string;
  pillar: LifePillarId;
  due_date: string | null;
  due_time: string | null;
  priority: PriorityLevel;
  status: TaskStatus;
  completed_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WaterLogRow {
  id: string;
  user_id: string;
  log_date: string;
  amount_ml: number;
  logged_at: string;
  created_at: string;
}

export interface ExerciseLogRow {
  id: string;
  user_id: string;
  log_date: string;
  activity: string;
  duration_minutes: number;
  intensity: "gentle" | "moderate" | "vigorous";
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface DsaTopicRow {
  id: string;
  user_id: string;
  name: string;
  target_count: number;
  confidence: 1 | 2 | 3 | 4 | 5;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface DsaRevisionRow {
  id: string;
  user_id: string;
  problem_id: string;
  revised_at: string;
  next_review_date: string | null;
  confidence_after: 1 | 2 | 3 | 4 | 5;
  time_spent_minutes: number | null;
  notes: string | null;
  created_at: string;
}

export interface GoalMilestoneRow {
  id: string;
  user_id: string;
  goal_id: string;
  title: string;
  due_date: string | null;
  completed: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface CalendarEventRow {
  id: string;
  user_id: string;
  title: string;
  pillar: LifePillarId;
  event_type:
    | "personal"
    | "interview"
    | "exam"
    | "class"
    | "study_block"
    | "self_care";
  start_at: string;
  end_at: string | null;
  all_day: boolean;
  location: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface InterviewRoundRow {
  id: string;
  user_id: string;
  application_id: string;
  round_name: string;
  scheduled_at: string | null;
  status: "scheduled" | "completed" | "passed" | "rejected" | "cancelled";
  interviewer: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}
