import { describe, expect, it } from "vitest";
import type { CsvRow } from "./parse";
import {
  computeNumericStats,
  countDuplicateRows,
  inferColumnType,
  median,
  parseDate,
  parseNumber,
  profileDataset,
  sampleStd,
} from "./profile";

const rows: CsvRow[] = [
  { 날짜: "2026-01-03", 지역: "서울", 매출: "1000", 메모: "연초 프로모션으로 노트북 법인 주문이 들어왔습니다" },
  { 날짜: "2026-01-05", 지역: "부산", 매출: "2000", 메모: "부산 매장 모니터 재고를 보충했습니다" },
  { 날짜: "2026-01-07", 지역: "서울", 매출: "3000", 메모: "" },
  { 날짜: "2026-01-07", 지역: "서울", 매출: "3000", 메모: "" },
  { 날짜: "2026-01-09", 지역: "대구", 매출: "", 메모: "이상치 테스트용 고액 주문이 포함되어 있습니다" },
];

describe("값 변환", () => {
  it("쉼표가 있는 숫자도 읽는다", () => {
    expect(parseNumber("1,250,000")).toBe(1250000);
  });

  it("날짜 문자열을 읽는다", () => {
    expect(parseDate("2026-01-03")?.getFullYear()).toBe(2026);
    expect(parseDate("1000")).toBeNull();
  });
});

describe("타입 추론", () => {
  it("숫자, 날짜, 범주, 텍스트를 구분한다", () => {
    expect(inferColumnType(rows, "매출")).toBe("number");
    expect(inferColumnType(rows, "날짜")).toBe("date");
    expect(inferColumnType(rows, "지역")).toBe("category");
    expect(inferColumnType(rows, "메모")).toBe("text");
  });
});

describe("기술통계", () => {
  it("중앙값과 표본 표준편차를 계산한다", () => {
    expect(median([1, 2, 3, 4, 5])).toBe(3);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(sampleStd([1, 2, 3, 4, 5])).toBeCloseTo(Math.sqrt(2.5), 10);
  });

  it("합계, 평균, 최소, 최대를 계산한다", () => {
    const stats = computeNumericStats([1, 2, 3, 4, 5]);
    expect(stats).toMatchObject({
      count: 5,
      sum: 15,
      mean: 3,
      median: 3,
      min: 1,
      max: 5,
    });
    expect(stats?.std).toBeCloseTo(1.5811388300841898, 10);
  });
});

describe("데이터 품질과 요약", () => {
  it("중복 행 수를 센다", () => {
    expect(
      countDuplicateRows(rows, ["날짜", "지역", "매출", "메모"]),
    ).toBe(1);
  });

  it("선택 열 기준으로 개요와 열별 통계를 만든다", () => {
    const profile = profileDataset(rows, ["날짜", "지역", "매출", "메모"]);
    expect(profile.rowCount).toBe(5);
    expect(profile.columnCount).toBe(4);
    expect(profile.duplicateRows).toBe(1);
    expect(profile.missingCount).toBe(3);
    expect(profile.missingRate).toBeCloseTo(15, 10);

    const sales = profile.columns.find((column) => column.name === "매출");
    expect(sales?.type).toBe("number");
    expect(sales?.missing).toBe(1);
    expect(sales?.numeric?.sum).toBe(9000);
    expect(sales?.numeric?.mean).toBe(2250);
    expect(sales?.numeric?.min).toBe(1000);
    expect(sales?.numeric?.max).toBe(3000);
  });

  it("사용자가 타입을 바꾸면 해당 타입 통계를 다시 계산한다", () => {
    const profile = profileDataset(rows, ["지역"], { 지역: "text" });
    expect(profile.columns[0].type).toBe("text");
    expect(profile.columns[0].numeric).toBeNull();
  });
});
