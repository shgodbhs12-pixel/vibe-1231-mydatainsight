import { useMemo, useState } from "react";
import { requestInsight } from "../../lib/analyzeClient";
import { buildAnalyzePayload } from "../../lib/payload";
import {
  COLUMN_TYPE_LABELS,
  profileDataset,
  type ColumnType,
} from "../../lib/profile";
import { useData } from "../../state/DataContext";
import styles from "./SummaryPanel.module.css";

const TYPE_OPTIONS: ColumnType[] = ["number", "date", "category", "text"];

function formatNumber(value: number | undefined) {
  if (value == null || Number.isNaN(value)) return "-";
  return value.toLocaleString("ko-KR", { maximumFractionDigits: 2 });
}

export function SummaryPanel() {
  const { state, dispatch } = useData();
  const [consent, setConsent] = useState(false);

  const profile = useMemo(
    () => profileDataset(state.rows, state.selectedColumns, state.columnTypes),
    [state.rows, state.selectedColumns, state.columnTypes],
  );

  async function runGptAnalysis() {
    if (!state.gptEnabled || state.insightLoading) return;
    if (!consent) {
      dispatch({
        type: "INSIGHT_FAILURE",
        message: "외부 AI로 요약 데이터가 전송됩니다. 동의한 뒤 다시 눌러 주세요.",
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
          <button
            type="button"
            className={styles.gptButton}
            disabled={!state.gptEnabled || state.insightLoading}
            title={state.gptEnabled ? "선택한 열의 통계만 서버로 보냅니다" : "GPT 분석이 꺼져 있습니다"}
            onClick={() => void runGptAnalysis()}
          >
            {state.insightLoading ? "분석 중..." : "GPT 분석"}
          </button>
        </div>
      </div>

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
            {profile.columns.map((column) => (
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

      <aside className={styles.gptBox}>
        <h3>GPT 인사이트</h3>
        {!state.gptEnabled && <p>GPT 분석이 꺼져 있습니다. 통계와 표는 그대로 사용할 수 있습니다.</p>}
        {state.gptEnabled && (
          <label className={styles.consent}>
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            외부 AI로 요약 데이터(통계와 샘플 최대 20행)가 전송됨에 동의합니다.
          </label>
        )}
        {state.insightLoading && <p>GPT가 통계를 해석하고 있습니다. 버튼을 다시 누르지 마세요.</p>}
        {state.gptEnabled && state.insightError && (
          <p className={styles.error} role="alert">
            {state.insightError}
          </p>
        )}
        {state.insight && (
          <div className={styles.insight}>
            <p>{state.insight.summary}</p>
            <ul>
              {state.insight.insights.map((item) => (
                <li key={item.title}>
                  <strong>{item.title}</strong>: {item.evidence} → {item.action}
                </li>
              ))}
            </ul>
            {state.insight.warnings.length > 0 && (
              <ul>
                {state.insight.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        {state.gptEnabled && !state.insight && !state.insightLoading && !state.insightError && (
          <p>동의 후 GPT 분석을 누르면 통계를 바탕으로 요약과 추천을 받습니다.</p>
        )}
      </aside>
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
