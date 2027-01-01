import { parseSuggestedQuestions } from "./suggestedQuestions";
import type { QuestionFacts } from "./questionFacts";

/** 브라우저에서 서버의 /api/suggest만 호출합니다. API 키는 보내지 않습니다. */
export async function requestSuggestedQuestions(facts: QuestionFacts): Promise<string[]> {
  const response = await fetch("/api/suggest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ facts }),
  });

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      data && typeof data === "object" && "message" in data && typeof data.message === "string"
        ? data.message
        : response.status === 413
          ? "전송 데이터가 너무 큽니다. 선택 열을 줄인 뒤 다시 시도해 주세요."
          : "추천 질문을 만들지 못했습니다.";
    throw new Error(message);
  }

  return parseSuggestedQuestions(data);
}
