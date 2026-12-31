import { useMemo, useRef, useState, type RefObject } from "react";
import { Bar, Bubble, Line, Pie, Scatter } from "react-chartjs-2";
import {
  AGGREGATE_LABELS,
  aggregateChart,
  CHART_TYPE_LABELS,
  chartPngFileName,
  recommendCharts,
  validateChart,
  type Aggregate,
  type ChartConfig,
  type ChartPoint,
  type ChartType,
} from "../../lib/chart";
import {
  bubbleChartOptions,
  cartesianChartOptions,
  lineChartOptions,
  pieChartOptions,
  scatterChartOptions,
  toBarChartData,
  toBubbleChartData,
  toLineChartData,
  toPieChartData,
  toScatterChartData,
} from "../../lib/chartJs";
import { buildAnalyzePayload } from "../../lib/payload";
import type { ColumnType } from "../../lib/profile";
import { requestRecommendedCharts } from "../../lib/recommendChartsClient";
import { useData } from "../../state/DataContext";
import { GptConsentBox } from "../gpt/GptConsentBox";
import styles from "./ChartPanel.module.css";
import "./registerChartJs";

type PreviewChart = {
  config: ChartConfig;
  points: ChartPoint[];
};

function numericColumns(columns: string[], types: Record<string, ColumnType>): string[] {
  return columns.filter((column) => types[column] === "number");
}

function defaultConfig(columns: string[], types: Record<string, ColumnType>): ChartConfig {
  const category = columns.find((column) => types[column] === "category" || types[column] === "date");
  const number = columns.find((column) => types[column] === "number");
  return {
    type: "bar",
    x: category ?? columns[0] ?? "",
    y: number ?? columns[1] ?? columns[0] ?? "",
    aggregate: "sum",
  };
}

function configForType(
  type: ChartType,
  current: ChartConfig,
  columns: string[],
  types: Record<string, ColumnType>,
): ChartConfig {
  const numbers = numericColumns(columns, types);
  if (type === "scatter" || type === "bubble") {
    return {
      type,
      x: numbers[0] ?? current.x,
      y: numbers[1] ?? numbers[0] ?? current.y,
      r: type === "bubble" ? (numbers[2] ?? numbers[0] ?? current.r) : undefined,
      aggregate: "none",
    };
  }
  const category = columns.find((column) => types[column] === "category" || types[column] === "date");
  return {
    type,
    x: category ?? current.x,
    y: numbers[0] ?? current.y,
    aggregate: current.aggregate === "none" ? "sum" : current.aggregate,
  };
}

function cardTitle(config: ChartConfig): string {
  if (config.type === "bubble") {
    return `${config.x} vs. ${config.y} · 크기 ${config.r ?? ""}`;
  }
  return `${config.x} vs. ${config.y}`;
}

function cardSubtitle(config: ChartConfig): string {
  const typeLabel = CHART_TYPE_LABELS[config.type];
  if (config.type === "bubble") {
    return `${typeLabel} - ${config.x} vs ${config.y} vs ${config.r ?? ""}`;
  }
  return `${typeLabel} - ${config.x} vs ${config.y}`;
}

function buildPreview(
  configs: ChartConfig[],
  rows: ReturnType<typeof useData>["state"]["rows"],
  columns: string[],
  types: Record<string, ColumnType>,
): PreviewChart[] {
  return configs.flatMap((config) => {
    const validation = validateChart(config, columns, types);
    if (!validation.ok) return [];
    const points = aggregateChart(rows, config, types);
    if (points.length === 0) return [];
    return [{ config, points }];
  });
}

