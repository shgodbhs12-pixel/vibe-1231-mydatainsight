import { afterEach, describe, expect, it } from "vitest";
import { handleRecommendChartsRequest, resetRecommendChartsState } from "./recommendChartsCore";

const payload = {
  rowCount: 2,
  columnCount: 4,
  missingRate: 0,
  duplicateRows: 0,
  columns: [
    { name: "지역", type: "category", missing: 0, unique: 2 },
    { name: "매출", type: "number", missing: 0, unique: 2, mean: 150, min: 100, max: 200 },
    { name: "수량", type: "number", missing: 0, unique: 2, mean: 2, min: 1, max: 3 },
    { name: "날짜", type: "date", missing: 0, unique: 2 },
  ],
  sampleRows: [
    { 지역: "서울", 매출: "100", 수량: "1", 날짜: "2024-01-01" },
    { 지역: "부산", 매출: "200", 수량: "3", 날짜: "2024-01-02" },
  ],
};

const charts = [
  { type: "bar", x: "지역", y: "매출", aggregate: "sum", r: null, reason: "지역별 매출 합계를 봅니다." },
  { type: "pie", x: "지역", y: "매출", aggregate: "sum", r: null, reason: "지역별 매출 비중을 봅니다." },
  { type: "line", x: "날짜", y: "매출", aggregate: "sum", r: null, reason: "날짜별 매출 흐름을 봅니다." },
];

afterEach(() => {
  resetRecommendChartsState();
});

function post(body: unknown, ip = "1.1.1.1") {
  return new Request("http://local/api/recommend-charts", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

describe("추천 차트 API", () => {
  it("같은 통계는 캐시에서 추천 차트를 돌려준다", async () => {
    let calls = 0;
    const deps = {
      createCharts: async () => {
        calls += 1;
        return { charts };
      },
    };

    const first = await handleRecommendChartsRequest(post({ payload }), deps);
    const second = await handleRecommendChartsRequest(post({ payload }), deps);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(await first.json()).toEqual({
      charts: charts.map((item) => ({
        type: item.type,
        x: item.x,
        y: item.y,
        aggregate: item.aggregate,
        reason: item.reason,
      })),
    });
    expect(calls).toBe(1);
  });

  it("통계가 없으면 거절한다", async () => {
    const response = await handleRecommendChartsRequest(post({}), {
      createCharts: async () => ({ charts }),
    });
    expect(response.status).toBe(400);
  });
});
