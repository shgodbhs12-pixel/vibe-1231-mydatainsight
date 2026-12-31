import { describe, expect, it } from "vitest";
import { parseRecommendedCharts } from "./recommendedCharts";

const columns = ["지역", "매출", "수량", "날짜"];
const types = {
  지역: "category",
  매출: "number",
  수량: "number",
  날짜: "date",
} as const;

const charts = [
  { type: "bar", x: "지역", y: "매출", aggregate: "sum", r: null, reason: "지역별 매출 합계를 봅니다." },
  { type: "pie", x: "지역", y: "매출", aggregate: "sum", r: null, reason: "지역별 매출 비중을 봅니다." },
  { type: "line", x: "날짜", y: "매출", aggregate: "sum", r: null, reason: "날짜별 매출 흐름을 봅니다." },
  { type: "scatter", x: "수량", y: "매출", aggregate: "none", r: null, reason: "수량과 매출의 관계를 봅니다." },
];

describe("추천 차트 검증", () => {
  it("검증된 차트 3~6개를 읽는다", () => {
    expect(parseRecommendedCharts({ charts }, columns, types)).toHaveLength(4);
  });

  it("잘못된 축 조합은 빼고, 3개 미만이면 실패한다", () => {
    expect(() =>
      parseRecommendedCharts(
        {
          charts: [
            charts[0],
            { type: "bar", x: "매출", y: "지역", aggregate: "sum", r: null, reason: "잘못된 축" },
            { type: "scatter", x: "지역", y: "매출", aggregate: "none", r: null, reason: "잘못된 산점도" },
          ],
        },
        columns,
        types,
      ),
    ).toThrow("3~6개");
  });
});
