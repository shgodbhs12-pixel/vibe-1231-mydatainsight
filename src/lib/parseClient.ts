import { validateCsvFile, type ParseResult } from "./parse";

/** 메인 화면에서 Worker로 CSV 파싱을 요청합니다. */
export function parseCsvFile(file: File): Promise<ParseResult> {
  const fileIssue = validateCsvFile(file);
  if (fileIssue) {
    return Promise.resolve({ ok: false, issues: [fileIssue] });
  }

  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("../workers/parse.worker.ts", import.meta.url), {
      type: "module",
    });

    worker.onmessage = (event: MessageEvent<ParseResult>) => {
      worker.terminate();
      resolve(event.data);
    };

    worker.onerror = () => {
      worker.terminate();
      reject(new Error("파싱 작업자를 시작하지 못했습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요."));
    };

    file
      .arrayBuffer()
      .then((buffer) => {
        worker.postMessage({ buffer }, [buffer]);
      })
      .catch(() => {
        worker.terminate();
        reject(new Error("파일을 읽지 못했습니다. 다른 CSV로 다시 시도해 주세요."));
      });
  });
}
