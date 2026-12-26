import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AffirmationRow,
  Goal2027Row,
  GoalMilestoneRow,
  IdentityStatementRow,
  JournalEntryRow,
  QueryResult,
  VisionBoardItemRow,
} from "@/types";
import { toQueryResult } from "./base";
import { invalidateDashboardCache } from "./dashboard";

// ---------- Vision Board ----------
export async function listVisionItems(
  supabase: SupabaseClient
): Promise<QueryResult<VisionBoardItemRow[]>> {
  const { data, error } = await supabase
    .from("vision_board_items")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false })
    .returns<VisionBoardItemRow[]>();

  return toQueryResult(data, error);
}

export async function createVisionItem(
  supabase: SupabaseClient,
  payload: Pick<
    VisionBoardItemRow,
    "user_id" | "title" | "pillar" | "card_type" | "accent_tone" | "caption" | "image_path"
  >
): Promise<QueryResult<VisionBoardItemRow>> {
  const { data, error } = await supabase
    .from("vision_board_items")
    .insert(payload)
    .select("*")
    .single<VisionBoardItemRow>();

  return toQueryResult(data, error);
}

export async function updateVisionItem(
  supabase: SupabaseClient,
  id: string,
  updates: Partial<
    Pick<
      VisionBoardItemRow,
      "title" | "pillar" | "caption" | "accent_tone" | "image_path" | "card_type"
    >
  >
): Promise<QueryResult<VisionBoardItemRow>> {
  const { data, error } = await supabase
    .from("vision_board_items")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single<VisionBoardItemRow>();

  return toQueryResult(data, error);
}

export async function deleteVisionItem(
  supabase: SupabaseClient,
  id: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("vision_board_items")
    .delete()
    .eq("id", id)
    .select("id")
    .single<{ id: string }>();

  return toQueryResult(data, error);
}

// ---------- Affirmations ----------
export async function listAffirmations(
  supabase: SupabaseClient
): Promise<QueryResult<AffirmationRow[]>> {
  const { data, error } = await supabase
    .from("affirmations")
    .select("*")
    .order("is_favorite", { ascending: false })
    .order("created_at", { ascending: false })
    .returns<AffirmationRow[]>();

  return toQueryResult(data, error);
}

export async function createAffirmation(
  supabase: SupabaseClient,
  payload: Pick<AffirmationRow, "user_id" | "text" | "category" | "is_favorite">
): Promise<QueryResult<AffirmationRow>> {
  const { data, error } = await supabase
    .from("affirmations")
    .insert(payload)
    .select("*")
    .single<AffirmationRow>();

  return toQueryResult(data, error);
}

export async function updateAffirmation(
  supabase: SupabaseClient,
  id: string,
  updates: Partial<Pick<AffirmationRow, "text" | "category" | "is_favorite">>
): Promise<QueryResult<AffirmationRow>> {
  const { data, error } = await supabase
    .from("affirmations")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single<AffirmationRow>();

  return toQueryResult(data, error);
}

export async function deleteAffirmation(
  supabase: SupabaseClient,
  id: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("affirmations")
    .delete()
    .eq("id", id)
    .select("id")
    .single<{ id: string }>();

  return toQueryResult(data, error);
}

// ---------- Journal Entries (Scripting & Gratitude) ----------
export async function listJournalEntries(
  supabase: SupabaseClient,
  entryType?: "scripting" | "gratitude"
): Promise<QueryResult<JournalEntryRow[]>> {
  let query = supabase
    .from("journal_entries")
    .select("*")
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (entryType) {
    query = query.eq("entry_type", entryType);
  }

  const { data, error } = await query.returns<JournalEntryRow[]>();
  return toQueryResult(data, error);
}

export async function createJournalEntry(
  supabase: SupabaseClient,
  payload: Pick<
    JournalEntryRow,
    "user_id" | "entry_date" | "entry_type" | "prompt" | "reflection" | "gratitude"
  >
): Promise<QueryResult<JournalEntryRow>> {
  const { data, error } = await supabase
    .from("journal_entries")
    .insert(payload)
    .select("*")
    .single<JournalEntryRow>();

  return toQueryResult(data, error);
}

export async function updateJournalEntry(
  supabase: SupabaseClient,
  id: string,
  updates: Partial<
    Pick<JournalEntryRow, "entry_date" | "prompt" | "reflection" | "gratitude">
  >
): Promise<QueryResult<JournalEntryRow>> {
  const { data, error } = await supabase
    .from("journal_entries")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single<JournalEntryRow>();

  return toQueryResult(data, error);
}

