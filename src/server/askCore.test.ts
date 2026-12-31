import { afterEach, describe, expect, it } from "vitest";
import { handleAskRequest, resetAskState } from "./askCore";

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

const answer = {
  answer: "서울 매출 합계는 100입니다.",
  evidence: ["서울 매출 합계 100"],
};

afterEach(() => {
  resetAskState();
});

function post(body: unknown, ip = "1.1.1.1") {
  return new Request("http://local/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

describe("질문 API", () => {
  it("같은 질문은 캐시에서 돌려준다", async () => {
    let calls = 0;
    const deps = {
      createAnswer: async () => {
        calls += 1;
        return answer;
      },
    };

    const first = await handleAskRequest(post({ question: "서울 매출은?", facts }), deps);
    const second = await handleAskRequest(post({ question: "서울 매출은?", facts }), deps);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(calls).toBe(1);
  });

  it("빈 질문은 거절한다", async () => {
    const response = await handleAskRequest(post({ question: "  ", facts }), {
      createAnswer: async () => answer,
    });
    expect(response.status).toBe(400);
  });
});
