import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AGGREGATE_LABELS,
  aggregateChart,
  CHART_TYPE_LABELS,
  validateChart,
  type Aggregate,
  type ChartConfig,
  type ChartPoint,
  type ChartType,
} from "../../lib/chart";
import type { ColumnType } from "../../lib/profile";
import { useData } from "../../state/DataContext";
import styles from "./ChartPanel.module.css";

const COLORS = ["#7c83d6", "#5ba88a", "#e0a36a", "#d98bb3", "#6aa4d8", "#c47d7d", "#8d8f99"];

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

export function ChartPanel() {
  const { state } = useData();
  const columns = state.selectedColumns;
  const initial = useMemo(() => defaultConfig(columns, state.columnTypes), [columns, state.columnTypes]);
  const [draft, setDraft] = useState<ChartConfig>(initial);
  const [chart, setChart] = useState<{ config: ChartConfig; points: ChartPoint[] } | null>(null);
  const [error, setError] = useState("");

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

  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <div>
          <h2>차트</h2>
          <p>집계는 브라우저에서 계산한 뒤 그래프를 그립니다.</p>
        </div>
      </div>

      <div className={styles.controls}>
        <label>
          유형
          <select
            value={draft.type}
            onChange={(event) => updateDraft({ type: event.target.value as ChartType })}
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
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <aside className={styles.recommend}>
        <strong>GPT 추천 차트</strong>
        {state.insight?.charts.length ? (
          <div className={styles.recommendList}>
            {state.insight.charts.map((item) => (
              <button
                key={`${item.type}-${item.x}-${item.y}-${item.aggregate}`}
                type="button"
                className={styles.recommendButton}
                onClick={() => {
                  setDraft(item);
                  generate(item);
                }}
              >
                {CHART_TYPE_LABELS[item.type]} · {item.x} / {item.y} · {AGGREGATE_LABELS[item.aggregate]}
              </button>
            ))}
          </div>
        ) : (
          <p>요약 탭에서 GPT 분석을 하면, 검증된 추천 차트가 여기에 표시됩니다.</p>
        )}
      </aside>

      <div className={styles.canvas}>
        {chart ? (
          <ChartView config={chart.config} points={chart.points} />
        ) : (
          <p className={styles.empty}>차트 생성 버튼을 누르면 여기에 그래프가 표시됩니다.</p>
        )}
      </div>
    </section>
  );
}

function ChartView({ config, points }: { config: ChartConfig; points: ChartPoint[] }) {
  const title = `${config.x} · ${config.y} (${AGGREGATE_LABELS[config.aggregate]})`;
  const scatterData = points.map((point) => ({ x: Number(point.x), y: point.y }));

  return (
    <div className={styles.chart}>
      <h3>{title}</h3>
      <ResponsiveContainer width="100%" height={360}>
        {config.type === "bar" ? (
          <BarChart data={points}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="x" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="y" name={AGGREGATE_LABELS[config.aggregate]} fill="#7c83d6" />
          </BarChart>
        ) : config.type === "line" ? (
          <LineChart data={points}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="x" />
            <YAxis />
            <Tooltip />
            <Line type="monotone" dataKey="y" name={AGGREGATE_LABELS[config.aggregate]} stroke="#5ba88a" strokeWidth={2} />
          </LineChart>
        ) : config.type === "pie" ? (
          <PieChart>
            <Tooltip />
            <Legend />
            <Pie data={points} dataKey="y" nameKey="x" outerRadius={120} label>
              {points.map((point, index) => (
                <Cell key={point.x} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
          </PieChart>
        ) : (
          <ScatterChart>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="x" name={config.x} type="number" />
            <YAxis dataKey="y" name={config.y} type="number" />
            <Tooltip />
            <Scatter data={scatterData} fill="#e0a36a" />
          </ScatterChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
