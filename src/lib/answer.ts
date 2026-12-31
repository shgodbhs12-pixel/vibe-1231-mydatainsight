export type QuestionAnswer = {
  answer: string;
  evidence: string[];
};

/** 질문 응답이 기대한 형식인지 확인합니다. */
export function parseAnswer(value: unknown): QuestionAnswer {
  if (!value || typeof value !== "object") {
    throw new Error("질문 응답 형식이 올바르지 않습니다.");
  }

  const data = value as Record<string, unknown>;
  if (typeof data.answer !== "string" || data.answer.trim() === "") {
    throw new Error("질문 답변이 없습니다.");
  }

  const evidence = Array.isArray(data.evidence)
    ? data.evidence.filter((item): item is string => typeof item === "string" && item.trim() !== "")
    : [];

  return { answer: data.answer.trim(), evidence };
}
