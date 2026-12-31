import { useEffect, useMemo, useState } from "react";
import { requestInsight } from "../../lib/analyzeClient";
import { buildAnalyzePayload } from "../../lib/payload";
import {
  COLUMN_TYPE_LABELS,
  profileDataset,
  type ColumnType,
} from "../../lib/profile";
import { useData } from "../../state/DataContext";
import { GptConsentBox } from "../gpt/GptConsentBox";
import styles from "./SummaryPanel.module.css";

const TYPE_OPTIONS: ColumnType[] = ["number", "date", "category", "text"];
const SUMMARY_PAGE_SIZE = 20;

function formatNumber(value: number | undefined) {
  if (value == null || Number.isNaN(value)) return "-";
  return value.toLocaleString("ko-KR", { maximumFractionDigits: 2 });
}

export function SummaryPanel() {
  const { state, dispatch } = useData();
  const [page, setPage] = useState(0);

  const profile = useMemo(
    () => profileDataset(state.rows, state.selectedColumns, state.columnTypes),
    [state.rows, state.selectedColumns, state.columnTypes],
  );
  const pageCount = Math.max(1, Math.ceil(profile.columns.length / SUMMARY_PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const visibleColumns = profile.columns.slice(
    currentPage * SUMMARY_PAGE_SIZE,
    currentPage * SUMMARY_PAGE_SIZE + SUMMARY_PAGE_SIZE,
  );
  const rangeStart = profile.columns.length === 0 ? 0 : currentPage * SUMMARY_PAGE_SIZE + 1;
  const rangeEnd = Math.min(profile.columns.length, (currentPage + 1) * SUMMARY_PAGE_SIZE);

  useEffect(() => {
    setPage(0);
  }, [state.selectedColumns, state.columnTypes]);

  async function runGptAnalysis() {
    if (state.insightLoading) return;
    if (!state.gptConsent) {
      dispatch({
        type: "INSIGHT_FAILURE",
        message: "외부 AI로 선택한 데이터가 전송됩니다. 동의한 뒤 다시 눌러 주세요.",
      });
      return;
    }

    dispatch({ type: "INSIGHT_START" });
    try {
      const payload = buildAnalyzePayload(state.rows, state.selectedColumns, state.columnTypes);
      const insight = await requestInsight(payload, state.selectedColumns, state.columnTypes);
      dispatch({ type: "INSIGHT_SUCCESS", insight });
    } catch (error) {
      const message = error instanceof Error ? error.message : "GPT 분석에 실패했습니다.";
      dispatch({ type: "INSIGHT_FAILURE", message });
    }
  }

  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <div>
          <h2>요약</h2>
          <p>선택한 열을 기준으로 브라우저가 통계를 계산합니다.</p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.questionButton}
            onClick={() => dispatch({ type: "SET_TAB", tab: "question" })}
          >
            데이터 질문하기
          </button>
        </div>
      </div>

      <GptConsentBox
        title="GPT 인사이트"
        helper="동의 후 GPT 분석을 누르면 통계를 바탕으로 요약과 추천을 받습니다."
        loading={state.insightLoading}
        loadingText="GPT가 통계를 해석하고 있습니다. 버튼을 다시 누르지 마세요."
        error={state.insightError}
        onAnalyze={() => void runGptAnalysis()}
      >
        {state.insight && (
          <div className={styles.insight}>
            <p className={styles.insightSummary}>{state.insight.summary}</p>
            <ul className={styles.insightList}>
              {state.insight.insights.map((item) => (
                <li key={item.title}>
                  <strong>{item.title}</strong>
                  <p>{item.evidence}</p>
                  <p>{item.action}</p>
                </li>
              ))}
            </ul>
            {state.insight.warnings.length > 0 && (
              <ul className={styles.warningList}>
                {state.insight.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </GptConsentBox>

      <div className={styles.cards}>
        <article className={styles.card}>
          <span>전체 행</span>
          <strong>{profile.rowCount.toLocaleString("ko-KR")}</strong>
        </article>
        <article className={styles.card}>
          <span>전체 열</span>
          <strong>{profile.columnCount.toLocaleString("ko-KR")}</strong>
        </article>
        <article className={styles.card}>
          <span>결측률</span>
          <strong>{profile.missingRate.toFixed(2)}%</strong>
        </article>
        <article className={styles.card}>
          <span>중복 행</span>
          <strong>{profile.duplicateRows.toLocaleString("ko-KR")}</strong>
        </article>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>열 이름</th>
              <th>타입</th>
              <th>결측</th>
              <th>고유값</th>
              <th>합계</th>
              <th>평균</th>
              <th>중앙값</th>
              <th>최소</th>
              <th>최대</th>
              <th>표준편차</th>
              <th>대표 정보</th>
            </tr>
          </thead>
          <tbody>
            {visibleColumns.map((column) => (
              <tr key={column.name}>
                <td>{column.name}</td>
                <td>
                  <label className={styles.typeLabel}>
                    <span className={styles.srOnly}>{column.name} 타입</span>
                    <select
                      value={state.columnTypes[column.name] ?? column.type}
                      onChange={(event) =>
                        dispatch({
                          type: "SET_COLUMN_TYPE",
                          column: column.name,
                          columnType: event.target.value as ColumnType,
                        })
                      }
                    >
                      {TYPE_OPTIONS.map((type) => (
                        <option key={type} value={type}>
                          {COLUMN_TYPE_LABELS[type]}
                        </option>
                      ))}
                    </select>
                  </label>
                </td>
                <td>{column.missing.toLocaleString("ko-KR")}</td>
                <td>{column.unique.toLocaleString("ko-KR")}</td>
                <td>{formatNumber(column.numeric?.sum)}</td>
                <td>{formatNumber(column.numeric?.mean)}</td>
                <td>{formatNumber(column.numeric?.median)}</td>
                <td>{formatNumber(column.numeric?.min)}</td>
                <td>{formatNumber(column.numeric?.max)}</td>
                <td>{formatNumber(column.numeric?.std)}</td>
                <td>{describeColumn(column)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {profile.columns.length > SUMMARY_PAGE_SIZE && (
        <div className={styles.pager}>
          <button
            type="button"
            className={styles.pageButton}
            disabled={currentPage === 0}
            onClick={() => setPage((value) => Math.max(0, value - 1))}
          >
            이전 20개
          </button>
          <p>
            {rangeStart}-{rangeEnd} / {profile.columns.length}열
          </p>
          <button
            type="button"
            className={styles.pageButton}
            disabled={currentPage >= pageCount - 1}
            onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}
          >
            다음 20개
          </button>
        </div>
      )}
    </section>
  );
}

function describeColumn(column: ReturnType<typeof profileDataset>["columns"][number]) {
  if (column.type === "date") {
    return column.dateMin && column.dateMax ? `${column.dateMin} ~ ${column.dateMax}` : "-";
  }
  if (column.type === "category" || column.type === "text") {
    if (column.topValues.length === 0) return "-";
    return column.topValues.map(([value, count]) => `${value}(${count})`).join(", ");
  }
  return column.numeric ? `유효 숫자 ${column.numeric.count.toLocaleString("ko-KR")}개` : "-";
}
