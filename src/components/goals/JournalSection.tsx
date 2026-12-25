"use client";

import { useState } from "react";
import { Calendar, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Textarea,
} from "@/components/ui";
import {
  createJournalEntry,
  deleteJournalEntry,
  updateJournalEntry,
} from "@/lib/queries/goals";
import { createClient } from "@/lib/supabase/client";
import { formatShortDate } from "@/lib/utils/habits";
import type { JournalEntryRow } from "@/types";

interface JournalSectionProps {
  userId: string;
  entryType: "scripting" | "gratitude";
  entries: JournalEntryRow[];
  todayIso: string;
  onEntriesChange: (list: JournalEntryRow[]) => void;
}

export function JournalSection({
  userId,
  entryType,
  entries,
  todayIso,
  onEntriesChange,
}: JournalSectionProps) {
  const isGratitude = entryType === "gratitude";

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<JournalEntryRow | null>(null);
  const [entryDate, setEntryDate] = useState(todayIso);
  const [prompt, setPrompt] = useState("");
  const [reflection, setReflection] = useState("");
  const [gratitudeText, setGratitudeText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setEditing(null);
    setEntryDate(todayIso);
    setPrompt("");
    setReflection("");
    setGratitudeText("");
    setError(null);
    setShowForm(false);
  };

  const openEdit = (entry: JournalEntryRow) => {
    setEditing(entry);
    setEntryDate(entry.entry_date);
    setPrompt(entry.prompt);
    setReflection(entry.reflection);
    setGratitudeText(entry.gratitude.join("\n"));
    setError(null);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const gratitudeItems = gratitudeText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    if (isGratitude && gratitudeItems.length === 0 && !reflection.trim()) {
      setError("Please add at least one thing you are grateful for.");
      return;
    }
    if (!isGratitude && !reflection.trim()) {
      setError("Please write your scripting entry.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const payload = {
        entry_date: entryDate || todayIso,
        prompt: prompt.trim(),
        reflection: reflection.trim(),
        gratitude: isGratitude ? gratitudeItems : [],
      };

      if (editing) {
        const res = await updateJournalEntry(supabase, editing.id, payload);
        if (res.error || !res.data) {
          setError(res.error ?? "Could not update entry.");
          return;
        }
        onEntriesChange(
          entries.map((entry) => (entry.id === editing.id ? res.data! : entry))
        );
      } else {
        const res = await createJournalEntry(supabase, {
          user_id: userId,
          entry_type: entryType,
          ...payload,
        });
        if (res.error || !res.data) {
          setError(res.error ?? "Could not save entry.");
          return;
        }
        onEntriesChange([res.data, ...entries]);
      }

      resetForm();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      const supabase = createClient();
      const res = await deleteJournalEntry(supabase, id);
      if (!res.error) {
        onEntriesChange(entries.filter((e) => e.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-display text-2xl font-semibold text-ink">
            {isGratitude ? "Gratitude Journal" : "Scripting Journal"}
          </h3>
          <p className="text-sm text-ink-muted">
            {isGratitude
              ? "Pause to notice small moments of warmth and abundance each day."
              : "Write privately in the present tense about the life you are stepping into."}
          </p>
        </div>

        <Button
          size="sm"
          onClick={() => (showForm ? resetForm() : setShowForm(true))}
        >
          {showForm ? (
            <>
              <X className="h-4 w-4" />
              <span>Close</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              <span>New Entry</span>
            </>
          )}
        </Button>
      </div>

      {showForm && (
        <Card tone="champagne">
          <CardHeader>
            <CardTitle>
              {editing
                ? "Edit Journal Entry"
                : isGratitude
                ? "Today's Gratitude Note"
                : "New Scripting Entry"}
            </CardTitle>
            <CardDescription>
              Private to your account under PostgreSQL Row Level Security.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose/30 bg-blush/80 px-3.5 py-2 text-xs text-rose-deep"
                >
                  {error}
                </p>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  id={`j-date-${entryType}`}
                  type="date"
                  label="Date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  disabled={submitting}
                />
                <div className="sm:col-span-2">
                  <Input
                    id={`j-prompt-${entryType}`}
                    label={isGratitude ? "Theme (optional)" : "Title / Prompt"}
                    placeholder={
                      isGratitude
                        ? "e.g., Quiet morning energy"
                        : "e.g., A day in my life in December 2027"
                    }
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    disabled={submitting}
                  />
                </div>
              </div>

              {isGratitude && (
                <Textarea
                  id="j-gratitude-list"
                  label="Things I am grateful for (one per line)"
                  placeholder={"A peaceful cup of tea\nConsistency in my study routine\nSupportive friends"}
                  value={gratitudeText}
                  onChange={(e) => setGratitudeText(e.target.value)}
                  disabled={submitting}
                  className="min-h-[92px]"
                />
              )}

              <Textarea
                id={`j-reflection-${entryType}`}
                label={isGratitude ? "Reflection (optional)" : "Entry"}
                placeholder={
                  isGratitude
                    ? "How did today feel overall?"
                    : "Dear universe, I am so grateful that..."
                }
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                disabled={submitting}
                className="min-h-[120px]"
              />

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetForm}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{editing ? "Save Changes" : "Save Entry"}</span>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {entries.length === 0 ? (
        <EmptyState
          title={
            isGratitude ? "No gratitude entries yet" : "Your scripting journal is open"
          }
          description={
            isGratitude
              ? "Capture three small things you appreciated today."
              : "Begin documenting your vision in calm, private entries."
          }
          action={
            <Button size="sm" onClick={() => setShowForm(true)}>
              <Plus className="h-4 w-4" />
              <span>Write First Entry</span>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {entries.map((entry) => (
            <Card key={entry.id} tone="surface" className="p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wider text-rose-deep uppercase">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatShortDate(entry.entry_date)}
                  </p>
                  {entry.prompt && (
                    <h4 className="font-display text-xl font-semibold text-ink">
                      {entry.prompt}
                    </h4>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label="Edit entry"
                    onClick={() => openEdit(entry)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-champagne/60 hover:text-ink cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete entry"
                    disabled={busyId === entry.id}
                    onClick={() => handleDelete(entry.id)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-blush/80 hover:text-rose-deep cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {entry.gratitude.length > 0 && (
                <ul className="mt-3 space-y-1.5 rounded-xl bg-champagne/40 p-3.5 text-sm text-ink">
                  {entry.gratitude.map((g, idx) => (
                    <li key={`${entry.id}-g-${idx}`} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose" />
                      <span>{g}</span>
                    </li>
                  ))}
                </ul>
              )}

              {entry.reflection && (
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink-muted">
                  {entry.reflection}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
