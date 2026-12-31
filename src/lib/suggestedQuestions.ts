export const SUGGESTED_QUESTION_COUNT = 6;

/** GPT가 만든 추천 질문이 6개인지 확인합니다. */
export function parseSuggestedQuestions(value: unknown): string[] {
  if (!value || typeof value !== "object") {
    throw new Error("추천 질문 형식이 올바르지 않습니다.");
  }

  const data = value as Record<string, unknown>;
  if (!Array.isArray(data.questions)) {
    throw new Error("추천 질문 목록이 없습니다.");
  }

  const questions = data.questions
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && item.length <= 400);

  const unique = [...new Set(questions)];
  if (unique.length !== SUGGESTED_QUESTION_COUNT) {
    throw new Error("추천 질문은 서로 다른 6개여야 합니다.");
  }

  return unique;
}
