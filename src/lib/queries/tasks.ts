import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  LifePillarId,
  PriorityLevel,
  QueryResult,
  TaskRow,
  TaskStatus,
} from "@/types";
import { toQueryResult } from "./base";
import { invalidateDashboardCache } from "./dashboard";

export type TaskInsertInput = {
  user_id?: string;
  title: string;
  pillar: LifePillarId;
  priority: PriorityLevel;
  status?: TaskStatus;
  due_date?: string | null;
  due_time?: string | null;
  notes?: string | null;
};

export type TaskUpdateInput = Partial<
  Pick<
    TaskRow,
    | "title"
    | "pillar"
    | "priority"
    | "status"
    | "due_date"
    | "due_time"
    | "notes"
    | "completed_at"
  >
>;

export async function listTasks(
  supabase: SupabaseClient,
  options?: { pillar?: LifePillarId; status?: TaskStatus; includeArchived?: boolean }
): Promise<QueryResult<TaskRow[]>> {
  let query = supabase
    .from("tasks")
    .select("*")
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (options?.pillar) {
    query = query.eq("pillar", options.pillar);
  }
  if (options?.status) {
    query = query.eq("status", options.status);
  } else if (!options?.includeArchived) {
    query = query.neq("status", "archived");
  }

  const { data, error } = await query.returns<TaskRow[]>();
  return toQueryResult(data, error);
}

export async function createTask(
  supabase: SupabaseClient,
  payload: TaskInsertInput
): Promise<QueryResult<TaskRow>> {
  const isCompleted = payload.status === "completed";
  const { data, error } = await supabase
    .from("tasks")
    .insert({
      ...payload,
      status: payload.status ?? "pending",
      completed_at: isCompleted ? new Date().toISOString() : null,
    })
    .select("*")
    .single<TaskRow>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function updateTask(
  supabase: SupabaseClient,
  taskId: string,
  updates: TaskUpdateInput
): Promise<QueryResult<TaskRow>> {
  const nextUpdates: TaskUpdateInput = { ...updates };
  if (updates.status === "completed" && updates.completed_at === undefined) {
    nextUpdates.completed_at = new Date().toISOString();
  } else if (
    updates.status &&
    updates.status !== "completed" &&
    updates.completed_at === undefined
  ) {
    nextUpdates.completed_at = null;
  }

  const { data, error } = await supabase
    .from("tasks")
    .update(nextUpdates)
    .eq("id", taskId)
    .select("*")
    .single<TaskRow>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function deleteTask(
  supabase: SupabaseClient,
  taskId: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", taskId)
    .select("id")
    .single<{ id: string }>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}
