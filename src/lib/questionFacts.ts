import type { CsvRow } from "./parse";
import { isSensitiveColumn, maskValue, buildAnalyzePayload, type AnalyzePayload } from "./payload";
import {
  isMissing,
  parseNumber,
  profileDataset,
  type ColumnTypes,
} from "./profile";

export type GroupMetric = {
  count: number;
  mean?: number;
  sum?: number;
  rate?: number;
};

export type QuestionGroup = {
  by: string;
  value: string;
  count: number;
  metrics: Record<string, GroupMetric>;
};

export type BinaryCompare = {
  column: string;
  positiveValue: string;
  positiveRate: number;
  others: Array<{
    column: string;
    positiveMean?: number;
    negativeMean?: number;
    groups?: Array<{ value: string; count: number; positiveRate: number }>;
  }>;
};

export type RelationRank = {
  target: string;
  items: Array<{
    column: string;
    score: number;
    summary: string;
  }>;
};

export type QuestionFacts = {
  profile: AnalyzePayload;
  groups: QuestionGroup[];
  binaryComparisons: BinaryCompare[];
  rankings: RelationRank[];
};

const MAX_GROUP_COLUMNS = 8;
const MAX_GROUP_VALUES = 12;
const MAX_NUMERIC_COLUMNS = 20;
const MIN_GROUP_COUNT = 5;
const POSITIVE_VALUES = new Set(["yes", "y", "true", "true.", "1", "이탈", "churn"]);

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function isPositiveValue(value: string): boolean {
  return POSITIVE_VALUES.has(normalize(value));
}

function presentRows(rows: CsvRow[], column: string): CsvRow[] {
  return rows.filter((row) => !isMissing(row[column]));
}

/** 질문 답에 쓸 집계를 브라우저에서 계산합니다. 원본 전체는 보내지 않습니다. */
export function buildQuestionFacts(
  rows: CsvRow[],
  columns: string[],
  types: ColumnTypes,
): QuestionFacts {
  const profile = buildAnalyzePayload(rows, columns, types);
  const dataset = profileDataset(rows, columns, types);
  const categoryColumns = dataset.columns
    .filter(
      (column) =>
        !isSensitiveColumn(column.name) &&
        (column.type === "category" || (column.type === "text" && column.unique <= 20)),
    )
    .slice(0, MAX_GROUP_COLUMNS);
  const numericColumns = dataset.columns
    .filter((column) => column.type === "number")
    .slice(0, MAX_NUMERIC_COLUMNS);
  const binaryColumns = categoryColumns.filter((column) => column.unique === 2);

  const groups: QuestionGroup[] = [];
  for (const category of categoryColumns) {
    const buckets = new Map<string, CsvRow[]>();
    for (const row of presentRows(rows, category.name)) {
      const key = maskValue((row[category.name] ?? "").trim());
      const list = buckets.get(key) ?? [];
      list.push(row);
      buckets.set(key, list);
    }

    const ranked = [...buckets.entries()]
      .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "ko"))
      .slice(0, MAX_GROUP_VALUES);

    for (const [value, groupRows] of ranked) {
      const metrics: Record<string, GroupMetric> = {};
      for (const numeric of numericColumns) {
        const numbers = groupRows
          .map((row) => parseNumber(row[numeric.name] ?? ""))
          .filter((item): item is number => item !== null);
        if (numbers.length === 0) continue;
        const sum = numbers.reduce((total, item) => total + item, 0);
        metrics[numeric.name] = {
          count: numbers.length,
          sum: round(sum),
          mean: round(sum / numbers.length),
        };
      }
      for (const binary of binaryColumns) {
        if (binary.name === category.name) continue;
        const values = groupRows
          .map((row) => row[binary.name] ?? "")
          .filter((item) => !isMissing(item));
        if (values.length === 0) continue;
        const positive = values.filter((item) => isPositiveValue(item)).length;
        metrics[binary.name] = {
          count: values.length,
          rate: round((positive / values.length) * 100),
        };
      }
      groups.push({ by: category.name, value, count: groupRows.length, metrics });
    }
  }

  const binaryComparisons: BinaryCompare[] = binaryColumns.map((binary) => {
    const values = presentRows(rows, binary.name).map((row) => (row[binary.name] ?? "").trim());
    const unique = [...new Set(values)];
    const positiveValue = unique.find((value) => isPositiveValue(value)) ?? unique[0] ?? "";
    const positiveRows = rows.filter((row) => (row[binary.name] ?? "").trim() === positiveValue);
    const negativeRows = rows.filter((row) => {
      const value = (row[binary.name] ?? "").trim();
      return value !== "" && value !== positiveValue;
    });

    const others: BinaryCompare["others"] = [];
    for (const numeric of numericColumns) {
      const positiveNumbers = positiveRows
        .map((row) => parseNumber(row[numeric.name] ?? ""))
        .filter((item): item is number => item !== null);
      const negativeNumbers = negativeRows
        .map((row) => parseNumber(row[numeric.name] ?? ""))
        .filter((item): item is number => item !== null);
      others.push({
        column: numeric.name,
        positiveMean: positiveNumbers.length
          ? round(positiveNumbers.reduce((sum, item) => sum + item, 0) / positiveNumbers.length)
          : undefined,
        negativeMean: negativeNumbers.length
          ? round(negativeNumbers.reduce((sum, item) => sum + item, 0) / negativeNumbers.length)
          : undefined,
      });
    }

    for (const category of categoryColumns) {
      if (category.name === binary.name) continue;
      const groupMap = new Map<string, { count: number; positive: number }>();
      for (const row of presentRows(rows, category.name)) {
        const value = maskValue((row[category.name] ?? "").trim());
        const current = groupMap.get(value) ?? { count: 0, positive: 0 };
        current.count += 1;
        if ((row[binary.name] ?? "").trim() === positiveValue) current.positive += 1;
        groupMap.set(value, current);
      }
      others.push({
        column: category.name,
        groups: [...groupMap.entries()]
          .sort((a, b) => b[1].count - a[1].count)
          .slice(0, MAX_GROUP_VALUES)
          .map(([value, item]) => ({
            value,
            count: item.count,
            positiveRate: round((item.positive / item.count) * 100),
          })),
      });
    }

    return {
      column: binary.name,
      positiveValue: maskValue(positiveValue),
      positiveRate: values.length ? round((positiveRows.length / values.length) * 100) : 0,
      others,
    };
  });

  const rankings: RelationRank[] = binaryComparisons.map((comparison) => {
    const items = comparison.others
      .map((other) => {
        if (other.groups && other.groups.length > 0) {
          const stableGroups = other.groups.filter((group) => group.count >= MIN_GROUP_COUNT);
          const rates = (stableGroups.length >= 2 ? stableGroups : other.groups).map(
            (group) => group.positiveRate,
          );
          const score = round(Math.max(...rates) - Math.min(...rates));
          const detail = other.groups
            .map((group) => `${group.value} ${group.positiveRate}%`)
            .join(", ");
          return {
            column: other.column,
            score,
            summary: `${comparison.column}=${comparison.positiveValue} 비율: ${detail}`,
          };
        }

        const positiveMean = other.positiveMean ?? 0;
        const negativeMean = other.negativeMean ?? 0;
        const scale = Math.max(Math.abs(positiveMean), Math.abs(negativeMean), 1);
        return {
          column: other.column,
          score: round((Math.abs(positiveMean - negativeMean) / scale) * 100),
          summary: `${comparison.positiveValue} 평균 ${positiveMean}, 나머지 평균 ${negativeMean}`,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    return { target: comparison.column, items };
  });

  return { profile, groups, binaryComparisons, rankings };
}
