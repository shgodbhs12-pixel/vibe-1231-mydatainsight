import { describe, expect, it } from "vitest";
import type { ChartConfig, ChartPoint } from "./chart";
import {
  cartesianChartOptions,
  pieChartOptions,
  toBarChartData,
  toLineChartData,
  toPieChartData,
  toScatterChartData,
  toBubbleChartData,
  scaleBubbleRadius,
} from "./chartJs";

const points: ChartPoint[] = [
  { x: "서울", y: 30 },
  { x: "부산", y: 5 },
];

const barConfig: ChartConfig = { type: "bar", x: "지역", y: "매출", aggregate: "sum" };

describe("Chart.js 데이터 변환", () => {
  it("막대 차트는 범주 이름과 집계값을 넣는다", () => {
    expect(toBarChartData(barConfig, points)).toEqual({
      labels: ["서울", "부산"],
      datasets: [{ label: "합계", data: [30, 5], backgroundColor: "#7c83d6" }],
    });
  });

  it("선 차트는 같은 점을 선 데이터로 만든다", () => {
    const data = toLineChartData({ ...barConfig, type: "line", x: "날짜" }, [
      { x: "2026-01-03", y: 15 },
      { x: "2026-01-04", y: 20 },
    ]);
    expect(data.labels).toEqual(["2026-01-03", "2026-01-04"]);
    expect(data.datasets[0]?.data).toEqual([15, 20]);
  });

  it("원 차트는 조각마다 색을 준다", () => {
    const data = toPieChartData({ ...barConfig, type: "pie" }, points);
    expect(data.labels).toEqual(["서울", "부산"]);
    expect(data.datasets[0]?.backgroundColor).toHaveLength(2);
  });

  it("산점도는 숫자 좌표로 바꾼다", () => {
    const data = toScatterChartData(
      { type: "scatter", x: "수량", y: "매출", aggregate: "none" },
      [
        { x: "1", y: 10 },
        { x: "2", y: 20 },
      ],
    );
    expect(data.datasets[0]?.data).toEqual([
      { x: 1, y: 10 },
      { x: 2, y: 20 },
    ]);
  });

  it("버블 차트는 크기 값을 화면 반지름으로 바꾼다", () => {
    expect(scaleBubbleRadius(5, 5, 5)).toBe(12);
    expect(scaleBubbleRadius(0, 0, 10)).toBe(6);
    expect(scaleBubbleRadius(10, 0, 10)).toBe(24);
    const data = toBubbleChartData(
      { type: "bubble", x: "수량", y: "매출", r: "할인", aggregate: "none" },
      [
        { x: "1", y: 10, r: 2 },
        { x: "2", y: 20, r: 4 },
      ],
    );
    expect(data.datasets[0]?.data).toEqual([
      { x: 1, y: 10, r: 6 },
      { x: 2, y: 20, r: 24 },
    ]);
  });

  it("모든 차트에서 범례와 반응형 옵션을 켠다", () => {
    expect(pieChartOptions().plugins?.legend?.display).toBe(true);
    expect(cartesianChartOptions(barConfig).plugins?.legend?.display).toBe(true);
    expect(cartesianChartOptions(barConfig).responsive).toBe(true);
    expect(pieChartOptions().plugins?.tooltip?.enabled).toBe(true);
  });
});
