"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { AffirmationsSection } from "@/components/goals/AffirmationsSection";
import { GoalsSection } from "@/components/goals/GoalsSection";
import { IdentitySection } from "@/components/goals/IdentitySection";
import { JournalSection } from "@/components/goals/JournalSection";
import { VisionBoardSection } from "@/components/goals/VisionBoardSection";
import {
  Badge,
  Card,
  ErrorState,
  LoadingState,
  PageHeader,
} from "@/components/ui";
import { useAuthUser } from "@/hooks/useAuthUser";
import {
  listAffirmations,
  listGoalMilestones,
  listGoals,
  listIdentityStatements,
  listJournalEntries,
  listVisionItems,
} from "@/lib/queries/goals";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { getTodayIsoDate } from "@/lib/utils/date";
import type {
  AffirmationRow,
  Goal2027Row,
  GoalMilestoneRow,
  IdentityStatementRow,
  JournalEntryRow,
  VisionBoardItemRow,
} from "@/types";

type GoalsTab =
  | "vision"
  | "goals"
  | "affirmations"
  | "scripting"
  | "gratitude"
  | "identity";

const emptySubscribe = () => () => {};

export default function GoalsPage() {
  const { user, loading: authLoading } = useAuthUser();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const todayIso = isClient ? getTodayIsoDate() : "";

  const [activeTab, setActiveTab] = useState<GoalsTab>("vision");

  const [visionItems, setVisionItems] = useState<VisionBoardItemRow[]>([]);
  const [goals, setGoals] = useState<Goal2027Row[]>([]);
  const [milestones, setMilestones] = useState<GoalMilestoneRow[]>([]);
  const [affirmations, setAffirmations] = useState<AffirmationRow[]>([]);
  const [scriptingEntries, setScriptingEntries] = useState<JournalEntryRow[]>([]);
  const [gratitudeEntries, setGratitudeEntries] = useState<JournalEntryRow[]>([]);
  const [identityStatements, setIdentityStatements] = useState<
    IdentityStatementRow[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    try {
      const supabase = createClient();
      const [
        visionRes,
        goalsRes,
        msRes,
        affRes,
        scriptRes,
        gratRes,
        idRes,
      ] = await Promise.all([
        listVisionItems(supabase),
        listGoals(supabase),
        listGoalMilestones(supabase),
        listAffirmations(supabase),
        listJournalEntries(supabase, "scripting"),
        listJournalEntries(supabase, "gratitude"),
        listIdentityStatements(supabase),
      ]);

      const error =
        visionRes.error ||
        goalsRes.error ||
        msRes.error ||
        affRes.error ||
        scriptRes.error ||
        gratRes.error ||
        idRes.error;

      if (error) {
        return { error };
      }

      return {
        error: null,
        visionItems: visionRes.data ?? [],
        goals: goalsRes.data ?? [],
        milestones: msRes.data ?? [],
        affirmations: affRes.data ?? [],
        scriptingEntries: scriptRes.data ?? [],
        gratitudeEntries: gratRes.data ?? [],
        identityStatements: idRes.data ?? [],
      };
    } catch (err) {
      return {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load Goals & Manifestation HQ.",
      };
    }
  }, []);

  const applyData = useCallback(
    (res: Awaited<ReturnType<typeof fetchAll>>) => {
      if (res.error) {
        setFetchError(res.error);
        return;
      }
      setVisionItems(res.visionItems ?? []);
      setGoals(res.goals ?? []);
      setMilestones(res.milestones ?? []);
      setAffirmations(res.affirmations ?? []);
      setScriptingEntries(res.scriptingEntries ?? []);
      setGratitudeEntries(res.gratitudeEntries ?? []);
      setIdentityStatements(res.identityStatements ?? []);
      setFetchError(null);
    },
    []
  );

  const handleRetry = useCallback(async () => {
    setLoading(true);
    const res = await fetchAll();
    applyData(res);
    setLoading(false);
  }, [fetchAll, applyData]);

  useEffect(() => {
    let active = true;
    if (authLoading) return;

    if (!user) {
      Promise.resolve().then(() => {
        if (active) setLoading(false);
      });
      return;
    }

    fetchAll().then((res) => {
      if (!active) return;
      applyData(res);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [authLoading, user, fetchAll, applyData]);

  const completedGoals = goals.filter((g) => g.completed).length;

  const tabs: Array<{ id: GoalsTab; label: string }> = [
    { id: "vision", label: "Vision Board" },
    { id: "goals", label: `Goals (${goals.length})` },
    { id: "affirmations", label: "Affirmations" },
    { id: "scripting", label: "Scripting Journal" },
    { id: "gratitude", label: "Gratitude Journal" },
    { id: "identity", label: "Identity Statements" },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="2027 Chapter"
        title="Goals & Manifestation HQ"
        description="Your calming, private sanctuary for visualizing 2027, journaling with intention, and turning dreams into milestones."
        action={<Badge tone="lavender">Private &amp; Encrypted</Badge>}
      />

      {authLoading || loading ? (
        <LoadingState message="Opening your 2027 sanctuary..." />
      ) : fetchError ? (
        <ErrorState
          title="Could not load Goals & Manifestation HQ"
          message={
            fetchError.includes("affirmations") ||
            fetchError.includes("identity_statements") ||
            fetchError.includes("entry_type") ||
            fetchError.includes("card_type") ||
            fetchError.includes("target_date")
              ? `${fetchError} — Please run migration 20261224000005_goals_manifestation_hq.sql in Supabase SQL Editor.`
              : fetchError
          }
          onRetry={handleRetry}
        />
      ) : (
        <>
          {/* Soft Overview Strip */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card tone="blush">
              <p className="text-xs font-medium tracking-wider text-rose-deep uppercase">
                Vision Cards
              </p>
              <p className="mt-1.5 font-display text-3xl font-semibold text-ink">
                {visionItems.length}
              </p>
            </Card>
            <Card tone="champagne">
              <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                Goals Achieved
              </p>
              <p className="mt-1.5 font-display text-3xl font-semibold text-ink">
                {goals.length === 0 ? "0" : `${completedGoals}/${goals.length}`}
              </p>
            </Card>
            <Card tone="lavender">
              <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                Affirmations
              </p>
              <p className="mt-1.5 font-display text-3xl font-semibold text-ink">
                {affirmations.length}
              </p>
            </Card>
            <Card tone="surface">
              <p className="text-xs font-medium tracking-wider text-ink-subtle uppercase">
                Journal Entries
              </p>
              <p className="mt-1.5 font-display text-3xl font-semibold text-ink">
                {scriptingEntries.length + gratitudeEntries.length}
              </p>
            </Card>
          </section>

          {/* Editorial Tab Bar */}
          <div className="flex flex-wrap gap-2 border-b border-border pb-3">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "rounded-xl px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer",
                  activeTab === tab.id
                    ? "bg-blush/80 text-ink shadow-[var(--shadow-card)]"
                    : "text-ink-muted hover:bg-champagne/50 hover:text-ink"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {user && (
            <>
              {activeTab === "vision" && (
                <VisionBoardSection
                  userId={user.id}
                  items={visionItems}
                  onItemsChange={setVisionItems}
                />
              )}
              {activeTab === "goals" && (
                <GoalsSection
                  userId={user.id}
                  goals={goals}
                  milestones={milestones}
                  onGoalsChange={setGoals}
                  onMilestonesChange={setMilestones}
                />
              )}
              {activeTab === "affirmations" && (
                <AffirmationsSection
                  userId={user.id}
                  affirmations={affirmations}
                  todayIso={todayIso}
                  onAffirmationsChange={setAffirmations}
                />
              )}
              {activeTab === "scripting" && (
                <JournalSection
                  userId={user.id}
                  entryType="scripting"
                  entries={scriptingEntries}
                  todayIso={todayIso}
                  onEntriesChange={setScriptingEntries}
                />
              )}
              {activeTab === "gratitude" && (
                <JournalSection
                  userId={user.id}
                  entryType="gratitude"
                  entries={gratitudeEntries}
                  todayIso={todayIso}
                  onEntriesChange={setGratitudeEntries}
                />
              )}
              {activeTab === "identity" && (
                <IdentitySection
                  userId={user.id}
                  statements={identityStatements}
                  onStatementsChange={setIdentityStatements}
                />
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
