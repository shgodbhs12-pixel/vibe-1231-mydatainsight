import type { CsvRow } from "./parse";
import { isMissing, parseDate, parseNumber, type ColumnType, type ColumnTypes } from "./profile";

export type ChartType = "bar" | "line" | "pie" | "scatter";
export type Aggregate = "sum" | "avg" | "count" | "none";

export type ChartConfig = {
  type: ChartType;
  x: string;
  y: string;
  aggregate: Aggregate;
};

export type ChartPoint = {
  x: string;
  y: number;
};

export type ChartValidation =
  | { ok: true }
  | { ok: false; reason: string };

export const CHART_TYPE_LABELS: Record<ChartType, string> = {
  bar: "막대",
  line: "선",
  pie: "원",
  scatter: "산점도",
};

export const AGGREGATE_LABELS: Record<Aggregate, string> = {
  sum: "합계",
  avg: "평균",
  count: "개수",
  none: "없음",
};

const GROUPED_TYPES: ChartType[] = ["bar", "line", "pie"];

function columnType(types: ColumnTypes, column: string): ColumnType {
  return types[column] ?? "text";
}

function formatDateKey(value: string): string | null {
  const date = parseDate(value);
  if (!date) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** 선택한 차트 유형과 축, 집계 방식이 맞는지 검사합니다. */
export function validateChart(
  config: ChartConfig,
  columns: string[],
  types: ColumnTypes,
): ChartValidation {
  if (!columns.includes(config.x) || !columns.includes(config.y)) {
    return { ok: false, reason: "선택한 열이 분석 대상에 없습니다. 테이블에서 열을 다시 선택해 주세요." };
  }
  if (config.x === config.y && config.type !== "scatter") {
    return { ok: false, reason: "X축과 Y축은 서로 다른 열을 선택해 주세요." };
  }

  const xType = columnType(types, config.x);
  const yType = columnType(types, config.y);

  if (config.type === "scatter") {
    if (xType !== "number" || yType !== "number") {
      return { ok: false, reason: "산점도는 X축과 Y축이 모두 숫자여야 합니다." };
    }
    if (config.aggregate !== "none") {
      return { ok: false, reason: "산점도는 집계 없이 각 행을 점으로 표시합니다. 집계 방식을 '없음'으로 바꿔 주세요." };
    }
    return { ok: true };
  }

  if (config.aggregate === "none") {
    return { ok: false, reason: "집계 없음은 산점도에만 사용할 수 있습니다. 막대·선·원 차트는 합계, 평균, 개수 중 하나를 선택해 주세요." };
  }

  if (xType === "number" || xType === "text") {
    return {
      ok: false,
      reason: `${CHART_TYPE_LABELS[config.type]} 차트의 X축은 범주 또는 날짜여야 합니다. 지금 X축 '${config.x}'은 ${xType === "number" ? "숫자" : "텍스트"}입니다.`,
    };
  }

  if (config.aggregate !== "count" && yType !== "number") {
    return {
      ok: false,
      reason: "합계와 평균은 숫자 열에만 사용할 수 있습니다. Y축을 숫자 열로 바꾸거나 집계를 개수로 선택해 주세요.",
    };
  }

  if (!GROUPED_TYPES.includes(config.type)) {
    return { ok: false, reason: "지원하지 않는 차트 유형입니다." };
  }

  return { ok: true };
}

function groupKey(value: string, type: ColumnType): string | null {
  if (isMissing(value)) return null;
  if (type === "date") return formatDateKey(value);
  return value.trim();
}

/** 브라우저에서 선택한 설정으로 차트 데이터를 집계합니다. */
export function aggregateChart(
  rows: CsvRow[],
  config: ChartConfig,
  types: ColumnTypes,
): ChartPoint[] {
  if (config.type === "scatter") {
    return rows
      .map((row) => {
        const x = parseNumber(row[config.x] ?? "");
        const y = parseNumber(row[config.y] ?? "");
        if (x == null || y == null) return null;
        return { x: String(x), y };
      })
      .filter((point): point is ChartPoint => point !== null);
  }

  const xType = columnType(types, config.x);
  const buckets = new Map<string, number[]>();

  for (const row of rows) {
    const key = groupKey(row[config.x] ?? "", xType);
    if (!key) continue;
    const bucket = buckets.get(key) ?? [];
    if (config.aggregate === "count") {
      bucket.push(1);
    } else {
      const value = parseNumber(row[config.y] ?? "");
      if (value == null) continue;
      bucket.push(value);
    }
    buckets.set(key, bucket);
  }

  let points = [...buckets.entries()].map(([x, values]) => {
    const sum = values.reduce((total, value) => total + value, 0);
    const y = config.aggregate === "avg" ? sum / values.length : sum;
    return { x, y };
  });

  if (xType === "date") {
    points = points.sort((a, b) => a.x.localeCompare(b.x));
  } else {
    points = points.sort((a, b) => b.y - a.y || a.x.localeCompare(b.x, "ko"));
  }

  if (config.type === "pie" && points.length > 8) {
    const head = points.slice(0, 7);
    const rest = points.slice(7).reduce((total, point) => total + point.y, 0);
    points = [...head, { x: "기타", y: rest }];
  }

  return points;
}
