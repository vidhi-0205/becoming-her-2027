import type { LeetCodeDifficulty, ProblemStatus } from "@/types";

/**
 * Extracts and normalizes a canonical problem slug from a LeetCode URL or title.
 * Example:
 *   "https://leetcode.com/problems/Two-Sum/description/?envType=daily" -> "two-sum"
 *   "Two Sum" -> "two-sum"
 */
export function normalizeProblemSlug(
  problemUrl?: string | null,
  fallbackTitle?: string | null
): string | null {
  if (problemUrl && problemUrl.trim()) {
    const raw = problemUrl.trim();
    const lcMatch = raw.match(/leetcode\.com\/problems\/([^/?#]+)/i);
    if (lcMatch && lcMatch[1]) {
      return lcMatch[1].toLowerCase().trim();
    }
    try {
      const url = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
      const parts = url.pathname.split("/").filter(Boolean);
      const last = parts[parts.length - 1];
      if (last) {
        return last
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, "-")
          .replace(/^-+|-+$/g, "");
      }
    } catch {
      // Fall through to title slugification
    }
  }

  if (fallbackTitle && fallbackTitle.trim()) {
    const slug = fallbackTitle
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return slug || null;
  }

  return null;
}

export function normalizeLeetCodeUsername(input: string): string {
  return input
    .trim()
    .replace(/^@/, "")
    .replace(/^https?:\/\/(www\.)?leetcode\.com\/(u\/)?/i, "")
    .replace(/\/.*$/, "")
    .trim();
}

export function buildLeetCodeProfileUrl(username: string): string {
  const clean = normalizeLeetCodeUsername(username);
  return clean ? `https://leetcode.com/u/${encodeURIComponent(clean)}/` : "";
}

export const CSV_TEMPLATE_HEADERS = [
  "title",
  "url",
  "difficulty",
  "topic",
  "status",
  "date",
  "solution_url",
  "notes",
  "is_difficult",
] as const;

export function buildSampleCsv(): string {
  const header = CSV_TEMPLATE_HEADERS.join(",");
  const row1 =
    '"Two Sum","https://leetcode.com/problems/two-sum/","easy","Arrays & Hashing","solved","2027-01-05","","Use hash map for O(n) lookup","false"';
  const row2 =
    '"Longest Increasing Subsequence","https://leetcode.com/problems/longest-increasing-subsequence/","medium","Dynamic Programming","review","2027-01-06","","Revisit binary search patience sorting","true"';
  return `${header}\n${row1}\n${row2}\n`;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export interface ParsedCsvProblem {
  rowNumber: number;
  title: string;
  problem_url: string | null;
  problem_slug: string | null;
  difficulty: LeetCodeDifficulty;
  topic: string;
  status: ProblemStatus;
  solved_date: string | null;
  attempted_date: string | null;
  solution_url: string | null;
  notes: string | null;
  is_difficult: boolean;
}

export interface InvalidCsvRow {
  rowNumber: number;
  rawTitle: string;
  reason: string;
}

export interface CsvImportPreview {
  validRows: ParsedCsvProblem[];
  duplicateRows: Array<{ rowNumber: number; title: string; slug: string; reason: string }>;
  invalidRows: InvalidCsvRow[];
}

function mapDifficulty(raw: string): LeetCodeDifficulty | null {
  const v = raw.trim().toLowerCase();
  if (v === "easy" || v === "e") return "easy";
  if (v === "medium" || v === "med" || v === "m") return "medium";
  if (v === "hard" || v === "h") return "hard";
  return null;
}

function mapStatus(raw: string): ProblemStatus {
  const v = raw.trim().toLowerCase();
  if (v === "solved" || v === "done" || v === "ac") return "solved";
  if (v === "attempted" || v === "in progress") return "attempted";
  if (v === "review" || v === "revision needed" || v === "revisit") {
    return "review";
  }
  return "unsolved";
}

function isValidIsoDate(raw: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(raw.trim());
}

export function parseAndValidateCsv(
  csvText: string,
  existingSlugs: Set<string>
): CsvImportPreview {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      validRows: [],
      duplicateRows: [],
      invalidRows: [
        {
          rowNumber: 1,
          rawTitle: "(file)",
          reason: "CSV must include a header row and at least one problem row.",
        },
      ],
    };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const colIdx = (name: string) => headers.indexOf(name);

  const titleIdx = colIdx("title");
  if (titleIdx === -1) {
    return {
      validRows: [],
      duplicateRows: [],
      invalidRows: [
        {
          rowNumber: 1,
          rawTitle: "(header)",
          reason: "Missing required 'title' column in CSV header.",
        },
      ],
    };
  }

  const urlIdx = colIdx("url");
  const diffIdx = colIdx("difficulty");
  const topicIdx = colIdx("topic");
  const statusIdx = colIdx("status");
  const dateIdx = colIdx("date");
  const solIdx = colIdx("solution_url");
  const notesIdx = colIdx("notes");
  const hardFlagIdx = colIdx("is_difficult");

  const validRows: ParsedCsvProblem[] = [];
  const duplicateRows: CsvImportPreview["duplicateRows"] = [];
  const invalidRows: InvalidCsvRow[] = [];
  const seenInFile = new Set<string>();

  for (let i = 1; i < lines.length; i++) {
    const rowNumber = i + 1;
    const cols = parseCsvLine(lines[i]);
    const rawTitle = (cols[titleIdx] ?? "").trim();

    if (!rawTitle) {
      invalidRows.push({
        rowNumber,
        rawTitle: "(blank)",
        reason: "Title is required.",
      });
      continue;
    }

    const rawUrl = urlIdx >= 0 ? (cols[urlIdx] ?? "").trim() : "";
    const rawDiff = diffIdx >= 0 ? (cols[diffIdx] ?? "").trim() : "medium";
    const difficulty = mapDifficulty(rawDiff || "medium");
    if (!difficulty) {
      invalidRows.push({
        rowNumber,
        rawTitle,
        reason: `Invalid difficulty "${rawDiff}". Use easy, medium, or hard.`,
      });
      continue;
    }

    const rawDate = dateIdx >= 0 ? (cols[dateIdx] ?? "").trim() : "";
    if (rawDate && !isValidIsoDate(rawDate)) {
      invalidRows.push({
        rowNumber,
        rawTitle,
        reason: `Invalid date "${rawDate}". Use YYYY-MM-DD format.`,
      });
      continue;
    }

    const slug = normalizeProblemSlug(rawUrl, rawTitle);
    if (slug && existingSlugs.has(slug)) {
      duplicateRows.push({
        rowNumber,
        title: rawTitle,
        slug,
        reason: "Already exists in your tracker.",
      });
      continue;
    }
    if (slug && seenInFile.has(slug)) {
      duplicateRows.push({
        rowNumber,
        title: rawTitle,
        slug,
        reason: "Duplicate entry inside this CSV file.",
      });
      continue;
    }
    if (slug) seenInFile.add(slug);

    const status = statusIdx >= 0 ? mapStatus(cols[statusIdx] ?? "") : "unsolved";
    const topic =
      (topicIdx >= 0 ? (cols[topicIdx] ?? "").trim() : "") || "Arrays & Hashing";
    const solUrl = solIdx >= 0 ? (cols[solIdx] ?? "").trim() : "";
    const notes = notesIdx >= 0 ? (cols[notesIdx] ?? "").trim() : "";
    const rawDifficult =
      hardFlagIdx >= 0 ? (cols[hardFlagIdx] ?? "").trim().toLowerCase() : "";
    const isDifficult =
      rawDifficult === "true" || rawDifficult === "yes" || rawDifficult === "1";

    validRows.push({
      rowNumber,
      title: rawTitle,
      problem_url: rawUrl || null,
      problem_slug: slug,
      difficulty,
      topic,
      status,
      solved_date: status === "solved" && rawDate ? rawDate : null,
      attempted_date: status === "attempted" && rawDate ? rawDate : null,
      solution_url: solUrl || null,
      notes: notes || null,
      is_difficult: isDifficult,
    });
  }

  return { validRows, duplicateRows, invalidRows };
}
