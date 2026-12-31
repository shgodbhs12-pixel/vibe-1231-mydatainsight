import type { DataState, TabId } from "../state/dataReducer";
import type { Insight } from "./insight";
import type { CsvRow, ParseIssue } from "./parse";
import type { ColumnTypes } from "./profile";
import type { RecommendedChart } from "./recommendedCharts";

export const STORAGE_KEY = "mydatainsight-session";
const DB_NAME = "mydatainsight";
const DB_STORE = "session";
const STORAGE_VERSION = 1;

export type PersistedSession = {
  version: number;
  tab: TabId;
  fileName: string | null;
  encoding: "utf-8" | "euc-kr" | null;
  columns: string[];
  selectedColumns: string[];
  rows: CsvRow[];
  issues: ParseIssue[];
  statusMessage: string;
  search: string;
  gptEnabled: boolean;
  gptConsent: boolean;
  analysisStarted: boolean;
  columnTypes: ColumnTypes;
  insight: Insight | null;
  insightError: string;
  questionHistory: DataState["questionHistory"];
  questionError: string;
  suggestedQuestions: string[];
  suggestError: string;
  recommendedCharts: RecommendedChart[];
  recommendChartsError: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isTabId(value: unknown): value is TabId {
  return value === "upload" || value === "table" || value === "summary" || value === "chart" || value === "question";
}

/** 저장해 둔 값이 앱 상태로 쓸 수 있는지 확인합니다. */
export function parsePersistedSession(value: unknown): PersistedSession | null {
  if (!isRecord(value) || value.version !== STORAGE_VERSION) return null;
  if (!Array.isArray(value.columns) || !Array.isArray(value.selectedColumns) || !Array.isArray(value.rows)) {
    return null;
  }
  if (!isTabId(value.tab)) return null;

  return {
    version: STORAGE_VERSION,
    tab: value.tab,
    fileName: typeof value.fileName === "string" ? value.fileName : null,
    encoding: value.encoding === "utf-8" || value.encoding === "euc-kr" ? value.encoding : null,
    columns: value.columns.filter((item): item is string => typeof item === "string"),
    selectedColumns: value.selectedColumns.filter((item): item is string => typeof item === "string"),
    rows: value.rows.filter(isRecord).map((row) => {
      const next: CsvRow = {};
      for (const [key, cell] of Object.entries(row)) {
        next[key] = typeof cell === "string" ? cell : String(cell ?? "");
      }
      return next;
    }),
    issues: Array.isArray(value.issues) ? (value.issues as ParseIssue[]) : [],
    statusMessage: typeof value.statusMessage === "string" ? value.statusMessage : "",
    search: typeof value.search === "string" ? value.search : "",
    gptEnabled: value.gptEnabled === true,
    gptConsent: value.gptConsent === true,
    analysisStarted: value.analysisStarted === true,
    columnTypes: isRecord(value.columnTypes) ? (value.columnTypes as ColumnTypes) : {},
    insight: isRecord(value.insight) ? (value.insight as Insight) : null,
    insightError: typeof value.insightError === "string" ? value.insightError : "",
    questionHistory: Array.isArray(value.questionHistory)
      ? (value.questionHistory as DataState["questionHistory"])
      : [],
    questionError: typeof value.questionError === "string" ? value.questionError : "",
    suggestedQuestions: Array.isArray(value.suggestedQuestions)
      ? value.suggestedQuestions.filter((item): item is string => typeof item === "string")
      : [],
    suggestError: typeof value.suggestError === "string" ? value.suggestError : "",
    recommendedCharts: Array.isArray(value.recommendedCharts)
      ? (value.recommendedCharts as RecommendedChart[])
      : [],
    recommendChartsError: typeof value.recommendChartsError === "string" ? value.recommendChartsError : "",
  };
}

/** 현재 화면 상태에서 저장할 값만 고릅니다. */
export function toPersistedSession(state: DataState): PersistedSession {
  return {
    version: STORAGE_VERSION,
    tab: state.tab,
    fileName: state.fileName,
    encoding: state.encoding,
    columns: state.columns,
    selectedColumns: state.selectedColumns,
    rows: state.rows,
    issues: state.issues,
    statusMessage: state.statusMessage,
    search: state.search,
    gptEnabled: state.gptEnabled,
    gptConsent: state.gptConsent,
    analysisStarted: state.analysisStarted,
    columnTypes: state.columnTypes,
    insight: state.insight,
    insightError: state.insightError,
    questionHistory: state.questionHistory,
    questionError: state.questionError,
    suggestedQuestions: state.suggestedQuestions,
    suggestError: state.suggestError,
    recommendedCharts: state.recommendedCharts,
    recommendChartsError: state.recommendChartsError,
  };
}

/** 저장된 세션을 앱 시작 상태로 되돌립니다. */
export function restoreDataState(session: PersistedSession, fallback: DataState): DataState {
  if (session.rows.length === 0 || session.columns.length === 0) {
    return fallback;
  }

  const tab =
    session.tab !== "upload" && !session.analysisStarted && (session.tab === "summary" || session.tab === "chart" || session.tab === "question")
      ? "table"
      : session.tab;

  return {
    ...fallback,
    tab: tab === "upload" ? "table" : tab,
    fileName: session.fileName,
    encoding: session.encoding,
    columns: session.columns,
    selectedColumns: session.selectedColumns.length > 0 ? session.selectedColumns : session.columns,
    rows: session.rows,
    issues: session.issues,
    status: "ready",
    statusMessage: session.statusMessage || `${session.fileName ?? "CSV"} · 저장된 데이터를 불러왔습니다.`,
    search: session.search,
    gptEnabled: true,
    gptConsent: session.gptConsent,
    analysisStarted: session.analysisStarted,
    columnTypes: session.columnTypes,
    insight: session.insight,
    insightError: session.insightError,
    insightLoading: false,
    questionHistory: session.questionHistory,
    questionError: session.questionError,
    questionLoading: false,
    suggestedQuestions: session.suggestedQuestions,
    suggestError: session.suggestError,
    suggestLoading: false,
    recommendedCharts: session.recommendedCharts,
    recommendChartsError: session.recommendChartsError,
    recommendChartsLoading: false,
  };
}

function getLocalStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DB_STORE)) {
        db.createObjectStore(DB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("브라우저 저장소를 열지 못했습니다."));
  });
}

