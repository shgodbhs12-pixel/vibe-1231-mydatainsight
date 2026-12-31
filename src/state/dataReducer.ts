import type { CsvRow, ParseIssue } from "../lib/parse";
import type { Insight } from "../lib/insight";
import { inferColumnTypes, type ColumnType, type ColumnTypes } from "../lib/profile";

export type TabId = "upload" | "table" | "summary" | "chart" | "question";

export type QuestionTurn = {
  question: string;
  answer: string;
  evidence: string[];
};

export type DataState = {
  tab: TabId;
  fileName: string | null;
  encoding: "utf-8" | "euc-kr" | null;
  columns: string[];
  selectedColumns: string[];
  rows: CsvRow[];
  issues: ParseIssue[];
  status: "idle" | "parsing" | "ready" | "error";
  statusMessage: string;
  search: string;
  gptEnabled: boolean;
  analysisStarted: boolean;
  columnTypes: ColumnTypes;
  insight: Insight | null;
  insightError: string;
  insightLoading: boolean;
  questionHistory: QuestionTurn[];
  questionError: string;
  questionLoading: boolean;
};

export type DataAction =
  | { type: "SET_TAB"; tab: TabId }
  | { type: "PARSE_START"; fileName: string }
  | {
      type: "PARSE_SUCCESS";
      fileName: string;
      encoding: "utf-8" | "euc-kr";
      columns: string[];
      rows: CsvRow[];
      issues: ParseIssue[];
    }
  | { type: "PARSE_FAILURE"; issues: ParseIssue[]; message: string }
  | { type: "SET_SEARCH"; search: string }
  | { type: "TOGGLE_COLUMN"; column: string }
  | { type: "START_ANALYSIS" }
  | { type: "SET_COLUMN_TYPE"; column: string; columnType: ColumnType }
  | { type: "SET_GPT_ENABLED"; enabled: boolean }
  | { type: "INSIGHT_START" }
  | { type: "INSIGHT_SUCCESS"; insight: Insight }
  | { type: "INSIGHT_FAILURE"; message: string }
  | { type: "QUESTION_START" }
  | { type: "QUESTION_SUCCESS"; question: string; answer: string; evidence: string[] }
  | { type: "QUESTION_FAILURE"; message: string };

export const initialDataState: DataState = {
  tab: "upload",
  fileName: null,
  encoding: null,
  columns: [],
  selectedColumns: [],
  rows: [],
  issues: [],
  status: "idle",
  statusMessage: "CSV를 올리면 분석을 시작할 수 있어요",
  search: "",
  gptEnabled: true,
  analysisStarted: false,
  columnTypes: {},
  insight: null,
  insightError: "",
  insightLoading: false,
  questionHistory: [],
  questionError: "",
  questionLoading: false,
};