export async function deleteJournalEntry(
  supabase: SupabaseClient,
  id: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("journal_entries")
    .delete()
    .eq("id", id)
    .select("id")
    .single<{ id: string }>();

  return toQueryResult(data, error);
}

// ---------- Identity Statements ----------
export async function listIdentityStatements(
  supabase: SupabaseClient
): Promise<QueryResult<IdentityStatementRow[]>> {
  const { data, error } = await supabase
    .from("identity_statements")
    .select("*")
    .order("created_at", { ascending: false })
    .returns<IdentityStatementRow[]>();

  return toQueryResult(data, error);
}

export async function createIdentityStatement(
  supabase: SupabaseClient,
  payload: Pick<IdentityStatementRow, "user_id" | "statement" | "category">
): Promise<QueryResult<IdentityStatementRow>> {
  const { data, error } = await supabase
    .from("identity_statements")
    .insert(payload)
    .select("*")
    .single<IdentityStatementRow>();

  return toQueryResult(data, error);
}

export async function updateIdentityStatement(
  supabase: SupabaseClient,
  id: string,
  updates: Partial<Pick<IdentityStatementRow, "statement" | "category">>
): Promise<QueryResult<IdentityStatementRow>> {
  const { data, error } = await supabase
    .from("identity_statements")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single<IdentityStatementRow>();

  return toQueryResult(data, error);
}

export async function deleteIdentityStatement(
  supabase: SupabaseClient,
  id: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("identity_statements")
    .delete()
    .eq("id", id)
    .select("id")
    .single<{ id: string }>();

  return toQueryResult(data, error);
}

// ---------- Goals & Milestones ----------
export async function listGoals(
  supabase: SupabaseClient
): Promise<QueryResult<Goal2027Row[]>> {
  const { data, error } = await supabase
    .from("goals_2027")
    .select("*")
    .order("completed", { ascending: true })
    .order("target_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .returns<Goal2027Row[]>();

  return toQueryResult(data, error);
}

export async function createGoal(
  supabase: SupabaseClient,
  payload: Pick<
    Goal2027Row,
    "user_id" | "title" | "pillar" | "quarter" | "progress" | "why_it_matters" | "target_date"
  >
): Promise<QueryResult<Goal2027Row>> {
  const { data, error } = await supabase
    .from("goals_2027")
    .insert({ ...payload, completed: payload.progress >= 100 })
    .select("*")
    .single<Goal2027Row>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function updateGoal(
  supabase: SupabaseClient,
  id: string,
  updates: Partial<
    Pick<
      Goal2027Row,
      "title" | "pillar" | "quarter" | "progress" | "why_it_matters" | "target_date" | "completed"
    >
  >
): Promise<QueryResult<Goal2027Row>> {
  const { data, error } = await supabase
    .from("goals_2027")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single<Goal2027Row>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function deleteGoal(
  supabase: SupabaseClient,
  id: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("goals_2027")
    .delete()
    .eq("id", id)
    .select("id")
    .single<{ id: string }>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function listGoalMilestones(
  supabase: SupabaseClient
): Promise<QueryResult<GoalMilestoneRow[]>> {
  const { data, error } = await supabase
    .from("goal_milestones")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true })
    .returns<GoalMilestoneRow[]>();

  return toQueryResult(data, error);
}

export async function createGoalMilestone(
  supabase: SupabaseClient,
  payload: Pick<GoalMilestoneRow, "user_id" | "goal_id" | "title" | "due_date">
): Promise<QueryResult<GoalMilestoneRow>> {
  const { data, error } = await supabase
    .from("goal_milestones")
    .insert({ ...payload, completed: false })
    .select("*")
    .single<GoalMilestoneRow>();

  return toQueryResult(data, error);
}

export async function updateGoalMilestone(
  supabase: SupabaseClient,
  id: string,
  updates: Partial<Pick<GoalMilestoneRow, "title" | "due_date" | "completed">>
): Promise<QueryResult<GoalMilestoneRow>> {
  const { data, error } = await supabase
    .from("goal_milestones")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single<GoalMilestoneRow>();

  return toQueryResult(data, error);
}

export async function deleteGoalMilestone(
  supabase: SupabaseClient,
  id: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("goal_milestones")
    .delete()
    .eq("id", id)
    .select("id")
    .single<{ id: string }>();

  return toQueryResult(data, error);
}
