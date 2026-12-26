"use client";

import { useUserSession } from "@/components/providers/UserSessionProvider";

/**
 * Reads the shared UserSessionProvider so auth.getUser() and profiles
 * are fetched once per session instead of duplicated on every component/route.
 */
export function useAuthUser() {
  const ctx = useUserSession();

  if (!ctx) {
    return {
      user: null,
      userId: null,
      profile: null,
      loading: false,
      error: null,
      refresh: async () => {},
    };
  }

  return {
    user: ctx.user,
    userId: ctx.userId,
    profile: ctx.profile,
    loading: ctx.loading,
    error: ctx.error,
    refresh: ctx.refreshProfile,
  };
}