export function dataReducer(state: DataState, action: DataAction): DataState {
  switch (action.type) {
    case "SET_TAB": {
      // 파일이 없으면 업로드 탭만 허용합니다.
      if (action.tab !== "upload" && state.rows.length === 0) {
        return state;
      }
      // 분석을 시작하기 전에는 요약·차트·질문 탭을 열지 않습니다.
      if (
        (action.tab === "summary" || action.tab === "chart" || action.tab === "question") &&
        !state.analysisStarted
      ) {
        return state;
      }
      return { ...state, tab: action.tab };
    }
    case "PARSE_START":
      return {
        ...state,
        status: "parsing",
        statusMessage: `${action.fileName} 파일을 읽는 중입니다...`,
        issues: [],
      };
    case "PARSE_SUCCESS":
      return {
        ...state,
        tab: "table",
        fileName: action.fileName,
        encoding: action.encoding,
        columns: action.columns,
        selectedColumns: action.columns,
        rows: action.rows,
        issues: action.issues,
        status: "ready",
        statusMessage:
          action.issues.length > 0
            ? `${action.rows.length.toLocaleString("ko-KR")}행을 읽었고, 확인할 문제가 ${action.issues.length}건 있습니다.`
            : `${action.fileName} · ${action.rows.length.toLocaleString("ko-KR")}행 · ${action.columns.length}열`,
        search: "",
        analysisStarted: false,
        columnTypes: {},
        insight: null,
        insightError: "",
        insightLoading: false,
        questionHistory: [],
        questionError: "",
        questionLoading: false,
      };
    case "PARSE_FAILURE":
      return {
        ...state,
        tab: "upload",
        status: "error",
        issues: action.issues,
        statusMessage: action.message,
        rows: [],
        columns: [],
        selectedColumns: [],
        fileName: null,
        encoding: null,
        analysisStarted: false,
        columnTypes: {},
        insight: null,
        insightError: "",
        insightLoading: false,
        questionHistory: [],
        questionError: "",
        questionLoading: false,
      };
    case "SET_SEARCH":
      return { ...state, search: action.search };
    case "TOGGLE_COLUMN": {
      const exists = state.selectedColumns.includes(action.column);
      // 최소 1개 열은 남겨 둡니다.
      if (exists && state.selectedColumns.length === 1) {
        return state;
      }
      const selectedColumns = exists
        ? state.selectedColumns.filter((column) => column !== action.column)
        : state.columns.filter(
            (column) => column === action.column || state.selectedColumns.includes(column),
          );
      const columnTypes = { ...state.columnTypes };
      if (!exists && !columnTypes[action.column]) {
        columnTypes[action.column] = inferColumnTypes(state.rows, [action.column])[action.column];
      }
      return {
        ...state,
        selectedColumns,
        columnTypes,
        insight: null,
        insightError: "",
        questionHistory: [],
        questionError: "",
      };
    }
    case "START_ANALYSIS":
      if (state.rows.length === 0 || state.selectedColumns.length === 0) {
        return state;
      }
      return {
        ...state,
        analysisStarted: true,
        tab: "summary",
        columnTypes: inferColumnTypes(state.rows, state.selectedColumns),
        insight: null,
        insightError: "",
        questionHistory: [],
        questionError: "",
        statusMessage: "요약 통계를 계산했습니다. 열 타입은 화면에서 바꿀 수 있습니다.",
      };
    case "SET_COLUMN_TYPE":
      if (!state.selectedColumns.includes(action.column)) {
        return state;
      }
      return {
        ...state,
        columnTypes: { ...state.columnTypes, [action.column]: action.columnType },
        insight: null,
        insightError: "",
        questionHistory: [],
        questionError: "",
        statusMessage: `${action.column} 열 타입을 변경했습니다. GPT 분석은 다시 실행해 주세요.`,
      };
    case "SET_GPT_ENABLED":
      return { ...state, gptEnabled: action.enabled };
    case "INSIGHT_START":
      return {
        ...state,
        insightLoading: true,
        insightError: "",
        statusMessage: "GPT가 통계를 해석하는 중입니다...",
      };
    case "INSIGHT_SUCCESS":
      return {
        ...state,
        insight: action.insight,
        insightLoading: false,
        insightError: "",
        statusMessage: "GPT 분석이 끝났습니다. 추천 차트는 차트 탭에서 확인할 수 있습니다.",
      };
    case "INSIGHT_FAILURE":
      return {
        ...state,
        insightLoading: false,
        insightError: action.message,
        statusMessage: "GPT 분석에 실패했습니다. 표, 통계, 차트는 계속 사용할 수 있습니다.",
      };
    case "QUESTION_START":
      return {
        ...state,
        questionLoading: true,
        questionError: "",
        statusMessage: "질문에 답하는 중입니다...",
      };
    case "QUESTION_SUCCESS":
      return {
        ...state,
        questionLoading: false,
        questionError: "",
        questionHistory: [
          ...state.questionHistory,
          { question: action.question, answer: action.answer, evidence: action.evidence },
        ],
        statusMessage: "질문에 답했습니다.",
      };
    case "QUESTION_FAILURE":
      return {
        ...state,
        questionLoading: false,
        questionError: action.message,
        statusMessage: "질문에 답하지 못했습니다. 표, 통계, 차트는 계속 사용할 수 있습니다.",
      };
    default:
      return state;
  }
}
