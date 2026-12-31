import { ChartPanel } from "./components/chart/ChartPanel";
import { QuestionPanel } from "./components/question/QuestionPanel";
import { SummaryPanel } from "./components/summary/SummaryPanel";
import { DataTable } from "./components/table/DataTable";
import { UploadPanel } from "./components/upload/UploadPanel";
import { useData } from "./state/DataContext";
import type { TabId } from "./state/dataReducer";
import styles from "./App.module.css";

const TABS: { id: TabId; label: string }[] = [
  { id: "upload", label: "업로드" },
  { id: "table", label: "테이블" },
  { id: "summary", label: "요약" },
  { id: "chart", label: "차트" },
  { id: "question", label: "질문하기" },
];

export default function App() {
  const { state, dispatch } = useData();
  const hasFile = state.rows.length > 0;

  function isDisabled(tab: TabId) {
    if (tab === "upload") return false;
    if (!hasFile) return true;
    if ((tab === "summary" || tab === "chart" || tab === "question") && !state.analysisStarted) {
      return true;
    }
    return false;
  }

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <div>
          <h1>MyDataInsight</h1>
          <p>CSV를 올리면 표와 분석을 한 화면에서 확인합니다.</p>
        </div>
        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={state.gptEnabled}
            onChange={(event) => dispatch({ type: "SET_GPT_ENABLED", enabled: event.target.checked })}
          />
          GPT 분석
        </label>
      </header>

      <nav className={styles.tabs} aria-label="분석 단계">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={state.tab === tab.id ? styles.activeTab : styles.tab}
            disabled={isDisabled(tab.id)}
            onClick={() => dispatch({ type: "SET_TAB", tab: tab.id })}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <main className={styles.main}>
        {state.tab === "upload" && <UploadPanel />}
        {state.tab === "table" && <DataTable />}
        {state.tab === "summary" && <SummaryPanel />}
        {state.tab === "chart" && <ChartPanel />}
        {state.tab === "question" && <QuestionPanel />}
      </main>

      <footer className={styles.footer}>
        <p className={styles.status} role="status">
          {state.statusMessage}
        </p>
        <button type="button" className={styles.download} disabled title="6단계에서 연결됩니다">
          다운로드
        </button>
      </footer>
    </div>
  );
}
