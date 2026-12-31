import { validateChart, type Aggregate, type ChartConfig, type ChartType } from "./chart";
import type { ColumnTypes } from "./profile";

export type InsightItem = {
  title: string;
  evidence: string;
  action: string;
};

export type Insight = {
  summary: string;
  insights: InsightItem[];
  warnings: string[];
  charts: ChartConfig[];
};

const CHART_TYPES: ChartType[] = ["bar", "line", "pie", "scatter", "bubble"];
const AGGREGATES: Aggregate[] = ["sum", "avg", "count", "none"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

/** GPT 응답 형식을 확인하고, 추천 차트는 열 이름과 타입을 검증한 것만 남깁니다. */
export function parseInsight(
  raw: unknown,
  columns: string[],
  types: ColumnTypes,
): Insight {
  if (!isRecord(raw)) {
    throw new Error("GPT 응답 형식이 올바르지 않습니다.");
  }

  const summary = asString(raw.summary);
  if (!summary) {
    throw new Error("GPT 요약 문장이 없습니다.");
  }

  const insights = Array.isArray(raw.insights)
    ? raw.insights.flatMap((item) => {
        if (!isRecord(item)) return [];
        const title = asString(item.title);
        const evidence = asString(item.evidence);
        const action = asString(item.action);
        if (!title || !evidence || !action) return [];
        return [{ title, evidence, action }];
      })
    : [];

  const warnings = Array.isArray(raw.warnings)
    ? raw.warnings.filter((item): item is string => typeof item === "string")
    : [];

  const charts = Array.isArray(raw.charts)
    ? raw.charts.flatMap((item) => {
        if (!isRecord(item)) return [];
        const type = asString(item.type) as ChartType | null;
        const x = asString(item.x);
        const y = asString(item.y);
        const aggregate = asString(item.aggregate) as Aggregate | null;
        const r = asString(item.r) ?? undefined;
        if (!type || !x || !y || !aggregate) return [];
        if (!CHART_TYPES.includes(type) || !AGGREGATES.includes(aggregate)) return [];
        const config = r ? { type, x, y, aggregate, r } : { type, x, y, aggregate };
        return validateChart(config, columns, types).ok ? [config] : [];
      })
    : [];

  return { summary, insights, warnings, charts };
}
