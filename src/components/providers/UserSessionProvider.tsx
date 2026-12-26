"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";
import { listAffirmations } from "@/lib/queries/goals";
import { createClient } from "@/lib/supabase/client";
import type { AffirmationRow, ProfileRow } from "@/types";

const SESSION_CACHE_KEY = "becoming-her-2027:session-cache";
const AFFIRMATIONS_CACHE_KEY = "becoming-her-2027:affirmations-cache";
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface CachedSession {
  userId: string;
  email: string | null;
  profile: ProfileRow | null;
  cachedAt: number;
}

interface CachedAffirmations {
  userId: string;
  items: AffirmationRow[];
  cachedAt: number;
}

export interface UserSessionContextValue {
  user: User | null;
  userId: string | null;
  profile: ProfileRow | null;
  affirmations: AffirmationRow[];
  loading: boolean;
  error: string | null;
  refreshProfile: () => Promise<void>;
  refreshAffirmations: () => Promise<void>;
  clearCache: () => void;
}

const UserSessionContext = createContext<UserSessionContextValue | null>(null);

function readJsonCache<T extends { cachedAt: number }>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as T;
    if (Date.now() - parsed.cachedAt > CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeJsonCache(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearUserSessionCache() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SESSION_CACHE_KEY);
    window.localStorage.removeItem(AFFIRMATIONS_CACHE_KEY);
    window.localStorage.removeItem("becoming-her-2027:dashboard-cache");
  } catch {
    // Ignore
  }
}

export function UserSessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [cachedUserId, setCachedUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [affirmations, setAffirmations] = useState<AffirmationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchFullSession = useCallback(async (force = false) => {
    try {
      const supabase = createClient();

      // Use local session cache first to avoid hammering auth/profile endpoints on route switches
      const cached = !force ? readJsonCache<CachedSession>(SESSION_CACHE_KEY) : null;
      const cachedAff = !force
        ? readJsonCache<CachedAffirmations>(AFFIRMATIONS_CACHE_KEY)
        : null;

      if (cached && cached.userId) {
        setCachedUserId(cached.userId);
        setProfile(cached.profile);
        setUser({ id: cached.userId, email: cached.email ?? undefined } as User);
        if (cachedAff && cachedAff.userId === cached.userId) {
          setAffirmations(cachedAff.items);
        }
        setLoading(false);
        return;
      }

      const {
        data: { user: authUser },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !authUser) {
        clearUserSessionCache();
        setUser(null);
        setCachedUserId(null);
        setProfile(null);
        setAffirmations([]);
        setError(userError ? userError.message : null);
        setLoading(false);
        return;
      }

      // Single parallel fetch for profile + affirmations (shared across entire app)
      const [profileRes, affRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, avatar_path, year_theme, water_goal_ml, leetcode_username, leetcode_profile_url, dsa_daily_target, dsa_weekly_target, created_at, updated_at")
          .eq("id", authUser.id)
          .maybeSingle<ProfileRow>(),
        listAffirmations(supabase),
      ]);

      const nextProfile = profileRes.data ?? null;
      const nextAff = affRes.data ?? [];

      setUser(authUser);
      setCachedUserId(authUser.id);
      setProfile(nextProfile);
      setAffirmations(nextAff);
      setError(profileRes.error ? profileRes.error.message : null);
      setLoading(false);

      writeJsonCache(SESSION_CACHE_KEY, {
        userId: authUser.id,
        email: authUser.email ?? null,
        profile: nextProfile,
        cachedAt: Date.now(),
      } satisfies CachedSession);

      writeJsonCache(AFFIRMATIONS_CACHE_KEY, {
        userId: authUser.id,
        items: nextAff,
        cachedAt: Date.now(),
      } satisfies CachedAffirmations);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load session.");
      setLoading(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const uid = user?.id ?? cachedUserId;
    if (!uid) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_path, year_theme, water_goal_ml, leetcode_username, leetcode_profile_url, dsa_daily_target, dsa_weekly_target, created_at, updated_at")
      .eq("id", uid)
      .maybeSingle<ProfileRow>();
    if (data) {
      setProfile(data);
      writeJsonCache(SESSION_CACHE_KEY, {
        userId: uid,
        email: user?.email ?? null,
        profile: data,
        cachedAt: Date.now(),
      } satisfies CachedSession);
    }
  }, [user, cachedUserId]);

  const refreshAffirmations = useCallback(async () => {
    const uid = user?.id ?? cachedUserId;
    if (!uid) return;
    const supabase = createClient();
    const res = await listAffirmations(supabase);
    if (!res.error && res.data) {
      setAffirmations(res.data);
      writeJsonCache(AFFIRMATIONS_CACHE_KEY, {
        userId: uid,
        items: res.data,
        cachedAt: Date.now(),
      } satisfies CachedAffirmations);
    }
  }, [user, cachedUserId]);

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    Promise.resolve().then(() => {
      if (active) {
        void fetchFullSession(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (!active) return;
      if (event === "SIGNED_OUT") {
        clearUserSessionCache();
        setUser(null);
        setCachedUserId(null);
        setProfile(null);
        setAffirmations([]);
      } else if (event === "SIGNED_IN") {
        void fetchFullSession(true);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [fetchFullSession]);

  const value = useMemo<UserSessionContextValue>(
    () => ({
      user,
      userId: user?.id ?? cachedUserId,
      profile,
      affirmations,
      loading,
      error,
      refreshProfile,
      refreshAffirmations,
      clearCache: clearUserSessionCache,
    }),
    [
      user,
      cachedUserId,
      profile,
      affirmations,
      loading,
      error,
      refreshProfile,
      refreshAffirmations,
    ]
  );

  return (
    <UserSessionContext.Provider value={value}>
      {children}
    </UserSessionContext.Provider>
  );
}

export function useUserSession() {
  return useContext(UserSessionContext);
}
