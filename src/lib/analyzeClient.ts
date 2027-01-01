import { parseInsight, type Insight } from "./insight";
import type { AnalyzePayload } from "./payload";
import type { ColumnTypes } from "./profile";

/** 브라우저에서 서버의 /api/analyze만 호출합니다. API 키는 보내지 않습니다. */
export async function requestInsight(
  payload: AnalyzePayload,
  columns: string[],
  types: ColumnTypes,
): Promise<Insight> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      data && typeof data === "object" && "message" in data && typeof data.message === "string"
        ? data.message
        : response.status === 413
          ? "전송 데이터가 너무 큽니다. 선택 열을 줄인 뒤 다시 시도해 주세요."
          : "GPT 분석에 실패했습니다.";
    throw new Error(message);
  }

  return parseInsight(data, columns, types);
}
