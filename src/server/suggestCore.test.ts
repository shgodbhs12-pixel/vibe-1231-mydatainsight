import { afterEach, describe, expect, it } from "vitest";
import { handleSuggestRequest, resetSuggestState } from "./suggestCore";

const facts = {
  profile: {
    rowCount: 2,
    columnCount: 2,
    missingRate: 0,
    duplicateRows: 0,
    columns: [{ name: "지역", type: "category", missing: 0, unique: 2 }],
    sampleRows: [{ 지역: "서울" }],
  },
  groups: [{ by: "지역", value: "서울", count: 1, metrics: { 매출: { count: 1, sum: 100, mean: 100 } } }],
  binaryComparisons: [],
  rankings: [],
};

const questions = [
  "어느 지역 매출이 가장 높나요?",
  "결측이 많은 열은 무엇인가요?",
  "수량과 매출은 어떤 관계인가요?",
  "고객등급별 평균 매출은 어떻게 다른가요?",
  "중복 행이 분석에 어떤 영향을 주나요?",
  "가장 많이 팔린 상품은 무엇인가요?",
];

afterEach(() => {
  resetSuggestState();
});

function post(body: unknown, ip = "1.1.1.1") {
  return new Request("http://local/api/suggest", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

describe("추천 질문 API", () => {
  it("같은 집계는 캐시에서 질문 6개를 돌려준다", async () => {
    let calls = 0;
    const deps = {
      createQuestions: async () => {
        calls += 1;
        return { questions };
      },
    };

    const first = await handleSuggestRequest(post({ facts }), deps);
    const second = await handleSuggestRequest(post({ facts }), deps);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(await first.json()).toEqual({ questions });
    expect(calls).toBe(1);
  });

  it("집계가 없으면 거절한다", async () => {
    const response = await handleSuggestRequest(post({}), {
      createQuestions: async () => ({ questions }),
    });
    expect(response.status).toBe(400);
  });
});
