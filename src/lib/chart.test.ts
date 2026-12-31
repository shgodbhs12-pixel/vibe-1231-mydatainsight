import { describe, expect, it } from "vitest";
import { aggregateChart, chartPngFileName, recommendCharts, validateChart, type ChartConfig } from "./chart";
import type { CsvRow } from "./parse";
import type { ColumnTypes } from "./profile";

const rows: CsvRow[] = [
  { 지역: "서울", 날짜: "2026-01-03", 매출: "10", 수량: "1" },
  { 지역: "서울", 날짜: "2026-01-04", 매출: "20", 수량: "2" },
  { 지역: "부산", 날짜: "2026-01-03", 매출: "5", 수량: "3" },
];

const types: ColumnTypes = {
  지역: "category",
  날짜: "date",
  매출: "number",
  수량: "number",
};

const columns = ["지역", "날짜", "매출", "수량"];

function config(partial: Partial<ChartConfig>): ChartConfig {
  return { type: "bar", x: "지역", y: "매출", aggregate: "sum", ...partial };
}

describe("차트 축 검증", () => {
  it("범주별 숫자 합계 막대는 허용한다", () => {
    expect(validateChart(config({}), columns, types).ok).toBe(true);
  });

  it("산점도에 범주 축을 쓰면 이유를 안내한다", () => {
    const result = validateChart(config({ type: "scatter", x: "지역", y: "매출", aggregate: "none" }), columns, types);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain("숫자");
  });

  it("합계는 숫자 열이 아니면 막는다", () => {
    const result = validateChart(config({ y: "날짜" }), columns, types);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain("숫자");
  });

  it("막대 차트에 집계 없음을 쓰면 막는다", () => {
    const result = validateChart(config({ aggregate: "none" }), columns, types);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain("산점도");
  });
});

describe("차트 집계", () => {
  it("지역별 매출 합계와 평균, 개수를 계산한다", () => {
    expect(aggregateChart(rows, config({ aggregate: "sum" }), types)).toEqual([
      { x: "서울", y: 30 },
      { x: "부산", y: 5 },
    ]);
    expect(aggregateChart(rows, config({ aggregate: "avg" }), types)).toEqual([
      { x: "서울", y: 15 },
      { x: "부산", y: 5 },
    ]);
    expect(aggregateChart(rows, config({ aggregate: "count", y: "지역" }), types)).toEqual([
      { x: "서울", y: 2 },
      { x: "부산", y: 1 },
    ]);
  });

  it("날짜 선 차트는 날짜 순으로 합계를 만든다", () => {
    const points = aggregateChart(rows, config({ type: "line", x: "날짜", aggregate: "sum" }), types);
    expect(points).toEqual([
      { x: "2026-01-03", y: 15 },
      { x: "2026-01-04", y: 20 },
    ]);
  });

  it("버블 차트는 행마다 X, Y, 크기 값을 만든다", () => {
    const points = aggregateChart(
      [
        { 매출: "10", 수량: "1", 할인: "2" },
        { 매출: "20", 수량: "2", 할인: "4" },
      ],
      { type: "bubble", x: "수량", y: "매출", r: "할인", aggregate: "none" },
      { 매출: "number", 수량: "number", 할인: "number" },
    );
    expect(points).toEqual([
      { x: "1", y: 10, r: 2 },
      { x: "2", y: 20, r: 4 },
    ]);
  });

  it("산점도는 행마다 숫자 쌍을 만든다", () => {
    const points = aggregateChart(
      rows,
      config({ type: "scatter", x: "수량", y: "매출", aggregate: "none" }),
      types,
    );
    expect(points).toEqual([
      { x: "1", y: 10 },
      { x: "2", y: 20 },
      { x: "3", y: 5 },
    ]);
  });
});

describe("열 타입 기반 차트 추천", () => {
  it("범주·날짜·숫자 열에 맞는 차트를 추천한다", () => {
    const recommendations = recommendCharts(columns, types);
    expect(recommendations.map((item) => item.config.type)).toEqual(["bar", "pie", "line", "scatter"]);
    expect(recommendations[0]?.config).toEqual({ type: "bar", x: "지역", y: "매출", aggregate: "sum" });
    expect(recommendations[2]?.config).toEqual({ type: "line", x: "날짜", y: "매출", aggregate: "sum" });
  });

  it("숫자 열이 세 개면 버블 차트도 추천한다", () => {
    const recommendations = recommendCharts(
      ["매출", "수량", "할인"],
      { 매출: "number", 수량: "number", 할인: "number" },
    );
    expect(recommendations.some((item) => item.config.type === "bubble")).toBe(true);
  });

  it("PNG 파일 이름에 차트 유형을 넣는다", () => {
    expect(chartPngFileName(config({ type: "line" }))).toBe("mydatainsight-line.png");
  });
});
