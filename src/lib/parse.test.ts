import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { decodeCsvBuffer, parseCsvBuffer, parseCsvText, validateCsvFile } from "./parse";

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

describe("CSV 파일 검사", () => {
  it("CSV가 아니면 오류를 반환한다", () => {
    const issue = validateCsvFile({ name: "매출.xlsx", size: 100 });
    expect(issue?.message).toContain("CSV");
  });

  it("10MB를 넘으면 오류를 반환한다", () => {
    const issue = validateCsvFile({ name: "big.csv", size: 10 * 1024 * 1024 + 1 });
    expect(issue?.message).toContain("10MB");
  });
});

describe("인코딩 판별", () => {
  it("UTF-8 한글을 읽는다", () => {
    const bytes = new TextEncoder().encode("지역,매출\n서울,1000\n");
    const decoded = decodeCsvBuffer(toArrayBuffer(bytes));
    expect(decoded.encoding).toBe("utf-8");
    expect(decoded.text).toContain("서울");
  });

  it("EUC-KR(CP949) 한글을 읽는다", () => {
    const filePath = resolve("fixtures/sample_euckr.csv");
    const bytes = new Uint8Array(readFileSync(filePath));
    const decoded = decodeCsvBuffer(toArrayBuffer(bytes));
    expect(decoded.encoding).toBe("euc-kr");
    expect(decoded.text).toContain("서울");
    expect(decoded.text).toContain("지역");
  });
});

describe("CSV 파싱", () => {
  it("헤더와 행을 읽는다", () => {
    const result = parseCsvText("지역,매출\n서울,1000\n부산,2000\n", "utf-8");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.columns).toEqual(["지역", "매출"]);
      expect(result.rows).toHaveLength(2);
      expect(result.rows[0]["지역"]).toBe("서울");
    }
  });

  it("열 개수가 다른 행은 행 번호와 해결 방법을 알려 준다", () => {
    const result = parseCsvText("지역,매출\n서울,1000\n부산\n", "utf-8");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.issues.length).toBeGreaterThan(0);
      expect(result.issues[0].row).toBe(3);
      expect(result.issues[0].solution.length).toBeGreaterThan(0);
    }
  });

  it("EUC-KR 파일 버퍼를 파싱한다", () => {
    const filePath = resolve("fixtures/sample_euckr.csv");
    const bytes = new Uint8Array(readFileSync(filePath));
    const result = parseCsvBuffer(toArrayBuffer(bytes));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.encoding).toBe("euc-kr");
      expect(result.rows[0]["지역"]).toBe("서울");
    }
  });
});
