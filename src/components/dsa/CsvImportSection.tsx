"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Download, Loader2, Upload } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { bulkInsertDsaProblems } from "@/lib/queries/dsa";
import { createClient } from "@/lib/supabase/client";
import {
  buildSampleCsv,
  CSV_TEMPLATE_HEADERS,
  parseAndValidateCsv,
  type CsvImportPreview,
} from "@/lib/utils/leetcodeCsv";
import type { DsaProblemRow } from "@/types";

interface CsvImportSectionProps {
  userId: string;
  existingSlugs: Set<string>;
  onImported: (added: DsaProblemRow[]) => void;
}

export function CsvImportSection({
  userId,
  existingSlugs,
  onImported,
}: CsvImportSectionProps) {
  const [preview, setPreview] = useState<CsvImportPreview | null>(null);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleDownloadTemplate = () => {
    const csv = buildSampleCsv();
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "becoming-her-leetcode-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setSuccessMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const result = parseAndValidateCsv(text, existingSlugs);
      setPreview(result);
    } catch {
      setError("Could not read the CSV file. Please upload a valid UTF-8 .csv.");
    }
    e.target.value = "";
  };

  const handleConfirmImport = async () => {
    if (!preview || preview.validRows.length === 0) return;
    setImporting(true);
    setError(null);

    try {
      const supabase = createClient();
      const res = await bulkInsertDsaProblems(
        supabase,
        preview.validRows.map((r) => ({
          user_id: userId,
          title: r.title,
          platform: "LeetCode",
          topic: r.topic,
          difficulty: r.difficulty,
          status: r.status,
          solved_date: r.solved_date,
          attempted_date: r.attempted_date,
          problem_url: r.problem_url,
          problem_slug: r.problem_slug,
          solution_url: r.solution_url,
          notes: r.notes,
          is_difficult: r.is_difficult,
        }))
      );

      if (res.error) {
        setError(res.error);
        return;
      }

      const added = res.data ?? [];
      onImported(added);
      setSuccessMsg(`Successfully imported ${added.length} problem${added.length === 1 ? "" : "s"}!`);
      setPreview(null);
    } finally {
      setImporting(false);
    }
  };

  return (
    <Card tone="champagne" className="space-y-4">
      <CardHeader className="mb-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Import Progress via CSV</CardTitle>
            <CardDescription>
              Preview, validate, and skip duplicates automatically using normalized LeetCode slugs.
            </CardDescription>
          </div>
          <Button variant="secondary" size="sm" onClick={handleDownloadTemplate}>
            <Download className="h-3.5 w-3.5" />
            <span>Sample Template</span>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="rounded-2xl border border-white/75 bg-white/45 p-3 text-xs text-ink-muted">
          <p className="font-medium text-ink mb-1">Supported Columns:</p>
          <p className="font-mono text-[11px]">{CSV_TEMPLATE_HEADERS.join(", ")}</p>
        </div>

        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-rose/40 bg-white/50 px-4 py-5 text-sm font-medium text-rose-deep transition-colors hover:bg-white/80">
          <Upload className="h-4 w-4" />
          <span>Choose a .csv file to validate &amp; preview</span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>

        {error && (
          <p role="alert" className="rounded-2xl bg-blush/80 px-3.5 py-2 text-xs text-rose-deep">
            {error}
          </p>
        )}

        {successMsg && (
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-sage">
            <CheckCircle2 className="h-4 w-4" />
            {successMsg}
          </p>
        )}

        {preview && (
          <div className="space-y-3 rounded-2xl border border-white/85 bg-white/60 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="sage">{preview.validRows.length} ready to import</Badge>
              <Badge tone="champagne">{preview.duplicateRows.length} duplicates skipped</Badge>
              <Badge tone="rose">{preview.invalidRows.length} invalid rows</Badge>
            </div>

            {preview.invalidRows.length > 0 && (
              <div className="space-y-1 rounded-xl bg-blush/60 p-3 text-xs text-rose-deep">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Invalid Rows (will be skipped):
                </p>
                {preview.invalidRows.map((row) => (
                  <p key={`${row.rowNumber}-${row.rawTitle}`}>
                    Row {row.rowNumber} ({row.rawTitle}): {row.reason}
                  </p>
                ))}
              </div>
            )}

            {preview.duplicateRows.length > 0 && (
              <div className="space-y-1 rounded-xl bg-champagne/60 p-3 text-xs text-ink-muted">
                <p className="font-semibold text-ink">Duplicates Detected (preserved safely):</p>
                {preview.duplicateRows.slice(0, 6).map((dup) => (
                  <p key={`${dup.rowNumber}-${dup.slug}`}>
                    Row {dup.rowNumber} ({dup.title}): {dup.reason}
                  </p>
                ))}
              </div>
            )}

            {preview.validRows.length > 0 && (
              <div className="max-h-48 overflow-y-auto rounded-xl border border-white/75 bg-white/50">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[10px] uppercase text-ink-subtle">
                      <th className="p-2">Title</th>
                      <th className="p-2">Topic</th>
                      <th className="p-2">Difficulty</th>
                      <th className="p-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {preview.validRows.map((r) => (
                      <tr key={`${r.rowNumber}-${r.problem_slug}`}>
                        <td className="p-2 font-medium text-ink">{r.title}</td>
                        <td className="p-2 text-ink-muted">{r.topic}</td>
                        <td className="p-2 capitalize">{r.difficulty}</td>
                        <td className="p-2 capitalize">{r.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" size="sm" onClick={() => setPreview(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={importing || preview.validRows.length === 0}
                onClick={handleConfirmImport}
              >
                {importing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Importing...</span>
                  </>
                ) : (
                  <span>Confirm Import ({preview.validRows.length})</span>
                )}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
