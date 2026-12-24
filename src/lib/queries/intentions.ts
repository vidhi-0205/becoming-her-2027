import type { SupabaseClient } from "@supabase/supabase-js";
import type { DailyIntentionRow, QueryResult } from "@/types";
import { toQueryResult } from "./base";

export async function getIntentionByDate(
  supabase: SupabaseClient,
  intentionDate: string
): Promise<QueryResult<DailyIntentionRow>> {
  const { data, error } = await supabase
    .from("daily_intentions")
    .select("*")
    .eq("intention_date", intentionDate)
    .maybeSingle<DailyIntentionRow>();

  return toQueryResult(data, error);
}

export async function upsertDailyIntention(
  supabase: SupabaseClient,
  payload: {
    user_id: string;
    intention_date: string;
    focus_word: string;
    affirmation: string;
    top_priority: string;
  }
): Promise<QueryResult<DailyIntentionRow>> {
  const { data, error } = await supabase
    .from("daily_intentions")
    .upsert(payload, { onConflict: "user_id,intention_date" })
    .select("*")
    .single<DailyIntentionRow>();

  return toQueryResult(data, error);
}