export function ChartPanel() {
  const { state, dispatch } = useData();
  const columns = state.selectedColumns;
  const initial = useMemo(() => defaultConfig(columns, state.columnTypes), [columns, state.columnTypes]);
  const [draft, setDraft] = useState<ChartConfig>(initial);
  const [chart, setChart] = useState<{ config: ChartConfig; points: ChartPoint[] } | null>(null);
  const [error, setError] = useState("");
  const plotRef = useRef<HTMLDivElement>(null);
  const autoRecommendations = useMemo(
    () => recommendCharts(columns, state.columnTypes),
    [columns, state.columnTypes],
  );
  const payload = useMemo(
    () => buildAnalyzePayload(state.rows, state.selectedColumns, state.columnTypes),
    [state.rows, state.selectedColumns, state.columnTypes],
  );
  const autoGallery = useMemo(
    () =>
      buildPreview(
        autoRecommendations.map((item) => item.config),
        state.rows,
        columns,
        state.columnTypes,
      ),
    [autoRecommendations, columns, state.columnTypes, state.rows],
  );
  const gptGallery = useMemo(
    () => buildPreview(state.recommendedCharts, state.rows, columns, state.columnTypes),
    [columns, state.columnTypes, state.recommendedCharts, state.rows],
  );
  const previewCharts = gptGallery.length > 0 ? gptGallery : autoGallery;
  const previewTitle =
    gptGallery.length > 0
      ? `AI 추천 차트 (${gptGallery.length}개)`
      : `자동 추천 차트 (${autoGallery.length}개)`;

  async function loadRecommendedCharts() {
    if (state.recommendChartsLoading) return;
    if (!state.gptConsent) {
      dispatch({
        type: "RECOMMEND_CHARTS_FAILURE",
        message: "외부 AI로 선택한 데이터가 전송됩니다. 동의한 뒤 다시 눌러 주세요.",
      });
      return;
    }
    dispatch({ type: "RECOMMEND_CHARTS_START" });
    try {
      const charts = await requestRecommendedCharts(payload, columns, state.columnTypes);
      dispatch({ type: "RECOMMEND_CHARTS_SUCCESS", charts });
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : "추천 차트를 만들지 못했습니다.";
      dispatch({ type: "RECOMMEND_CHARTS_FAILURE", message });
    }
  }

  function updateDraft(partial: Partial<ChartConfig>) {
    setDraft((current) => ({ ...current, ...partial }));
    setError("");
  }

  function generate(next = draft) {
    const validation = validateChart(next, columns, state.columnTypes);
    if (!validation.ok) {
      setChart(null);
      setError(validation.reason);
      return;
    }
    const points = aggregateChart(state.rows, next, state.columnTypes);
    if (points.length === 0) {
      setChart(null);
      setError("그릴 데이터가 없습니다. 결측이 아닌 값이 있는지 확인해 주세요.");
      return;
    }
    setError("");
    setChart({ config: next, points });
  }

  function downloadPng() {
    const canvas = plotRef.current?.querySelector("canvas");
    if (!canvas || !chart) {
      setError("저장할 차트가 없습니다. 먼저 차트를 생성해 주세요.");
      return;
    }
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = chartPngFileName(chart.config);
    link.click();
  }

  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <div>
          <h2>차트 생성</h2>
          <p>추천 차트는 항목별로 미리 그려 두고, 숫자는 브라우저에서 계산합니다.</p>
        </div>
      </div>

      <GptConsentBox
        title="GPT 추천 차트"
        helper="동의 후 GPT 분석을 누르면 AI 추천 차트 3~6개를 항목별 카드로 보여 줍니다."
        loading={state.recommendChartsLoading}
        loadingText="GPT가 이 데이터에 맞는 추천 차트를 만들고 있습니다. 버튼을 다시 누르지 마세요."
        error={state.recommendChartsError}
        onAnalyze={() => void loadRecommendedCharts()}
      />

      <section className={styles.gallery}>
        <h3 className={styles.galleryTitle}>
          <span aria-hidden="true">👑</span>
          {previewTitle}
        </h3>
        {previewCharts.length > 0 ? (
          <div className={styles.galleryGrid}>
            {previewCharts.map((item) => (
              <article
                key={`${item.config.type}-${item.config.x}-${item.config.y}-${item.config.r ?? ""}-${item.config.aggregate}`}
                className={styles.galleryCard}
              >
                <h4>{cardTitle(item.config)}</h4>
                <p>{cardSubtitle(item.config)}</p>
                <ChartView config={item.config} points={item.points} compact />
              </article>
            ))}
          </div>
        ) : (
          <p className={styles.hint}>미리 보여 줄 차트가 없습니다. 숫자·범주·날짜 열을 선택해 주세요.</p>
        )}
      </section>

      <div className={styles.controls}>
        <label>
          유형
          <select
            value={draft.type}
            onChange={(event) =>
              setDraft(configForType(event.target.value as ChartType, draft, columns, state.columnTypes))
            }
          >
            {(Object.keys(CHART_TYPE_LABELS) as ChartType[]).map((type) => (
              <option key={type} value={type}>
                {CHART_TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </label>
        <label>
          X축
          <select value={draft.x} onChange={(event) => updateDraft({ x: event.target.value })}>
            {columns.map((column) => (
              <option key={column} value={column}>
                {column}
              </option>
            ))}
          </select>
        </label>
        <label>
          Y축
          <select value={draft.y} onChange={(event) => updateDraft({ y: event.target.value })}>
            {columns.map((column) => (
              <option key={column} value={column}>
                {column}
              </option>
            ))}
          </select>
        </label>
        {draft.type === "bubble" && (
          <label>
            크기
            <select
              value={draft.r ?? ""}
              onChange={(event) => updateDraft({ r: event.target.value })}
            >
              {columns.map((column) => (
                <option key={column} value={column}>
                  {column}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          집계
          <select
            value={draft.aggregate}
            onChange={(event) => updateDraft({ aggregate: event.target.value as Aggregate })}
          >
            {(Object.keys(AGGREGATE_LABELS) as Aggregate[]).map((aggregate) => (
              <option key={aggregate} value={aggregate}>
                {AGGREGATE_LABELS[aggregate]}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className={styles.generate} onClick={() => generate()}>
          차트 생성
        </button>
        <button
          type="button"
          className={styles.download}
          onClick={downloadPng}
          disabled={!chart}
        >
          PNG 다운로드
        </button>
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div className={styles.canvas}>
        {chart ? (
          <ChartView config={chart.config} points={chart.points} plotRef={plotRef} />
        ) : (
          <p className={styles.empty}>직접 고른 차트는 차트 생성 버튼을 누르면 여기에 표시됩니다.</p>
        )}
      </div>
    </section>
  );
}

function ChartView({
  config,
  points,
  plotRef,
  compact = false,
}: {
  config: ChartConfig;
  points: ChartPoint[];
  plotRef?: RefObject<HTMLDivElement | null>;
  compact?: boolean;
}) {
  const title =
    config.type === "scatter"
      ? `${config.x} · ${config.y}`
      : config.type === "bubble"
        ? `${config.x} · ${config.y} · 크기 ${config.r ?? ""}`
        : `${config.x} · ${config.y} (${AGGREGATE_LABELS[config.aggregate]})`;

  return (
    <div className={compact ? styles.chartCompact : styles.chart}>
      {!compact && (
        <h3>
          {CHART_TYPE_LABELS[config.type]} · {title}
        </h3>
      )}
      <div className={compact ? styles.plotCompact : styles.plot} ref={plotRef}>
        {config.type === "bar" ? (
          <Bar data={toBarChartData(config, points)} options={cartesianChartOptions(config)} />
        ) : config.type === "line" ? (
          <Line data={toLineChartData(config, points)} options={lineChartOptions(config)} />
        ) : config.type === "pie" ? (
          <Pie data={toPieChartData(config, points)} options={pieChartOptions()} />
        ) : config.type === "scatter" ? (
          <Scatter data={toScatterChartData(config, points)} options={scatterChartOptions(config)} />
        ) : (
          <Bubble data={toBubbleChartData(config, points)} options={bubbleChartOptions(config, points)} />
        )}
      </div>
    </div>
  );
}
