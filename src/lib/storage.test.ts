import { describe, expect, it } from "vitest";
import { initialDataState } from "../state/dataReducer";
import { formatStorageSize, parsePersistedSession, restoreDataState, toPersistedSession } from "./storage";

describe("브라우저 저장", () => {
  it("CSV와 분석 결과를 저장 형식으로 만들고 다시 읽는다", () => {
    const state = {
      ...initialDataState,
      tab: "summary" as const,
      fileName: "sample_sales.csv",
      encoding: "utf-8" as const,
      columns: ["지역", "매출"],
      selectedColumns: ["지역", "매출"],
      rows: [{ 지역: "서울", 매출: "1000" }],
      analysisStarted: true,
      columnTypes: { 지역: "category" as const, 매출: "number" as const },
      insight: {
        summary: "서울 매출을 확인했습니다.",
        insights: [],
        warnings: [],
        charts: [],
      },
    };

    const saved = parsePersistedSession(toPersistedSession(state));
    expect(saved?.fileName).toBe("sample_sales.csv");
    expect(saved?.rows).toHaveLength(1);
    expect(saved?.insight?.summary).toBe("서울 매출을 확인했습니다.");

    const restored = restoreDataState(saved!, initialDataState);
    expect(restored.tab).toBe("summary");
    expect(restored.analysisStarted).toBe(true);
    expect(restored.rows[0]?.지역).toBe("서울");
  });

  it("형식이 깨진 저장값은 버린다", () => {
    expect(parsePersistedSession({ version: 1, rows: "nope" })).toBeNull();
  });

  it("저장 용량을 읽기 쉬운 단위로 보여 준다", () => {
    expect(formatStorageSize(0)).toBe("0 B");
    expect(formatStorageSize(2048)).toBe("2.0 KB");
    expect(formatStorageSize(2 * 1024 * 1024 * 1024)).toBe("2.00 GB");
  });
});
