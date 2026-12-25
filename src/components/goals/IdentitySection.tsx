"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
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
  createIdentityStatement,
  deleteIdentityStatement,
} from "@/lib/queries/goals";
import { createClient } from "@/lib/supabase/client";
import type { IdentityStatementRow } from "@/types";

interface IdentitySectionProps {
  userId: string;
  statements: IdentityStatementRow[];
  onStatementsChange: (list: IdentityStatementRow[]) => void;
}

const CATEGORIES: IdentityStatementRow["category"][] = [
  "career",
  "mindset",
  "wellness",
  "academics",
  "relationships",
  "lifestyle",
];

export function IdentitySection({
  userId,
  statements,
  onStatementsChange,
}: IdentitySectionProps) {
  const [statement, setStatement] = useState("");
  const [category, setCategory] =
    useState<IdentityStatementRow["category"]>("mindset");
  const [filter, setFilter] = useState("all");
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!statement.trim()) {
      setError("Please enter an identity statement.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const res = await createIdentityStatement(supabase, {
        user_id: userId,
        statement: statement.trim(),
        category,
      });
      if (res.error || !res.data) {
        setError(res.error ?? "Could not save statement.");
        return;
      }
      onStatementsChange([res.data, ...statements]);
      setStatement("");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      const supabase = createClient();
      const res = await deleteIdentityStatement(supabase, id);
      if (!res.error) {
        onStatementsChange(statements.filter((s) => s.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  };

  const visible =
    filter === "all"
      ? statements
      : statements.filter((s) => s.category === filter);

  return (
    <div className="space-y-6">
      <Card tone="surface">
        <CardHeader>
          <CardTitle>Identity Statements</CardTitle>
          <CardDescription>
            Define the standards and beliefs of the woman you are becoming in 2027.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleAdd}
            className="grid gap-3 sm:grid-cols-12 items-end"
          >
            <div className="sm:col-span-7">
              <Input
                id="identity-text"
                label="I am someone who..."
                placeholder="I am someone who shows up consistently even on quiet days."
                value={statement}
                onChange={(e) => setStatement(e.target.value)}
                disabled={submitting}
                required
              />
            </div>
            <div className="sm:col-span-3">
              <Select
                id="identity-cat"
                label="Category"
                value={category}
                onChange={(e) =>
                  setCategory(
                    e.target.value as IdentityStatementRow["category"]
                  )
                }
                disabled={submitting}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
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

      {statements.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={filter === "all" ? "primary" : "outline"}
            onClick={() => setFilter("all")}
          >
            All ({statements.length})
          </Button>
          {CATEGORIES.map((c) => {
            const count = statements.filter((s) => s.category === c).length;
            if (count === 0) return null;
            return (
              <Button
                key={c}
                size="sm"
                variant={filter === c ? "primary" : "outline"}
                onClick={() => setFilter(c)}
                className="capitalize"
              >
                {c} ({count})
              </Button>
            );
          })}
        </div>
      )}

      {visible.length === 0 ? (
        <EmptyState
          title="No identity statements yet"
          description="Anchor your habits with clear identity-based statements organized by life area."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {visible.map((item) => (
            <Card key={item.id} tone="champagne" className="p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="font-display text-xl italic leading-snug text-ink">
                  {item.statement}
                </p>
                <button
                  type="button"
                  aria-label="Delete statement"
                  disabled={busyId === item.id}
                  onClick={() => handleDelete(item.id)}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-blush/80 hover:text-rose-deep cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-3">
                <Badge tone="lavender" className="capitalize">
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
