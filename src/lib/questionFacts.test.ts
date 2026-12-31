import { describe, expect, it } from "vitest";
import type { CsvRow } from "./parse";
import { buildQuestionFacts } from "./questionFacts";

const rows: CsvRow[] = [
  { 지역: "서울", 매출: "100", 이탈: "yes", 이메일: "a@example.com" },
  { 지역: "서울", 매출: "300", 이탈: "no", 이메일: "b@example.com" },
  { 지역: "부산", 매출: "50", 이탈: "yes", 이메일: "c@example.com" },
  { 지역: "부산", 매출: "70", 이탈: "yes", 이메일: "d@example.com" },
];

describe("질문용 집계", () => {
  it("지역별 매출 합계와 이탈률을 브라우저에서 계산한다", () => {
    const facts = buildQuestionFacts(rows, ["지역", "매출", "이탈", "이메일"], {
      지역: "category",
      매출: "number",
      이탈: "category",
      이메일: "text",
    });

    const seoul = facts.groups.find((group) => group.by === "지역" && group.value === "서울");
    const busan = facts.groups.find((group) => group.by === "지역" && group.value === "부산");
    expect(seoul?.metrics.매출?.sum).toBe(400);
    expect(busan?.metrics.매출?.mean).toBe(60);
    expect(seoul?.metrics.이탈?.rate).toBe(50);
    expect(busan?.metrics.이탈?.rate).toBe(100);
  });

  it("민감 열은 집계 그룹에서 빼고, 원본 샘플은 최대 20행만 둔다", () => {
    const facts = buildQuestionFacts(rows, ["지역", "매출", "이탈", "이메일"], {
      지역: "category",
      매출: "number",
      이탈: "category",
      이메일: "text",
    });

    expect(facts.groups.some((group) => group.by === "이메일")).toBe(false);
    expect(facts.profile.sampleRows).toHaveLength(4);
    expect(facts.profile.sampleRows[0]).not.toHaveProperty("이메일");
    const churn = facts.binaryComparisons.find((item) => item.column === "이탈");
    expect(churn?.positiveRate).toBe(75);
    expect(facts.rankings[0]?.items[0]?.column).toBeTruthy();
  });
});
