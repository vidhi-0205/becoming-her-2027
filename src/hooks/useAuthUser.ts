"use client";

import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type { ProfileRow } from "@/types";

interface AuthState {
  user: User | null;
  profile: ProfileRow | null;
  loading: boolean;
  error: string | null;
}

async function fetchAuthState(): Promise<AuthState> {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) {
      return {
        user: null,
        profile: null,
        loading: false,
        error: userError.message,
      };
    }

    if (!user) {
      return { user: null, profile: null, loading: false, error: null };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle<ProfileRow>();

    return {
      user,
      profile: profile ?? null,
      loading: false,
      error: profileError ? profileError.message : null,
    };
  } catch (err) {
    return {
      user: null,
      profile: null,
      loading: false,
      error:
        err instanceof Error ? err.message : "Failed to load user session.",
    };
  }
}

export function useAuthUser() {
  const [state, setState] = useState<AuthState>({
    user: null,
    profile: null,
    loading: true,
    error: null,
  });

  const refresh = useCallback(async () => {
    const nextState = await fetchAuthState();
    setState(nextState);
  }, []);

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    fetchAuthState().then((nextState) => {
      if (active) {
        setState(nextState);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      fetchAuthState().then((nextState) => {
        if (active) {
          setState(nextState);
        }
      });
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return {
    ...state,
    refresh,
  };
}
