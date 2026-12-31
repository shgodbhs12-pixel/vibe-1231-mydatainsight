import type { ReactNode } from "react";
import { useData } from "../../state/DataContext";
import styles from "./GptConsentBox.module.css";

type GptConsentBoxProps = {
  title: string;
  helper: string;
  loading: boolean;
  loadingText: string;
  error?: string;
  onAnalyze: () => void;
  children?: ReactNode;
};

/** 요약·차트·질문 탭에서 같은 GPT 동의 칸과 분석 버튼을 보여 줍니다. */
export function GptConsentBox({
  title,
  helper,
  loading,
  loadingText,
  error,
  onAnalyze,
  children,
}: GptConsentBoxProps) {
  const { state, dispatch } = useData();

  return (
    <aside className={styles.gptBox}>
      <h3>{title}</h3>
      <label className={styles.consent}>
        <input
          type="checkbox"
          checked={state.gptConsent}
          onChange={(event) => dispatch({ type: "SET_GPT_CONSENT", consented: event.target.checked })}
        />
        외부 AI로 선택한 데이터가 전송됨에 동의합니다.
      </label>
      <button
        type="button"
        className={styles.gptButton}
        disabled={loading}
        title="선택한 데이터를 서버로 보냅니다"
        onClick={onAnalyze}
      >
        {loading ? "분석 중..." : "GPT 분석"}
      </button>
      {loading && <p className={styles.helper}>{loadingText}</p>}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {children}
      {!children && !loading && !error && <p className={styles.helper}>{helper}</p>}
    </aside>
  );
}
