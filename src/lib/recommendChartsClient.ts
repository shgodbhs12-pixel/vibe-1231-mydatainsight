import type { AnalyzePayload } from "./payload";
import type { ColumnTypes } from "./profile";
import { parseRecommendedCharts, type RecommendedChart } from "./recommendedCharts";

/** 브라우저에서 서버의 /api/recommend-charts만 호출합니다. API 키는 보내지 않습니다. */
export async function requestRecommendedCharts(
  payload: AnalyzePayload,
  columns: string[],
  types: ColumnTypes,
): Promise<RecommendedChart[]> {
  const response = await fetch("/api/recommend-charts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ payload }),
  });

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      data && typeof data === "object" && "message" in data && typeof data.message === "string"
        ? data.message
        : response.status === 413
          ? "전송 데이터가 너무 큽니다. 선택 열을 줄인 뒤 다시 시도해 주세요."
          : "추천 차트를 만들지 못했습니다.";
    throw new Error(message);
  }

  return parseRecommendedCharts(data, columns, types);
}
