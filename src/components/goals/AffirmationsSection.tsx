"use client";

import { useState } from "react";
import { Heart, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Select,
} from "@/components/ui";
import {
  createAffirmation,
  deleteAffirmation,
  updateAffirmation,
} from "@/lib/queries/goals";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import type { AffirmationRow } from "@/types";

interface AffirmationsSectionProps {
  userId: string;
  affirmations: AffirmationRow[];
  todayIso: string;
  onAffirmationsChange: (list: AffirmationRow[]) => void;
}

const CATEGORIES: AffirmationRow["category"][] = [
  "confidence",
  "career",
  "wellness",
  "abundance",
  "peace",
  "growth",
];

export function AffirmationsSection({
  userId,
  affirmations,
  todayIso,
  onAffirmationsChange,
}: AffirmationsSectionProps) {
  const [text, setText] = useState("");
  const [category, setCategory] =
    useState<AffirmationRow["category"]>("confidence");
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Pick a deterministic daily affirmation from the user's saved list
  const dailyAffirmation = (() => {
    if (affirmations.length === 0) return null;
    const pool = affirmations.filter((a) => a.is_favorite);
    const source = pool.length > 0 ? pool : affirmations;
    const seed = todayIso.split("-").reduce((acc, n) => acc + Number(n || 0), 0);
    return source[seed % source.length];
  })();

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!text.trim()) {
      setError("Please write an affirmation.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const res = await createAffirmation(supabase, {
        user_id: userId,
        text: text.trim(),
        category,
        is_favorite: false,
      });
      if (res.error || !res.data) {
        setError(res.error ?? "Could not save affirmation.");
        return;
      }
      onAffirmationsChange([res.data, ...affirmations]);
      setText("");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleFavorite = async (item: AffirmationRow) => {
    setBusyId(item.id);
    try {
      const supabase = createClient();
      const res = await updateAffirmation(supabase, item.id, {
        is_favorite: !item.is_favorite,
      });
      if (res.data) {
        onAffirmationsChange(
          affirmations
            .map((a) => (a.id === item.id ? res.data! : a))
            .sort((a, b) => Number(b.is_favorite) - Number(a.is_favorite))
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      const supabase = createClient();
      const res = await deleteAffirmation(supabase, id);
      if (!res.error) {
        onAffirmationsChange(affirmations.filter((a) => a.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {dailyAffirmation && (
        <Card tone="lavender" className="text-center py-8 px-6">
          <div className="mx-auto mb-3 inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.22em] text-rose-deep uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Today&apos;s Affirmation</span>
          </div>
          <p className="mx-auto max-w-2xl font-display text-2xl italic font-medium leading-relaxed text-ink sm:text-3xl">
            &ldquo;{dailyAffirmation.text}&rdquo;
          </p>
          <div className="mt-4">
            <Badge tone="neutral" className="capitalize">
              {dailyAffirmation.category}
            </Badge>
          </div>
        </Card>
      )}

      <Card tone="surface">
        <CardHeader>
          <CardTitle>Add Personal Affirmation</CardTitle>
          <CardDescription>
            Favorite the ones that resonate most to feature them daily.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleAdd}
            className="grid gap-3 sm:grid-cols-12 items-end"
          >
            <div className="sm:col-span-7">
              <Input
                id="aff-text"
                label="Affirmation"
                placeholder="I am calm, capable, and attracting aligned opportunities."
                value={text}
                onChange={(e) => setText(e.target.value)}
                disabled={submitting}
                required
              />
            </div>
            <div className="sm:col-span-3">
              <Select
                id="aff-cat"
                label="Category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as AffirmationRow["category"])
                }
                disabled={submitting}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c} className="capitalize">
                    {c.charAt(0).toUpperCase() + c.slice(1)}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Button
                type="submit"
                size="md"
                className="w-full"
                disabled={submitting}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    <span>Add</span>
                  </>
                )}
              </Button>
            </div>
          </form>
          {error && (
            <p role="alert" className="mt-2 text-xs text-rose-deep">
              {error}
            </p>
          )}
        </CardContent>
      </Card>

      {affirmations.length === 0 ? (
        <EmptyState
          title="Write your first affirmation"
          description="Save words that ground your confidence and gently remind you of who you are becoming in 2027."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {affirmations.map((item) => (
            <Card key={item.id} tone={item.is_favorite ? "blush" : "surface"} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="font-display text-lg italic leading-snug text-ink">
                  &ldquo;{item.text}&rdquo;
                </p>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={item.is_favorite ? "Unfavorite" : "Favorite"}
                    disabled={busyId === item.id}
                    onClick={() => handleToggleFavorite(item)}
                    className={cn(
                      "inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer",
                      item.is_favorite
                        ? "text-rose-deep bg-surface/70"
                        : "text-ink-subtle hover:bg-champagne/60 hover:text-rose-deep"
                    )}
                  >
                    <Heart
                      className="h-4 w-4"
                      fill={item.is_favorite ? "currentColor" : "none"}
                    />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete affirmation"
                    disabled={busyId === item.id}
                    onClick={() => handleDelete(item.id)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-blush/80 hover:text-rose-deep cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="mt-3">
                <Badge tone="neutral" className="capitalize">
                  {item.category}
                </Badge>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
