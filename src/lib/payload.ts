import type { CsvRow } from "./parse";
import { profileDataset, type ColumnTypes, type DatasetProfile } from "./profile";

export type PayloadColumn = {
  name: string;
  type: string;
  missing: number;
  unique: number;
  mean?: number;
  min?: number;
  max?: number;
  top?: Array<[string, number]>;
};

export type AnalyzePayload = {
  rowCount: number;
  columnCount: number;
  missingRate: number;
  duplicateRows: number;
  columns: PayloadColumn[];
  sampleRows: Array<Record<string, string>>;
};

const SENSITIVE_NAME = /(이름|성명|고객명|name|fullname|이메일|email|e-mail|전화|휴대폰|핸드폰|연락처|phone|mobile|tel)/i;
const EMAIL_VALUE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_VALUE = /(?:\+?\d[\d\s().-]{7,}\d)/;

export function isSensitiveColumn(name: string): boolean {
  return SENSITIVE_NAME.test(name);
}

/** 값 안의 이메일·전화번호도 가립니다. */
export function maskValue(value: string): string {
  if (EMAIL_VALUE.test(value)) return "[이메일]";
  const digits = value.replace(/\D/g, "");
  if (PHONE_VALUE.test(value) && digits.length >= 9) return "[전화번호]";
  return value;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function toPayloadColumn(column: DatasetProfile["columns"][number]): PayloadColumn {
  const payload: PayloadColumn = {
    name: column.name,
    type: column.type,
    missing: column.missing,
    unique: column.unique,
  };

  if (column.numeric) {
    payload.mean = round(column.numeric.mean);
    payload.min = round(column.numeric.min);
    payload.max = round(column.numeric.max);
  }

  if (!isSensitiveColumn(column.name) && column.topValues.length > 0) {
    payload.top = column.topValues.map(([value, count]) => [maskValue(value), count]);
  }

  return payload;
}

export const MAX_GPT_ROWS = 50_000;

/** GPT에는 선택 열의 통계와 전체 행을 보냅니다. 이름·이메일·전화 열은 빼고, 값 속 개인정보도 가립니다. */
export function buildAnalyzePayload(
  rows: CsvRow[],
  columns: string[],
  types: ColumnTypes,
): AnalyzePayload {
  const profile = profileDataset(rows, columns, types);
  const sampleRows = rows.map((row) => {
    const sample: Record<string, string> = {};
    for (const column of columns) {
      if (isSensitiveColumn(column)) continue;
      sample[column] = maskValue(row[column] ?? "");
    }
    return sample;
  });

  return {
    rowCount: profile.rowCount,
    columnCount: profile.columnCount,
    missingRate: round(profile.missingRate),
    duplicateRows: profile.duplicateRows,
    columns: profile.columns.map(toPayloadColumn),
    sampleRows,
  };
}
