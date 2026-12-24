import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  DsaContestRow,
  DsaProblemRow,
  DsaRevisionRow,
  DsaTopicRow,
  LeetCodeDifficulty,
  ProblemStatus,
  QueryResult,
} from "@/types";
import { toQueryResult } from "./base";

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
  problem_url?: string | null;
  solution_url?: string | null;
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
