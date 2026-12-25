"use client";

import { useEffect, useState } from "react";
import { ImagePlus, Loader2, Pencil, Trash2, Type, X } from "lucide-react";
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
  Textarea,
} from "@/components/ui";
import {
  createVisionItem,
  deleteVisionItem,
  updateVisionItem,
} from "@/lib/queries/goals";
import {
  deletePrivateMedia,
  getSignedMediaUrl,
  uploadPrivateMedia,
} from "@/lib/queries/storage";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import type { VisionBoardItemRow } from "@/types";

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
];
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB (matches bucket limit)

const PILLARS: Array<{ value: VisionBoardItemRow["pillar"]; label: string }> = [
  { value: "vision", label: "Vision & Lifestyle" },
  { value: "career", label: "Career" },
  { value: "dsa", label: "Engineering & DSA" },
  { value: "college", label: "Academics" },
  { value: "wellness", label: "Health & Beauty" },
  { value: "habits", label: "Daily Rituals" },
];

const TONE_CLASS: Record<VisionBoardItemRow["accent_tone"], string> = {
  blush: "bg-blush/70 border-rose/20",
  champagne: "bg-champagne/70 border-border-strong",
  lavender: "bg-lavender-soft/80 border-lavender/30",
  sage: "bg-sage/15 border-sage/25",
};

interface VisionBoardSectionProps {
  userId: string;
  items: VisionBoardItemRow[];
  onItemsChange: (items: VisionBoardItemRow[]) => void;
}

