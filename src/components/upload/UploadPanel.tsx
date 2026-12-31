import { useRef, useState, type DragEvent } from "react";
import { parseCsvFile } from "../../lib/parseClient";
import { useData } from "../../state/DataContext";
import styles from "./UploadPanel.module.css";

export function UploadPanel() {
  const { state, dispatch } = useData();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    dispatch({ type: "PARSE_START", fileName: file.name });
    try {
      const result = await parseCsvFile(file);
      if (!result.ok) {
        dispatch({
          type: "PARSE_FAILURE",
          issues: result.issues,
          message: result.issues[0]?.message ?? "CSV를 읽지 못했습니다.",
        });
        return;
      }
      dispatch({
        type: "PARSE_SUCCESS",
        fileName: file.name,
        encoding: result.encoding,
        columns: result.columns,
        rows: result.rows,
        issues: result.issues,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "CSV를 읽지 못했습니다.";
      dispatch({
        type: "PARSE_FAILURE",
        issues: [{ row: null, message, solution: "페이지를 새로고침한 뒤 다시 올려 주세요." }],
        message,
      });
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    void handleFile(file);
  }

  return (
    <section className={styles.panel}>
      <div
        className={`${styles.dropzone} ${dragging ? styles.dragging : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <p className={styles.title}>CSV 파일을 여기에 끌어다 놓으세요</p>
        <p className={styles.help}>UTF-8·EUC-KR, 최대 10MB, 5만 행, 파일 1개</p>
        <button
          type="button"
          className={styles.uploadButton}
          onClick={() => inputRef.current?.click()}
          disabled={state.status === "parsing"}
        >
          {state.status === "parsing" ? "파싱 중..." : "CSV 업로드"}
        </button>
        <input
          ref={inputRef}
          className={styles.hiddenInput}
          type="file"
          accept=".csv,text/csv"
          onChange={(event) => {
            const file = event.target.files?.[0];
            void handleFile(file);
            event.target.value = "";
          }}
        />
      </div>

      {state.status === "parsing" && <p className={styles.status}>파일을 읽고 있습니다. 잠시만 기다려 주세요.</p>}

      {state.issues.length > 0 && state.status === "error" && (
        <IssueList />
      )}
    </section>
  );
}

function IssueList() {
  const { state } = useData();
  return (
    <div className={styles.issues} role="alert">
      <h2>업로드 오류</h2>
      <ul>
        {state.issues.map((issue, index) => (
          <li key={`${issue.row ?? "file"}-${index}`}>
            {issue.row ? <strong>{issue.row}행: </strong> : null}
            {issue.message} {issue.solution}
          </li>
        ))}
      </ul>
    </div>
  );
}
