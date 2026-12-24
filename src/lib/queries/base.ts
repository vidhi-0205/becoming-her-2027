import type { PostgrestError } from "@supabase/supabase-js";
import type { QueryResult } from "@/types";

export function toQueryResult<T>(
  data: T | null,
  error: PostgrestError | Error | null
): QueryResult<T> {
  if (error) {
    return {
      data: null,
      error: error.message || "An unexpected database error occurred.",
      isEmpty: true,
    };
  }

  const isEmpty =
    data === null || (Array.isArray(data) && data.length === 0);

  return {
    data,
    error: null,
    isEmpty,
  };
}
