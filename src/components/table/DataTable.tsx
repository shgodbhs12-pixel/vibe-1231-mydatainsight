import { useMemo, useRef, type CSSProperties } from "react";
import {
  createSortedRowModel,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { CsvRow } from "../../lib/parse";
import { useData } from "../../state/DataContext";
import styles from "./DataTable.module.css";

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
});

/** 숫자처럼 보이는 값은 숫자로, 나머지는 한글 순서로 정렬합니다. */
function compareCsvValues(leftValue: unknown, rightValue: unknown) {
  const left = String(leftValue ?? "").trim();
  const right = String(rightValue ?? "").trim();
  const leftNumber = Number(left.replace(/,/g, ""));
  const rightNumber = Number(right.replace(/,/g, ""));
  const leftIsNumber = left !== "" && Number.isFinite(leftNumber);
  const rightIsNumber = right !== "" && Number.isFinite(rightNumber);

  if (leftIsNumber && rightIsNumber) {
    return leftNumber - rightNumber;
  }
  return left.localeCompare(right, "ko");
}

export function DataTable() {
  const { state, dispatch } = useData();
  const parentRef = useRef<HTMLDivElement>(null);
  const visibleColumns = state.selectedColumns;

  const filteredRows = useMemo(() => {
    const keyword = state.search.trim().toLowerCase();
    if (!keyword) return state.rows;
    return state.rows.filter((row) =>
      visibleColumns.some((column) => row[column]?.toLowerCase().includes(keyword)),
    );
  }, [state.rows, state.search, visibleColumns]);

  const columns = useMemo(
    () =>
      visibleColumns.map((column) => ({
        accessorKey: column,
        header: column,
        sortFn: (
          rowA: { getValue: (id: string) => unknown },
          rowB: { getValue: (id: string) => unknown },
          columnId: string,
        ) => compareCsvValues(rowA.getValue(columnId), rowB.getValue(columnId)),
      })),
    [visibleColumns],
  );

  const table = useTable({
    features,
    data: filteredRows as CsvRow[],
    columns,
  });

  const tableRows = table.getRowModel().rows;
  const virtualizer = useVirtualizer({
    count: tableRows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 40,
    overscan: 12,
  });

  return (
    <section className={styles.panel}>
      <div className={styles.toolbar}>
        <label className={styles.searchLabel}>
          검색
          <input
            className={styles.search}
            value={state.search}
            onChange={(event) => dispatch({ type: "SET_SEARCH", search: event.target.value })}
            placeholder="검색어 입력"
          />
        </label>
        <p className={styles.meta}>
          {state.fileName} · {filteredRows.length.toLocaleString("ko-KR")}행 · {visibleColumns.length}열
          {state.encoding ? ` · ${state.encoding.toUpperCase()}` : ""}
        </p>
      </div>

      <fieldset className={styles.columns}>
        <legend>분석할 열 선택</legend>
        {state.columns.map((column) => (
          <label key={column} className={styles.check}>
            <input
              type="checkbox"
              checked={state.selectedColumns.includes(column)}
              onChange={() => dispatch({ type: "TOGGLE_COLUMN", column })}
            />
            {column}
          </label>
        ))}
      </fieldset>

      {state.issues.length > 0 && (
        <div className={styles.issues} role="status">
          <strong>읽으면서 확인이 필요한 행</strong>
          <ul>
            {state.issues.slice(0, 8).map((issue, index) => (
              <li key={`${issue.row ?? "file"}-${index}`}>
                {issue.row ? `${issue.row}행: ` : ""}
                {issue.message} {issue.solution}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div
        className={styles.tableWrap}
        ref={parentRef}
        style={{ "--column-count": Math.max(visibleColumns.length, 1) } as CSSProperties}
      >
        <table className={styles.table}>
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  return (
                    <th key={header.id}>
                      <button
                        type="button"
                        className={styles.sortButton}
                        title={String(header.column.id)}
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                        {sorted === "asc" ? " ↑" : sorted === "desc" ? " ↓" : ""}
                      </button>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody style={{ height: `${virtualizer.getTotalSize()}px` }}>
            {virtualizer.getVirtualItems().map((virtualRow) => {
              const row = tableRows[virtualRow.index];
              return (
                <tr
                  key={row.id}
                  className={styles.virtualRow}
                  style={{ transform: `translateY(${virtualRow.start}px)` }}
                >
                  {row.getAllCells().map((cell) => (
                    <td key={cell.id}>
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        {tableRows.length === 0 && <p className={styles.empty}>검색 결과가 없습니다.</p>}
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.analyzeButton}
          onClick={() => dispatch({ type: "START_ANALYSIS" })}
        >
          분석 시작
        </button>
      </div>
    </section>
  );
}
