import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  DsaContestRow,
  DsaDailyRevisionRow,
  DsaProblemRow,
  DsaRevisionRow,
  DsaTopicRow,
  DsaWeeklyPlanItemRow,
  DsaWeeklyPlanRow,
  LeetCodeDifficulty,
  ProblemStatus,
  ProfileRow,
  QueryResult,
} from "@/types";
import { toQueryResult } from "./base";
import { invalidateDashboardCache } from "./dashboard";

export type DsaProblemInsertInput = {
  user_id?: string;
  title: string;
  platform: string;
  topic: string;
  topic_id?: string | null;
  pattern?: string | null;
  difficulty: LeetCodeDifficulty;
  status: ProblemStatus;
  solved_date?: string | null;
  attempted_date?: string | null;
  problem_url?: string | null;
  problem_slug?: string | null;
  solution_url?: string | null;
  is_difficult?: boolean;
  time_spent_minutes?: number | null;
  notes?: string | null;
  is_striver_a2z?: boolean;
  striver_step?: string | null;
};

export type DsaProblemUpdateInput = Partial<DsaProblemInsertInput>;

export type DsaContestInsertInput = {
  user_id?: string;
  contest_name: string;
  platform: string;
  contest_date: string;
  rank?: number | null;
  rating_change?: number | null;
  rating_after?: number | null;
  problems_solved: number;
  total_problems: number;
  notes?: string | null;
};

export async function listDsaProblems(
  supabase: SupabaseClient
): Promise<QueryResult<DsaProblemRow[]>> {
  const { data, error } = await supabase
    .from("dsa_problems")
    .select("*")
    .order("solved_date", { ascending: false, nullsFirst: false })
    .order("updated_at", { ascending: false })
    .returns<DsaProblemRow[]>();

  return toQueryResult(data, error);
}

