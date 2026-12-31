import { afterEach, describe, expect, it } from "vitest";
import { handleAnalyzeRequest, resetAnalyzeState } from "./analyzeCore";

const payload = {
  rowCount: 2,
  columnCount: 2,
  missingRate: 0,
  duplicateRows: 0,
  columns: [
    { name: "지역", type: "category", missing: 0, unique: 2, top: [["서울", 1]] },
    { name: "매출", type: "number", missing: 0, unique: 2, mean: 1500, min: 1000, max: 2000 },
  ],
  sampleRows: [{ 지역: "서울", 매출: "1000" }],
};

const insight = {
  summary: "서울 매출을 확인했습니다.",
  insights: [{ title: "매출", evidence: "평균 1500", action: "지역별로 비교하세요" }],
  warnings: [],
  charts: [{ type: "bar", x: "지역", y: "매출", aggregate: "sum" }],
};

afterEach(() => {
  resetAnalyzeState();
});

function post(body: unknown, ip = "1.1.1.1") {
  return new Request("http://local/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

describe("분석 API", () => {
  it("같은 요청은 캐시에서 돌려준다", async () => {
    let calls = 0;
    const deps = {
      createInsight: async () => {
        calls += 1;
        return insight;
      },
    };

    const first = await handleAnalyzeRequest(post(payload), deps);
    const second = await handleAnalyzeRequest(post(payload), deps);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(calls).toBe(1);
  });

  it("호출이 너무 많으면 제한한다", async () => {
    const deps = { createInsight: async () => insight, now: () => 1000 };
    for (let index = 0; index < 8; index += 1) {
      const response = await handleAnalyzeRequest(post({ ...payload, rowCount: index + 1 }), deps);
      expect(response.status).toBe(200);
    }
    const blocked = await handleAnalyzeRequest(post({ ...payload, rowCount: 99 }), deps);
    expect(blocked.status).toBe(429);
  });

  it("20행이 넘어도 전체 행을 받는다", async () => {
    const response = await handleAnalyzeRequest(
      post({ ...payload, sampleRows: Array.from({ length: 21 }, () => ({ 지역: "서울" })) }),
      { createInsight: async () => insight },
    );
    expect(response.status).toBe(200);
  });

  it("행이 50,000개를 넘으면 거절한다", async () => {
    const response = await handleAnalyzeRequest(
      post({ ...payload, sampleRows: Array.from({ length: 50_001 }, () => ({ 지역: "서울" })) }),
      { createInsight: async () => insight },
    );
    expect(response.status).toBe(400);
  });
});