export function VisionBoardSection({
  userId,
  items,
  onItemsChange,
}: VisionBoardSectionProps) {
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [pillarFilter, setPillarFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<VisionBoardItemRow | null>(null);

  const [cardType, setCardType] = useState<"image" | "text">("image");
  const [title, setTitle] = useState("");
  const [pillar, setPillar] = useState<VisionBoardItemRow["pillar"]>("vision");
  const [accentTone, setAccentTone] =
    useState<VisionBoardItemRow["accent_tone"]>("blush");
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Fetch short-lived signed URLs for private storage image cards
  useEffect(() => {
    let active = true;
    const supabase = createClient();
    const imageItems = items.filter((item) => item.image_path);

    if (imageItems.length === 0) return;

    Promise.all(
      imageItems.map(async (item) => {
        const res = await getSignedMediaUrl(supabase, item.image_path!);
        return [item.id, res.url] as const;
      })
    ).then((pairs) => {
      if (!active) return;
      const next: Record<string, string> = {};
      for (const [id, url] of pairs) {
        if (url) next[id] = url;
      }
      setSignedUrls(next);
    });

    return () => {
      active = false;
    };
  }, [items]);

  const resetForm = () => {
    setEditing(null);
    setCardType("image");
    setTitle("");
    setPillar("vision");
    setAccentTone("blush");
    setCaption("");
    setFile(null);
    setError(null);
    setShowForm(false);
  };

  const openEdit = (item: VisionBoardItemRow) => {
    setEditing(item);
    setCardType(item.card_type);
    setTitle(item.title);
    setPillar(item.pillar);
    setAccentTone(item.accent_tone);
    setCaption(item.caption ?? "");
    setFile(null);
    setError(null);
    setShowForm(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const selected = e.target.files?.[0] ?? null;
    if (!selected) {
      setFile(null);
      return;
    }
    if (!ALLOWED_TYPES.includes(selected.type)) {
      setError("Please choose a JPEG, PNG, WebP, or HEIC image.");
      e.target.value = "";
      return;
    }
    if (selected.size > MAX_FILE_BYTES) {
      setError("Image must be 5 MB or smaller.");
      e.target.value = "";
      return;
    }
    setFile(selected);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Please enter a title for your vision card.");
      return;
    }
    if (!editing && cardType === "image" && !file) {
      setError("Please select an image to upload, or switch to a Text Card.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      let imagePath = editing?.image_path ?? null;

      if (cardType === "image" && file) {
        const uploadRes = await uploadPrivateMedia(
          supabase,
          userId,
          "vision",
          file
        );
        if (uploadRes.error || !uploadRes.path) {
          setError(uploadRes.error ?? "Image upload failed.");
          return;
        }
        // Clean up old file if replacing
        if (editing?.image_path && editing.image_path !== uploadRes.path) {
          await deletePrivateMedia(supabase, editing.image_path);
        }
        imagePath = uploadRes.path;
      }

      if (editing) {
        const res = await updateVisionItem(supabase, editing.id, {
          title: title.trim(),
          pillar,
          card_type: cardType,
          accent_tone: accentTone,
          caption: caption.trim() || null,
          image_path: cardType === "text" ? null : imagePath,
        });
        if (res.error || !res.data) {
          setError(res.error ?? "Could not update vision card.");
          return;
        }
        onItemsChange(
          items.map((item) => (item.id === editing.id ? res.data! : item))
        );
      } else {
        const res = await createVisionItem(supabase, {
          user_id: userId,
          title: title.trim(),
          pillar,
          card_type: cardType,
          accent_tone: accentTone,
          caption: caption.trim() || null,
          image_path: cardType === "text" ? null : imagePath,
        });
        if (res.error || !res.data) {
          setError(res.error ?? "Could not save vision card.");
          return;
        }
        onItemsChange([res.data, ...items]);
      }

      resetForm();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: VisionBoardItemRow) => {
    setBusyId(item.id);
    setError(null);
    try {
      const supabase = createClient();
      const res = await deleteVisionItem(supabase, item.id);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (item.image_path) {
        await deletePrivateMedia(supabase, item.image_path);
      }
      onItemsChange(items.filter((i) => i.id !== item.id));
    } finally {
      setBusyId(null);
    }
  };

  const visibleItems =
    pillarFilter === "all"
      ? items
      : items.filter((item) => item.pillar === pillarFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Select
          id="vision-filter"
          label="Category"
          value={pillarFilter}
          onChange={(e) => setPillarFilter(e.target.value)}
          className="w-48"
        >
          <option value="all">All Categories</option>
          {PILLARS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </Select>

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
              <ImagePlus className="h-4 w-4" />
              <span>Add to Vision Board</span>
            </>
          )}
        </Button>
      </div>

      {showForm && (
        <Card tone="champagne">
          <CardHeader>
            <CardTitle>
              {editing ? "Edit Vision Card" : "Add to Your 2027 Vision Board"}
            </CardTitle>
            <CardDescription>
              Images are stored privately in Supabase Storage under your account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose/30 bg-blush/80 px-3.5 py-2.5 text-xs text-rose-deep"
                >
                  {error}
                </p>
              )}

              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={cardType === "image" ? "primary" : "outline"}
                  onClick={() => setCardType("image")}
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>Image Card</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={cardType === "text" ? "primary" : "outline"}
                  onClick={() => setCardType("text")}
                >
                  <Type className="h-3.5 w-3.5" />
                  <span>Text Card</span>
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  id="vision-title"
                  label="Title"
                  placeholder="e.g., Dream Software Role"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={submitting}
                  required
                />
                <Select
                  id="vision-pillar"
                  label="Category"
                  value={pillar}
                  onChange={(e) =>
                    setPillar(e.target.value as VisionBoardItemRow["pillar"])
                  }
                  disabled={submitting}
                >
                  {PILLARS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </Select>
                <Select
                  id="vision-tone"
                  label="Card Tone"
                  value={accentTone}
                  onChange={(e) =>
                    setAccentTone(
                      e.target.value as VisionBoardItemRow["accent_tone"]
                    )
                  }
                  disabled={submitting}
                >
                  <option value="blush">Soft Blush</option>
                  <option value="champagne">Champagne</option>
                  <option value="lavender">Muted Lavender</option>
                  <option value="sage">Calm Sage</option>
                </Select>
              </div>

              {cardType === "image" && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="vision-file"
                    className="text-xs font-medium tracking-wide text-ink-muted uppercase"
                  >
                    Private Image (JPEG/PNG/WebP/HEIC · max 5 MB)
                  </label>
                  <input
                    id="vision-file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/heic"
                    onChange={handleFileChange}
                    disabled={submitting}
                    className="block w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink file:mr-3 file:rounded-lg file:border-0 file:bg-blush file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-rose-deep cursor-pointer"
                  />
                </div>
              )}

              <Textarea
                id="vision-caption"
                label="Caption / Intention"
                placeholder="Why this vision feels meaningful for your 2027..."
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                disabled={submitting}
                className="min-h-[68px]"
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
                      <span>{file ? "Uploading..." : "Saving..."}</span>
                    </>
                  ) : (
                    <span>{editing ? "Save Card" : "Add Card"}</span>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {visibleItems.length === 0 ? (
        <EmptyState
          title="Your 2027 vision board awaits"
          description="Pin inspiring private photos or soft editorial text cards representing the life you are creating."
          action={
            <Button size="sm" onClick={() => setShowForm(true)}>
              <ImagePlus className="h-4 w-4" />
              <span>Add First Vision Card</span>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((item) => {
            const imgUrl = signedUrls[item.id];
            return (
              <Card
                key={item.id}
                hoverable
                className={cn(
                  "overflow-hidden p-0",
                  item.card_type === "text" && TONE_CLASS[item.accent_tone]
                )}
              >
                {item.card_type === "image" && item.image_path && (
                  <div className="aspect-[4/3] w-full overflow-hidden bg-champagne/60">
                    {imgUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imgUrl}
                        alt={item.title}
                        className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-ink-subtle">
                        Loading private image...
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-2.5 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <Badge tone="neutral" className="capitalize">
                      {item.pillar}
                    </Badge>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Edit ${item.title}`}
                        onClick={() => openEdit(item)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-surface/80 hover:text-ink cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${item.title}`}
                        disabled={busyId === item.id}
                        onClick={() => handleDelete(item)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-blush/80 hover:text-rose-deep disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <h3 className="font-display text-xl font-semibold text-ink">
                    {item.title}
                  </h3>
                  {item.caption && (
                    <p className="text-sm leading-relaxed text-ink-muted">
                      {item.caption}
                    </p>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
