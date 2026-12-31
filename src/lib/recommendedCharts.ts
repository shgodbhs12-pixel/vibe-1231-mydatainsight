import { validateChart, type Aggregate, type ChartConfig, type ChartType } from "./chart";
import type { ColumnTypes } from "./profile";

export const MIN_RECOMMENDED_CHARTS = 3;
export const MAX_RECOMMENDED_CHARTS = 6;

export type RecommendedChart = ChartConfig & {
  reason: string;
};

const CHART_TYPES: ChartType[] = ["bar", "line", "pie", "scatter", "bubble"];
const AGGREGATES: Aggregate[] = ["sum", "avg", "count", "none"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function chartKey(config: ChartConfig): string {
  return `${config.type}|${config.x}|${config.y}|${config.r ?? ""}|${config.aggregate}`;
}

/** GPT가 추천한 차트를 검증하고, 서로 다른 3~6개만 남깁니다. */
export function parseRecommendedCharts(
  value: unknown,
  columns: string[],
  types: ColumnTypes,
): RecommendedChart[] {
  if (!isRecord(value) || !Array.isArray(value.charts)) {
    throw new Error("추천 차트 형식이 올바르지 않습니다.");
  }

  const unique = new Map<string, RecommendedChart>();

  for (const item of value.charts) {
    if (!isRecord(item)) continue;
    const type = asString(item.type) as ChartType | null;
    const x = asString(item.x);
    const y = asString(item.y);
    const aggregate = asString(item.aggregate) as Aggregate | null;
    const r = asString(item.r) ?? undefined;
    const reason = asString(item.reason)?.trim() || "이 데이터에서 살펴볼 만한 차트입니다.";
    if (!type || !x || !y || !aggregate) continue;
    if (!CHART_TYPES.includes(type) || !AGGREGATES.includes(aggregate)) continue;
    if (reason.length > 200) continue;
    const config = r ? { type, x, y, aggregate, r } : { type, x, y, aggregate };
    if (!validateChart(config, columns, types).ok) continue;
    const key = chartKey(config);
    if (!unique.has(key)) {
      unique.set(key, { ...config, reason });
    }
  }

  const charts = [...unique.values()].slice(0, MAX_RECOMMENDED_CHARTS);
  if (charts.length < MIN_RECOMMENDED_CHARTS) {
    throw new Error("추천 차트는 서로 다른 3~6개여야 합니다.");
  }

  return charts;
}
