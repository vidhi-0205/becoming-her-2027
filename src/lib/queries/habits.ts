import type { SupabaseClient } from "@supabase/supabase-js";
import type { HabitFrequency, HabitLogRow, HabitRow, QueryResult } from "@/types";
import { toQueryResult } from "./base";
import { invalidateDashboardCache } from "./dashboard";

export type HabitCategory = HabitRow["category"];

export type HabitInsertInput = {
  user_id?: string;
  title: string;
  category: HabitCategory;
  frequency: HabitFrequency;
  target_streak: number;
};

export type HabitUpdateInput = Partial<
  Pick<HabitRow, "title" | "category" | "frequency" | "target_streak" | "archived">
>;

export async function listHabits(
  supabase: SupabaseClient,
  options?: { includeArchived?: boolean }
): Promise<QueryResult<HabitRow[]>> {
  let query = supabase
    .from("habits")
    .select("*")
    .order("archived", { ascending: true })
    .order("created_at", { ascending: false });

  if (!options?.includeArchived) {
    query = query.eq("archived", false);
  }

  const { data, error } = await query.returns<HabitRow[]>();
  return toQueryResult(data, error);
}

export async function createHabit(
  supabase: SupabaseClient,
  payload: HabitInsertInput
): Promise<QueryResult<HabitRow>> {
  const { data, error } = await supabase
    .from("habits")
    .insert({
      ...payload,
      archived: false,
    })
    .select("*")
    .single<HabitRow>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function updateHabit(
  supabase: SupabaseClient,
  habitId: string,
  updates: HabitUpdateInput
): Promise<QueryResult<HabitRow>> {
  const { data, error } = await supabase
    .from("habits")
    .update(updates)
    .eq("id", habitId)
    .select("*")
    .single<HabitRow>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function deleteHabit(
  supabase: SupabaseClient,
  habitId: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("habits")
    .delete()
    .eq("id", habitId)
    .select("id")
    .single<{ id: string }>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function listHabitLogs(
  supabase: SupabaseClient,
  sinceDateIso?: string
): Promise<QueryResult<HabitLogRow[]>> {
  let query = supabase
    .from("habit_logs")
    .select("*")
    .order("completed_date", { ascending: false });

  if (sinceDateIso) {
    query = query.gte("completed_date", sinceDateIso);
  }

  const { data, error } = await query.returns<HabitLogRow[]>();
  return toQueryResult(data, error);
}

/**
 * Marks a habit complete for a date using upsert on (habit_id, completed_date)
 * so duplicate logs are strictly prevented even under concurrent requests.
 */
export async function logHabitCompletion(
  supabase: SupabaseClient,
  userId: string,
  habitId: string,
  completedDate: string
): Promise<QueryResult<HabitLogRow>> {
  const { data, error } = await supabase
    .from("habit_logs")
    .upsert(
      {
        user_id: userId,
        habit_id: habitId,
        completed_date: completedDate,
      },
      { onConflict: "habit_id,completed_date", ignoreDuplicates: false }
    )
    .select("*")
    .single<HabitLogRow>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function removeHabitCompletion(
  supabase: SupabaseClient,
  habitId: string,
  completedDate: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("habit_logs")
    .delete()
    .eq("habit_id", habitId)
    .eq("completed_date", completedDate)
    .select("id")
    .maybeSingle<{ id: string }>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}
