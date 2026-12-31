import { describe, expect, it } from "vitest";
import { parseSuggestedQuestions } from "./suggestedQuestions";

const questions = [
  "어느 지역 매출이 가장 높나요?",
  "결측이 많은 열은 무엇인가요?",
  "수량과 매출은 어떤 관계인가요?",
  "고객등급별 평균 매출은 어떻게 다른가요?",
  "중복 행이 분석에 어떤 영향을 주나요?",
  "가장 많이 팔린 상품은 무엇인가요?",
];

describe("추천 질문 검증", () => {
  it("서로 다른 질문 6개를 읽는다", () => {
    expect(parseSuggestedQuestions({ questions })).toEqual(questions);
  });

  it("질문 수가 6개가 아니면 실패한다", () => {
    expect(() => parseSuggestedQuestions({ questions: questions.slice(0, 3) })).toThrow("6개");
  });
});
