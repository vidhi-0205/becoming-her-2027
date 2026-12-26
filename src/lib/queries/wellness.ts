import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ExerciseLogRow,
  ProfileRow,
  QueryResult,
  WaterLogRow,
  WellnessLogRow,
} from "@/types";
import { toQueryResult } from "./base";
import { invalidateDashboardCache } from "./dashboard";

export async function updateWaterGoal(
  supabase: SupabaseClient,
  userId: string,
  waterGoalMl: number
): Promise<QueryResult<Pick<ProfileRow, "id" | "water_goal_ml">>> {
  const { data, error } = await supabase
    .from("profiles")
    .update({ water_goal_ml: waterGoalMl })
    .eq("id", userId)
    .select("id, water_goal_ml")
    .single<Pick<ProfileRow, "id" | "water_goal_ml">>();

  return toQueryResult(data, error);
}

// ---------- Water Logs ----------
export async function listWaterLogs(
  supabase: SupabaseClient,
  sinceDateIso?: string
): Promise<QueryResult<WaterLogRow[]>> {
  let query = supabase
    .from("water_logs")
    .select("*")
    .order("log_date", { ascending: false })
    .order("logged_at", { ascending: false });

  if (sinceDateIso) {
    query = query.gte("log_date", sinceDateIso);
  }

  const { data, error } = await query.returns<WaterLogRow[]>();
  return toQueryResult(data, error);
}

export async function createWaterLog(
  supabase: SupabaseClient,
  payload: {
    user_id: string;
    log_date: string;
    amount_ml: number;
  }
): Promise<QueryResult<WaterLogRow>> {
  const { data, error } = await supabase
    .from("water_logs")
    .insert({
      ...payload,
      logged_at: new Date().toISOString(),
    })
    .select("*")
    .single<WaterLogRow>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function deleteWaterLog(
  supabase: SupabaseClient,
  id: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("water_logs")
    .delete()
    .eq("id", id)
    .select("id")
    .single<{ id: string }>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

// ---------- Exercise Logs ----------
export async function listExerciseLogs(
  supabase: SupabaseClient,
  sinceDateIso?: string
): Promise<QueryResult<ExerciseLogRow[]>> {
  let query = supabase
    .from("exercise_logs")
    .select("*")
    .order("log_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (sinceDateIso) {
    query = query.gte("log_date", sinceDateIso);
  }

  const { data, error } = await query.returns<ExerciseLogRow[]>();
  return toQueryResult(data, error);
}

export async function createExerciseLog(
  supabase: SupabaseClient,
  payload: Pick<
    ExerciseLogRow,
    "user_id" | "log_date" | "activity" | "duration_minutes" | "intensity" | "notes"
  >
): Promise<QueryResult<ExerciseLogRow>> {
  const { data, error } = await supabase
    .from("exercise_logs")
    .insert(payload)
    .select("*")
    .single<ExerciseLogRow>();

  return toQueryResult(data, error);
}

export async function deleteExerciseLog(
  supabase: SupabaseClient,
  id: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("exercise_logs")
    .delete()
    .eq("id", id)
    .select("id")
    .single<{ id: string }>();

  return toQueryResult(data, error);
}

// ---------- Daily Wellness Logs (Sleep, Mood, Notes) ----------
export async function listWellnessLogs(
  supabase: SupabaseClient,
  sinceDateIso?: string
): Promise<QueryResult<WellnessLogRow[]>> {
  let query = supabase
    .from("wellness_logs")
    .select("*")
    .order("log_date", { ascending: false });

  if (sinceDateIso) {
    query = query.gte("log_date", sinceDateIso);
  }

  const { data, error } = await query.returns<WellnessLogRow[]>();
  return toQueryResult(data, error);
}

export async function upsertWellnessLog(
  supabase: SupabaseClient,
  payload: {
    user_id: string;
    log_date: string;
    sleep_hours: number;
    mood_score: 1 | 2 | 3 | 4 | 5;
    notes: string | null;
    water_glasses?: number;
    movement_minutes?: number;
  }
): Promise<QueryResult<WellnessLogRow>> {
  const { data, error } = await supabase
    .from("wellness_logs")
    .upsert(payload, { onConflict: "user_id,log_date" })
    .select("*")
    .single<WellnessLogRow>();

  return toQueryResult(data, error);
}
