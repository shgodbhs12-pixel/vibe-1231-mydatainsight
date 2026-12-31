/// <reference lib="webworker" />

import { parseCsvBuffer, type ParseResult } from "../lib/parse";

type WorkerRequest = {
  buffer: ArrayBuffer;
};

// 큰 CSV도 화면이 멈추지 않도록 파싱은 Worker에서 수행합니다.
self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  try {
    const result: ParseResult = parseCsvBuffer(event.data.buffer);
    self.postMessage(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "알 수 없는 파싱 오류";
    const result: ParseResult = {
      ok: false,
      issues: [
        {
          row: null,
          message,
          solution: "파일이 손상되지 않았는지 확인한 뒤 다시 올려 주세요.",
        },
      ],
    };
    self.postMessage(result);
  }
};