export async function createDsaProblem(
  supabase: SupabaseClient,
  payload: DsaProblemInsertInput
): Promise<QueryResult<DsaProblemRow>> {
  const { data, error } = await supabase
    .from("dsa_problems")
    .insert({
      ...payload,
      last_practiced_at:
        payload.status === "solved" || payload.status === "attempted"
          ? new Date().toISOString()
          : null,
    })
    .select("*")
    .single<DsaProblemRow>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function updateDsaProblem(
  supabase: SupabaseClient,
  problemId: string,
  updates: DsaProblemUpdateInput
): Promise<QueryResult<DsaProblemRow>> {
  const { data, error } = await supabase
    .from("dsa_problems")
    .update({
      ...updates,
      last_practiced_at: new Date().toISOString(),
    })
    .eq("id", problemId)
    .select("*")
    .single<DsaProblemRow>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function deleteDsaProblem(
  supabase: SupabaseClient,
  problemId: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("dsa_problems")
    .delete()
    .eq("id", problemId)
    .select("id")
    .single<{ id: string }>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function listDsaTopics(
  supabase: SupabaseClient
): Promise<QueryResult<DsaTopicRow[]>> {
  const { data, error } = await supabase
    .from("dsa_topics")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true })
    .returns<DsaTopicRow[]>();

  return toQueryResult(data, error);
}

export async function upsertDsaTopic(
  supabase: SupabaseClient,
  payload: {
    user_id: string;
    name: string;
    target_count: number;
    confidence: 1 | 2 | 3 | 4 | 5;
  }
): Promise<QueryResult<DsaTopicRow>> {
  const { data, error } = await supabase
    .from("dsa_topics")
    .upsert(payload, { onConflict: "user_id,name" })
    .select("*")
    .single<DsaTopicRow>();

  return toQueryResult(data, error);
}

export async function listDsaRevisions(
  supabase: SupabaseClient
): Promise<QueryResult<DsaRevisionRow[]>> {
  const { data, error } = await supabase
    .from("dsa_revisions")
    .select("*")
    .order("revised_at", { ascending: false })
    .returns<DsaRevisionRow[]>();

  return toQueryResult(data, error);
}

export async function createDsaRevision(
  supabase: SupabaseClient,
  payload: {
    user_id: string;
    problem_id: string;
    next_review_date: string | null;
    confidence_after: 1 | 2 | 3 | 4 | 5;
    time_spent_minutes?: number | null;
    notes?: string | null;
  }
): Promise<QueryResult<DsaRevisionRow>> {
  const { data, error } = await supabase
    .from("dsa_revisions")
    .insert({
      ...payload,
      revised_at: new Date().toISOString(),
    })
    .select("*")
    .single<DsaRevisionRow>();

  return toQueryResult(data, error);
}

export async function deleteDsaRevision(
  supabase: SupabaseClient,
  revisionId: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("dsa_revisions")
    .delete()
    .eq("id", revisionId)
    .select("id")
    .single<{ id: string }>();

  return toQueryResult(data, error);
}

export async function listDsaContests(
  supabase: SupabaseClient
): Promise<QueryResult<DsaContestRow[]>> {
  const { data, error } = await supabase
    .from("dsa_contests")
    .select("*")
    .order("contest_date", { ascending: false })
    .returns<DsaContestRow[]>();

  return toQueryResult(data, error);
}

export async function createDsaContest(
  supabase: SupabaseClient,
  payload: DsaContestInsertInput
): Promise<QueryResult<DsaContestRow>> {
  const { data, error } = await supabase
    .from("dsa_contests")
    .insert(payload)
    .select("*")
    .single<DsaContestRow>();

  return toQueryResult(data, error);
}

export async function updateLeetCodeProfileSettings(
  supabase: SupabaseClient,
  userId: string,
  payload: Pick<
    ProfileRow,
    "leetcode_username" | "leetcode_profile_url" | "dsa_daily_target" | "dsa_weekly_target"
  >
): Promise<QueryResult<ProfileRow>> {
  const { data, error } = await supabase
    .from("profiles")
    .update(payload)
    .eq("id", userId)
    .select("*")
    .single<ProfileRow>();

  return toQueryResult(data, error);
}

export async function bulkInsertDsaProblems(
  supabase: SupabaseClient,
  rows: DsaProblemInsertInput[]
): Promise<QueryResult<DsaProblemRow[]>> {
  if (rows.length === 0) {
    return { data: [], error: null, isEmpty: true };
  }

  const { data, error } = await supabase
    .from("dsa_problems")
    .insert(
      rows.map((r) => ({
        ...r,
        last_practiced_at:
          r.status === "solved" || r.status === "attempted"
            ? new Date().toISOString()
            : null,
      }))
    )
    .select("*")
    .returns<DsaProblemRow[]>();

  if (!error) invalidateDashboardCache();
  return toQueryResult(data, error);
}

export async function deleteDsaContest(
  supabase: SupabaseClient,
  contestId: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("dsa_contests")
    .delete()
    .eq("id", contestId)
    .select("id")
    .single<{ id: string }>();

  return toQueryResult(data, error);
}

// ---------- Smart Daily Revisions ----------
export async function listDailyRevisions(
  supabase: SupabaseClient
): Promise<QueryResult<DsaDailyRevisionRow[]>> {
  const { data, error } = await supabase
    .from("dsa_daily_revisions")
    .select("*")
    .order("assigned_date", { ascending: false })
    .order("created_at", { ascending: false })
    .returns<DsaDailyRevisionRow[]>();

  return toQueryResult(data, error);
}

export async function createDailyRevision(
  supabase: SupabaseClient,
  payload: {
    user_id: string;
    problem_id: string;
    assigned_date: string;
    selection_reason: string;
    priority_score: number;
  }
): Promise<QueryResult<DsaDailyRevisionRow>> {
  const { data, error } = await supabase
    .from("dsa_daily_revisions")
    .insert({ ...payload, status: "assigned" })
    .select("*")
    .single<DsaDailyRevisionRow>();

  return toQueryResult(data, error);
}

export async function updateDailyRevision(
  supabase: SupabaseClient,
  id: string,
  updates: Partial<
    Pick<
      DsaDailyRevisionRow,
      | "problem_id"
      | "selection_reason"
      | "priority_score"
      | "status"
      | "rescheduled_to"
      | "completed_at"
      | "notes"
    >
  >
): Promise<QueryResult<DsaDailyRevisionRow>> {
  const { data, error } = await supabase
    .from("dsa_daily_revisions")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single<DsaDailyRevisionRow>();

  return toQueryResult(data, error);
}

// ---------- Weekly Study Plans ----------
export async function listWeeklyPlans(
  supabase: SupabaseClient
): Promise<QueryResult<DsaWeeklyPlanRow[]>> {
  const { data, error } = await supabase
    .from("dsa_weekly_plans")
    .select("*")
    .order("week_start_date", { ascending: false })
    .order("generation_version", { ascending: false })
    .returns<DsaWeeklyPlanRow[]>();

  return toQueryResult(data, error);
}

export async function listWeeklyPlanItems(
  supabase: SupabaseClient,
  planId: string
): Promise<QueryResult<DsaWeeklyPlanItemRow[]>> {
  const { data, error } = await supabase
    .from("dsa_weekly_plan_items")
    .select("*")
    .eq("plan_id", planId)
    .order("planned_date", { ascending: true })
    .order("sort_order", { ascending: true })
    .returns<DsaWeeklyPlanItemRow[]>();

  return toQueryResult(data, error);
}

export async function createWeeklyPlanWithItems(
  supabase: SupabaseClient,
  planPayload: {
    user_id: string;
    week_start_date: string;
    week_end_date: string;
    daily_target: number;
    weekly_target: number;
    generation_version: number;
  },
  items: Array<
    Omit<
      DsaWeeklyPlanItemRow,
      "id" | "user_id" | "plan_id" | "completed" | "completed_at" | "created_at" | "updated_at"
    >
  >
): Promise<
  QueryResult<{ plan: DsaWeeklyPlanRow; items: DsaWeeklyPlanItemRow[] }>
> {
  const { data: plan, error: planErr } = await supabase
    .from("dsa_weekly_plans")
    .insert({ ...planPayload, status: "active" })
    .select("*")
    .single<DsaWeeklyPlanRow>();

  if (planErr || !plan) {
    return {
      data: null,
      error: planErr?.message ?? "Could not create weekly plan.",
      isEmpty: true,
    };
  }

  if (items.length === 0) {
    return { data: { plan, items: [] }, error: null, isEmpty: false };
  }

  const { data: createdItems, error: itemsErr } = await supabase
    .from("dsa_weekly_plan_items")
    .insert(
      items.map((item) => ({
        ...item,
        user_id: planPayload.user_id,
        plan_id: plan.id,
        completed: false,
      }))
    )
    .select("*")
    .returns<DsaWeeklyPlanItemRow[]>();

  if (itemsErr) {
    return { data: null, error: itemsErr.message, isEmpty: true };
  }

  return {
    data: { plan, items: createdItems ?? [] },
    error: null,
    isEmpty: false,
  };
}

export async function archiveWeeklyPlan(
  supabase: SupabaseClient,
  planId: string
): Promise<QueryResult<DsaWeeklyPlanRow>> {
  const { data, error } = await supabase
    .from("dsa_weekly_plans")
    .update({ status: "archived" })
    .eq("id", planId)
    .select("*")
    .single<DsaWeeklyPlanRow>();

  return toQueryResult(data, error);
}

export async function updateWeeklyPlanItem(
  supabase: SupabaseClient,
  itemId: string,
  updates: Partial<
    Pick<
      DsaWeeklyPlanItemRow,
      "completed" | "completed_at" | "planned_date" | "notes"
    >
  >
): Promise<QueryResult<DsaWeeklyPlanItemRow>> {
  const { data, error } = await supabase
    .from("dsa_weekly_plan_items")
    .update(updates)
    .eq("id", itemId)
    .select("*")
    .single<DsaWeeklyPlanItemRow>();

  return toQueryResult(data, error);
}

export async function deleteWeeklyPlanItem(
  supabase: SupabaseClient,
  itemId: string
): Promise<QueryResult<{ id: string }>> {
  const { data, error } = await supabase
    .from("dsa_weekly_plan_items")
    .delete()
    .eq("id", itemId)
    .select("id")
    .single<{ id: string }>();

  return toQueryResult(data, error);
}
