import { describe, expect, it } from "vitest";
import { parseInsight } from "./insight";

const columns = ["지역", "매출", "수량"];
const types = { 지역: "category", 매출: "number", 수량: "number" } as const;

describe("GPT 응답 검증", () => {
  it("형식이 맞는 응답을 읽고, 잘못된 추천 차트는 버린다", () => {
    const insight = parseInsight(
      {
        summary: "서울 매출이 가장 큽니다.",
        insights: [{ title: "지역", evidence: "서울 합계가 가장 큼", action: "서울 재고를 확인하세요" }],
        warnings: ["결측이 있습니다"],
        charts: [
          { type: "bar", x: "지역", y: "매출", aggregate: "sum" },
          { type: "scatter", x: "지역", y: "매출", aggregate: "none" },
          { type: "bar", x: "없는열", y: "매출", aggregate: "sum" },
        ],
      },
      columns,
      types,
    );

    expect(insight.summary).toContain("서울");
    expect(insight.charts).toEqual([{ type: "bar", x: "지역", y: "매출", aggregate: "sum" }]);
  });

  it("요약이 없으면 실패한다", () => {
    expect(() => parseInsight({ insights: [] }, columns, types)).toThrow("요약");
  });
});