async function readIndexedDb(): Promise<unknown> {
  if (typeof indexedDB === "undefined") return null;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, "readonly");
    const request = tx.objectStore(DB_STORE).get(STORAGE_KEY);
    request.onsuccess = () => resolve(request.result ?? null);
    request.onerror = () => reject(request.error ?? new Error("저장된 데이터를 읽지 못했습니다."));
  });
}

async function writeIndexedDb(value: PersistedSession | null): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(DB_STORE, "readwrite");
    const store = tx.objectStore(DB_STORE);
    if (value) store.put(value, STORAGE_KEY);
    else store.delete(STORAGE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("브라우저 저장소에 쓰지 못했습니다."));
  });
}

/** 저장된 CSV와 분석 결과를 불러옵니다. */
export async function loadPersistedSession(): Promise<PersistedSession | null> {
  const storage = getLocalStorage();
  if (storage) {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        return parsePersistedSession(JSON.parse(raw));
      } catch {
        storage.removeItem(STORAGE_KEY);
      }
    }
  }

  try {
    return parsePersistedSession(await readIndexedDb());
  } catch {
    return null;
  }
}

/** 바이트 크기를 읽기 쉬운 한국어 단위로 바꿉니다. */
export function formatStorageSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function localStorageBytes(): number {
  const storage = getLocalStorage();
  if (!storage) return 0;
  let total = 0;
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (!key) continue;
    total += (key.length + (storage.getItem(key)?.length ?? 0)) * 2;
  }
  return total;
}

export type StorageUsage = {
  usedBytes: number;
  quotaBytes: number | null;
  label: string;
};

/** 현재 브라우저에 저장된 용량을 계산합니다. */
export async function measureStorageUsage(): Promise<StorageUsage> {
  const localBytes = localStorageBytes();
  let usedBytes = localBytes;
  let quotaBytes: number | null = null;

  try {
    const estimate = await navigator.storage?.estimate?.();
    if (estimate?.usage != null) usedBytes = Math.max(localBytes, estimate.usage);
    if (estimate?.quota != null) quotaBytes = estimate.quota;
  } catch {
    // 용량 조회를 지원하지 않으면 로컬 스토리지 크기만 보여 줍니다.
  }

  const label = quotaBytes
    ? `${formatStorageSize(usedBytes)} / ${formatStorageSize(quotaBytes)}`
    : formatStorageSize(usedBytes);

  return { usedBytes, quotaBytes, label };
}

/** 저장된 CSV와 분석 결과를 모두 지웁니다. */
export async function clearPersistedSession(): Promise<void> {
  getLocalStorage()?.removeItem(STORAGE_KEY);
  try {
    await writeIndexedDb(null);
  } catch {
    // 보조 저장소 삭제에 실패해도 화면 데이터는 비웁니다.
  }
}

/** CSV와 분석 결과를 브라우저에 저장합니다. */
export async function savePersistedSession(state: DataState): Promise<{ ok: true } | { ok: false; message: string }> {
  if (state.status === "parsing") return { ok: true };

  const storage = getLocalStorage();
  if (state.rows.length === 0) {
    storage?.removeItem(STORAGE_KEY);
    try {
      await writeIndexedDb(null);
    } catch {
      // 비우기에 실패해도 화면 동작은 유지합니다.
    }
    return { ok: true };
  }

  const session = toPersistedSession(state);
  const raw = JSON.stringify(session);

  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, raw);
      try {
        await writeIndexedDb(null);
      } catch {
        // 로컬 스토리지 저장이 성공하면 보조 저장소는 비워도 됩니다.
      }
      return { ok: true };
    } catch {
      storage.removeItem(STORAGE_KEY);
    }
  }

  try {
    await writeIndexedDb(session);
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: "브라우저 저장 공간이 부족해 새로고침 후 데이터를 유지하지 못할 수 있습니다.",
    };
  }
}
