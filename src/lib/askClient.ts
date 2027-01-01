import { parseAnswer, type QuestionAnswer } from "./answer";
import type { QuestionFacts } from "./questionFacts";

/** 브라우저에서 서버의 /api/ask만 호출합니다. API 키는 보내지 않습니다. */
export async function requestAnswer(question: string, facts: QuestionFacts): Promise<QuestionAnswer> {
  const response = await fetch("/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, facts }),
  });

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      data && typeof data === "object" && "message" in data && typeof data.message === "string"
        ? data.message
        : response.status === 413
          ? "전송 데이터가 너무 큽니다. 선택 열을 줄인 뒤 다시 시도해 주세요."
          : "질문에 답하지 못했습니다.";
    throw new Error(message);
  }

  return parseAnswer(data);
}
