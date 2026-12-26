"use client";

import { useUserSession } from "@/components/providers/UserSessionProvider";

export interface DisplayAffirmation {
  id: string;
  text: string;
  category: string;
  is_favorite: boolean;
}

export const BUILT_IN_AFFIRMATIONS: DisplayAffirmation[] = [
  {
    id: "builtin-1",
    text: "I am stepping into 2027 with calm confidence, discipline, and grace.",
    category: "confidence",
    is_favorite: true,
  },
  {
    id: "builtin-2",
    text: "Every small daily habit I keep is quietly building my dream life.",
    category: "growth",
    is_favorite: true,
  },
  {
    id: "builtin-3",
    text: "I attract aligned career opportunities, meaningful work, and abundance.",
    category: "career",
    is_favorite: true,
  },
  {
    id: "builtin-4",
    text: "My mind is sharp, my problem-solving grows stronger every single day.",
    category: "growth",
    is_favorite: false,
  },
  {
    id: "builtin-5",
    text: "I honor my rest, nourish my body, and glow from the inside out.",
    category: "wellness",
    is_favorite: true,
  },
  {
    id: "builtin-6",
    text: "I release rushing and trust that what is meant for me is unfolding in divine timing.",
    category: "peace",
    is_favorite: false,
  },
  {
    id: "builtin-7",
    text: "I walk into every interview, exam, and room knowing I belong there.",
    category: "career",
    is_favorite: true,
  },
  {
    id: "builtin-8",
    text: "Consistency comes naturally to me; I show up for myself with softness and strength.",
    category: "confidence",
    is_favorite: false,
  },
];

/**
 * Reads cached affirmations from UserSessionProvider — ZERO duplicate API calls!
 * Automatically falls back to curated built-in affirmations when none are saved yet.
 */
export function useAffirmations() {
  const ctx = useUserSession();
  const affirmations = ctx?.affirmations ?? [];
  const loading = ctx?.loading ?? false;

  const favorites = affirmations.filter((a) => a.is_favorite);
  const customPool: DisplayAffirmation[] = (
    favorites.length > 0 ? favorites : affirmations
  ).map((a) => ({
    id: a.id,
    text: a.text,
    category: a.category,
    is_favorite: a.is_favorite,
  }));

  const pool: DisplayAffirmation[] =
    customPool.length > 0 ? customPool : BUILT_IN_AFFIRMATIONS;

  return {
    affirmations,
    pool,
    loading,
    refresh: ctx?.refreshAffirmations ?? (async () => {}),
  };
}
