"use client";

import { useState } from "react";
import { Check, ExternalLink, Loader2, ShieldCheck } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from "@/components/ui";
import { updateLeetCodeProfileSettings } from "@/lib/queries/dsa";
import { createClient } from "@/lib/supabase/client";
import {
  buildLeetCodeProfileUrl,
  normalizeLeetCodeUsername,
} from "@/lib/utils/leetcodeCsv";
import type { ProfileRow } from "@/types";

interface LeetCodeProfileCardProps {
  userId: string;
  profile: ProfileRow | null;
  onSaved: () => Promise<void>;
}

export function LeetCodeProfileCard({
  userId,
  profile,
  onSaved,
}: LeetCodeProfileCardProps) {
  const [username, setUsername] = useState(profile?.leetcode_username ?? "");
  const [dailyTarget, setDailyTarget] = useState(
    String(profile?.dsa_daily_target ?? 2)
  );
  const [weeklyTarget, setWeeklyTarget] = useState(
    String(profile?.dsa_weekly_target ?? 12)
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalizedHandle = normalizeLeetCodeUsername(username);
  const publicUrl = buildLeetCodeProfileUrl(normalizedHandle);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    const daily = Math.min(15, Math.max(1, Number(dailyTarget) || 2));
    const weekly = Math.min(100, Math.max(1, Number(weeklyTarget) || 12));

    setSaving(true);
    try {
      const supabase = createClient();
      const res = await updateLeetCodeProfileSettings(supabase, userId, {
        leetcode_username: normalizedHandle || null,
        leetcode_profile_url: publicUrl || null,
        dsa_daily_target: daily,
        dsa_weekly_target: weekly,
      });

      if (res.error) {
        setError(res.error);
        return;
      }

      await onSaved();
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card tone="surface" className="max-w-2xl">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>LeetCode Profile &amp; Study Targets</CardTitle>
            <CardDescription>
              Store your public handle and realistic daily/weekly practice goals.
            </CardDescription>
          </div>
          {profile?.leetcode_profile_url && (
            <a
              href={profile.leetcode_profile_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/80 bg-white/60 px-3.5 text-xs font-medium text-rose-deep backdrop-blur-md hover:bg-white/90 transition-colors"
            >
              <span>Open Public Profile</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <p
              role="alert"
              className="rounded-2xl border border-rose/30 bg-blush/70 px-3.5 py-2.5 text-xs text-rose-deep"
            >
              {error}
            </p>
          )}

          <Input
            id="lc-username"
            label="LeetCode Username (Public Only)"
            placeholder="e.g., janedoe"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            hint={
              publicUrl
                ? `Public URL: ${publicUrl}`
                : "Enter your handle (never enter your password or cookies)."
            }
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              id="lc-daily-target"
              type="number"
              min={1}
              max={15}
              label="Daily Target (problems/day)"
              value={dailyTarget}
              onChange={(e) => setDailyTarget(e.target.value)}
            />
            <Input
              id="lc-weekly-target"
              type="number"
              min={1}
              max={100}
              label="Weekly Target (problems/week)"
              value={weeklyTarget}
              onChange={(e) => setWeeklyTarget(e.target.value)}
            />
          </div>

          <div className="flex items-start gap-2 rounded-2xl border border-white/75 bg-white/45 px-3.5 py-2.5 text-xs text-ink-muted">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage" />
            <p>
              Becoming Her never requests LeetCode passwords, session cookies, or
              CSRF tokens, and does not scrape LeetCode. Progress is managed via
              manual entry and CSV import.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Settings</span>
              )}
            </Button>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-sage">
                <Check className="h-3.5 w-3.5" />
                Saved
              </span>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
