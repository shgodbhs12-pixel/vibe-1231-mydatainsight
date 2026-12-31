import Papa from "papaparse";
import { MAX_FILE_BYTES, MAX_ROWS } from "./limits";

export type CsvRow = Record<string, string>;

export type ParseIssue = {
  row: number | null;
  message: string;
  solution: string;
};

export type DecodeResult = {
  text: string;
  encoding: "utf-8" | "euc-kr";
};

export type ParseSuccess = {
  ok: true;
  encoding: "utf-8" | "euc-kr";
  columns: string[];
  rows: CsvRow[];
  issues: ParseIssue[];
};

export type ParseFailure = {
  ok: false;
  issues: ParseIssue[];
};

export type ParseResult = ParseSuccess | ParseFailure;

/** 파일 크기와 확장자를 먼저 검사합니다. */
export function validateCsvFile(file: { name: string; size: number }): ParseIssue | null {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith(".csv")) {
    return {
      row: null,
      message: "CSV 파일만 올릴 수 있습니다.",
      solution: "확장자가 .csv인 파일 1개를 선택해 주세요. 엑셀(.xlsx)은 지원하지 않습니다.",
    };
  }
  if (file.size > MAX_FILE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      row: null,
      message: `파일이 ${sizeMb}MB입니다. 최대 10MB까지 올릴 수 있습니다.`,
      solution: "행을 줄이거나 필요한 열만 남긴 뒤 다시 저장해 주세요.",
    };
  }
  if (file.size === 0) {
    return {
      row: null,
      message: "빈 파일입니다.",
      solution: "헤더와 데이터가 들어 있는 CSV를 올려 주세요.",
    };
  }
  return null;
}

/**
 * UTF-8로 읽고, 실패하면 EUC-KR(CP949)로 읽습니다.
 * 한글 윈도우 엑셀 CSV는 EUC-KR인 경우가 많습니다.
 */
export function decodeCsvBuffer(buffer: ArrayBuffer): DecodeResult {
  const bytes = new Uint8Array(buffer);

  try {
    const utf8 = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { text: stripBom(utf8), encoding: "utf-8" };
  } catch {
    try {
      const eucKr = new TextDecoder("euc-kr", { fatal: true }).decode(bytes);
      return { text: stripBom(eucKr), encoding: "euc-kr" };
    } catch {
      // fatal 디코딩이 모두 실패하면 EUC-KR로 최대한 읽습니다.
      const fallback = new TextDecoder("euc-kr").decode(bytes);
      return { text: stripBom(fallback), encoding: "euc-kr" };
    }
  }
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function papaMessage(code: string, fallback: string): { message: string; solution: string } {
  switch (code) {
    case "TooFewFields":
      return {
        message: "열 개수가 헤더보다 적습니다.",
        solution: "해당 행의 쉼표 개수를 확인하고, 빈 칸도 쉼표로 구분해 주세요.",
      };
    case "TooManyFields":
      return {
        message: "열 개수가 헤더보다 많습니다.",
        solution: "값 안에 쉼표가 있으면 큰따옴표로 감싸 주세요. 예: \"서울, 강남\"",
      };
    case "UndetectableDelimiter":
      return {
        message: "구분자를 찾지 못했습니다.",
        solution: "쉼표(,)로 구분된 CSV인지 확인해 주세요.",
      };
    case "InvalidQuotes":
      return {
        message: "따옴표 짝이 맞지 않습니다.",
        solution: "열린 따옴표와 닫힌 따옴표가 맞는지 해당 행을 확인해 주세요.",
      };
    default:
      return {
        message: fallback ? `CSV를 해석하지 못했습니다. (${fallback})` : "CSV를 해석하지 못했습니다.",
        solution: "첫 줄이 열 이름인지, 쉼표로 구분되어 있는지 확인해 주세요.",
      };
  }
}

/** CSV 문자열을 표 데이터로 바꿉니다. Web Worker와 테스트에서 함께 사용합니다. */
export function parseCsvText(text: string, encoding: "utf-8" | "euc-kr"): ParseResult {
  if (!text.trim()) {
    return {
      ok: false,
      issues: [
        {
          row: null,
          message: "CSV 내용이 비어 있습니다.",
          solution: "첫 줄에 열 이름, 그 아래에 데이터 행을 넣어 주세요.",
        },
      ],
    };
  }

  const parsed = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    delimiter: ",",
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.trim(),
  });

  const issues: ParseIssue[] = parsed.errors
    .filter((error) => error.code !== "UndetectableDelimiter")
    .map((error) => {
      const mapped = papaMessage(error.code, error.message);
      // PapaParse의 row는 데이터 행 기준(0부터)이라, 화면에는 헤더를 포함한 줄 번호로 보여 줍니다.
      const rowNumber = typeof error.row === "number" ? error.row + 2 : null;
      return {
        row: rowNumber,
        message: mapped.message,
        solution: mapped.solution,
      };
    });

  const columns = (parsed.meta.fields ?? []).map((field) => field.trim()).filter(Boolean);
  if (columns.length === 0) {
    return {
      ok: false,
      issues: [
        {
          row: 1,
          message: "열 이름(헤더)을 찾지 못했습니다.",
          solution: "CSV 첫 줄에 날짜, 지역, 매출처럼 열 이름을 넣어 주세요.",
        },
        ...issues,
      ],
    };
  }

  const rows: CsvRow[] = parsed.data.map((raw) => {
    const row: CsvRow = {};
    for (const column of columns) {
      const value = raw[column];
      row[column] = value == null ? "" : String(value);
    }
    return row;
  });

  if (rows.length === 0) {
    return {
      ok: false,
      issues: [
        {
          row: null,
          message: "데이터 행이 없습니다.",
          solution: "헤더 아래에 최소 1행 이상의 데이터를 넣어 주세요.",
        },
        ...issues,
      ],
    };
  }

  if (rows.length > MAX_ROWS) {
    return {
      ok: false,
      issues: [
        {
          row: null,
          message: `행이 ${rows.length.toLocaleString("ko-KR")}개입니다. 최대 ${MAX_ROWS.toLocaleString("ko-KR")}행까지 분석할 수 있습니다.`,
          solution: "행을 5만 개 이하로 줄인 뒤 다시 올려 주세요.",
        },
      ],
    };
  }

  // 일부 행 오류가 있어도 읽을 수 있는 데이터는 보여 주고, 문제는 따로 안내합니다.
  return { ok: true, encoding, columns, rows, issues };
}

/** 버퍼 디코딩부터 파싱까지 한 번에 처리합니다. */
export function parseCsvBuffer(buffer: ArrayBuffer): ParseResult {
  const decoded = decodeCsvBuffer(buffer);
  return parseCsvText(decoded.text, decoded.encoding);
}
