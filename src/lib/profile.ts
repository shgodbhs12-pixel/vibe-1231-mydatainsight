import type { CsvRow } from "./parse";

export type ColumnType = "number" | "date" | "category" | "text";

export type ColumnTypes = Record<string, ColumnType>;

export type NumericStats = {
  count: number;
  sum: number;
  mean: number;
  median: number;
  min: number;
  max: number;
  std: number;
};

export type ColumnProfile = {
  name: string;
  type: ColumnType;
  missing: number;
  unique: number;
  numeric: NumericStats | null;
  topValues: Array<[string, number]>;
  dateMin: string | null;
  dateMax: string | null;
};

export type DatasetProfile = {
  rowCount: number;
  columnCount: number;
  missingCount: number;
  missingRate: number;
  duplicateRows: number;
  columns: ColumnProfile[];
};

export const COLUMN_TYPE_LABELS: Record<ColumnType, string> = {
  number: "숫자",
  date: "날짜",
  category: "범주",
  text: "텍스트",
};

/** 빈 칸, 공백만 있는 값은 결측으로 봅니다. */
export function isMissing(value: string | undefined | null): boolean {
  return value == null || value.trim() === "";
}

export function parseNumber(value: string): number | null {
  const normalized = value.trim().replace(/,/g, "");
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseDate(value: string): Date | null {
  const text = value.trim();
  if (!text) return null;
  // 숫자만 있는 값은 날짜로 보지 않습니다.
  if (/^[+-]?\d+(\.\d+)?$/.test(text)) return null;

  const iso = Date.parse(text);
  if (!Number.isNaN(iso)) {
    return new Date(iso);
  }

  const match = text.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

function nonMissingValues(rows: CsvRow[], column: string): string[] {
  return rows.map((row) => row[column] ?? "").filter((value) => !isMissing(value));
}

/** 열 하나를 숫자, 날짜, 범주, 텍스트로 추론합니다. */
export function inferColumnType(rows: CsvRow[], column: string): ColumnType {
  const values = nonMissingValues(rows, column);
  if (values.length === 0) return "text";

  const dateHits = values.filter((value) => parseDate(value) !== null).length;
  if (dateHits / values.length >= 0.8) return "date";

  const numberHits = values.filter((value) => parseNumber(value) !== null).length;
  if (numberHits / values.length >= 0.8) return "number";

  const uniqueCount = new Set(values.map((value) => value.trim())).size;
  const uniqueRatio = uniqueCount / values.length;
  const avgLen = values.reduce((sum, value) => sum + value.trim().length, 0) / values.length;

  // 긴 문장이 서로 다르면 텍스트, 짧은 값이 반복되면 범주로 봅니다.
  if (avgLen >= 16 && uniqueRatio >= 0.5) return "text";
  if (uniqueCount <= 12 || uniqueRatio <= 0.25) return "category";
  return "text";
}

export function inferColumnTypes(rows: CsvRow[], columns: string[]): ColumnTypes {
  const types: ColumnTypes = {};
  for (const column of columns) {
    types[column] = inferColumnType(rows, column);
  }
  return types;
}

export function median(values: number[]): number {
  if (values.length === 0) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/** 표본 표준편차(n-1)입니다. 값이 1개면 0을 반환합니다. */
export function sampleStd(values: number[]): number {
  if (values.length <= 1) return 0;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const variance =
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

export function computeNumericStats(values: number[]): NumericStats | null {
  if (values.length === 0) return null;
  const sum = values.reduce((total, value) => total + value, 0);
  return {
    count: values.length,
    sum,
    mean: sum / values.length,
    median: median(values),
    min: Math.min(...values),
    max: Math.max(...values),
    std: sampleStd(values),
  };
}

export function countDuplicateRows(rows: CsvRow[], columns: string[]): number {
  const seen = new Map<string, number>();
  for (const row of rows) {
    const key = JSON.stringify(columns.map((column) => row[column] ?? ""));
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  let duplicates = 0;
  for (const count of seen.values()) {
    if (count > 1) duplicates += count - 1;
  }
  return duplicates;
}

function topValues(values: string[], limit = 3): Array<[string, number]> {
  const counts = new Map<string, number>();
  for (const value of values) {
    const key = value.trim();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko")).slice(0, limit);
}

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function profileColumn(
  rows: CsvRow[],
  column: string,
  type: ColumnType,
): ColumnProfile {
  const rawValues = rows.map((row) => row[column] ?? "");
  const present = rawValues.filter((value) => !isMissing(value));
  const missing = rawValues.length - present.length;
  const unique = new Set(present.map((value) => value.trim())).size;

  let numeric: NumericStats | null = null;
  let dateMin: string | null = null;
  let dateMax: string | null = null;

  if (type === "number") {
    const numbers = present
      .map((value) => parseNumber(value))
      .filter((value): value is number => value !== null);
    numeric = computeNumericStats(numbers);
  }

  if (type === "date") {
    const dates = present
      .map((value) => parseDate(value))
      .filter((value): value is Date => value !== null)
      .sort((a, b) => a.getTime() - b.getTime());
    if (dates.length > 0) {
      dateMin = formatDate(dates[0]);
      dateMax = formatDate(dates[dates.length - 1]);
    }
  }

  return {
    name: column,
    type,
    missing,
    unique,
    numeric,
    topValues: type === "category" || type === "text" ? topValues(present) : [],
    dateMin,
    dateMax,
  };
}

/** 선택한 열만 대상으로 데이터 개요와 열별 통계를 계산합니다. */
export function profileDataset(
  rows: CsvRow[],
  columns: string[],
  typeOverrides: ColumnTypes = {},
): DatasetProfile {
  const inferred = inferColumnTypes(rows, columns);
  const columnProfiles = columns.map((column) =>
    profileColumn(rows, column, typeOverrides[column] ?? inferred[column]),
  );

  const missingCount = columnProfiles.reduce((sum, column) => sum + column.missing, 0);
  const cellCount = rows.length * Math.max(columns.length, 1);

  return {
    rowCount: rows.length,
    columnCount: columns.length,
    missingCount,
    missingRate: rows.length === 0 || columns.length === 0 ? 0 : (missingCount / cellCount) * 100,
    duplicateRows: countDuplicateRows(rows, columns),
    columns: columnProfiles,
  };
}
