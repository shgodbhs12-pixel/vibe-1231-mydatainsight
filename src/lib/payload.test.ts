import { describe, expect, it } from "vitest";
import type { CsvRow } from "./parse";
import { buildAnalyzePayload, maskValue } from "./payload";

const rows: CsvRow[] = Array.from({ length: 25 }, (_, index) => ({
  지역: index % 2 === 0 ? "서울" : "부산",
  매출: String(1000 + index),
  이름: `고객${index}`,
  이메일: `user${index}@example.com`,
  메모: index === 0 ? "연락처 010-1234-5678" : "일반 메모",
}));

describe("GPT 전송 데이터", () => {
  it("이메일과 전화번호를 가린다", () => {
    expect(maskValue("hong@example.com")).toBe("[이메일]");
    expect(maskValue("010-1234-5678")).toBe("[전화번호]");
  });

  it("원본 전체가 아니라 통계와 샘플 20행만 만든다", () => {
    const payload = buildAnalyzePayload(rows, ["지역", "매출", "이름", "이메일", "메모"], {
      지역: "category",
      매출: "number",
      이름: "text",
      이메일: "text",
      메모: "text",
    });

    expect(payload.sampleRows).toHaveLength(20);
    expect(payload.rowCount).toBe(25);
    expect(payload.columns.find((column) => column.name === "매출")?.mean).toBeGreaterThan(0);
  });

  it("이름·이메일 열은 샘플과 상위값에서 제외하고, 메모 속 전화번호는 가린다", () => {
    const payload = buildAnalyzePayload(rows, ["지역", "매출", "이름", "이메일", "메모"], {
      지역: "category",
      매출: "number",
      이름: "text",
      이메일: "text",
      메모: "text",
    });

    expect(payload.sampleRows[0]).not.toHaveProperty("이름");
    expect(payload.sampleRows[0]).not.toHaveProperty("이메일");
    expect(payload.columns.find((column) => column.name === "이름")?.top).toBeUndefined();
    expect(payload.sampleRows[0]["메모"]).toBe("[전화번호]");
    expect(JSON.stringify(payload)).not.toContain("user0@example.com");
  });
});
