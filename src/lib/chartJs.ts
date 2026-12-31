import type { ChartData, ChartOptions } from "chart.js";
import { AGGREGATE_LABELS, type ChartConfig, type ChartPoint } from "./chart";

export const CHART_COLORS = ["#7c83d6", "#5ba88a", "#e0a36a", "#d98bb3", "#6aa4d8", "#c47d7d", "#8d8f99"];

const BAR_COLOR = "#7c83d6";
const LINE_COLOR = "#5ba88a";
const SCATTER_COLOR = "#e0a36a";
const BUBBLE_COLOR = "rgb(217 139 179 / 0.55)";
const BUBBLE_BORDER = "#d98bb3";

/** 집계된 점을 Chart.js 막대 차트 데이터로 바꿉니다. */
export function toBarChartData(config: ChartConfig, points: ChartPoint[]): ChartData<"bar"> {
  return {
    labels: points.map((point) => point.x),
    datasets: [
      {
        label: AGGREGATE_LABELS[config.aggregate],
        data: points.map((point) => point.y),
        backgroundColor: BAR_COLOR,
      },
    ],
  };
}

/** 집계된 점을 Chart.js 선 차트 데이터로 바꿉니다. */
export function toLineChartData(config: ChartConfig, points: ChartPoint[]): ChartData<"line"> {
  return {
    labels: points.map((point) => point.x),
    datasets: [
      {
        label: AGGREGATE_LABELS[config.aggregate],
        data: points.map((point) => point.y),
        borderColor: LINE_COLOR,
        backgroundColor: LINE_COLOR,
        tension: 0.3,
        fill: false,
      },
    ],
  };
}

/** 집계된 점을 Chart.js 원 차트 데이터로 바꿉니다. */
export function toPieChartData(config: ChartConfig, points: ChartPoint[]): ChartData<"pie"> {
  return {
    labels: points.map((point) => point.x),
    datasets: [
      {
        label: AGGREGATE_LABELS[config.aggregate],
        data: points.map((point) => point.y),
        backgroundColor: points.map((_, index) => CHART_COLORS[index % CHART_COLORS.length]),
      },
    ],
  };
}

/** 행별 숫자 쌍을 Chart.js 산점도 데이터로 바꿉니다. */
export function toScatterChartData(config: ChartConfig, points: ChartPoint[]): ChartData<"scatter"> {
  return {
    datasets: [
      {
        label: `${config.x} / ${config.y}`,
        data: points.map((point) => ({ x: Number(point.x), y: point.y })),
        backgroundColor: SCATTER_COLOR,
        pointRadius: 5,
      },
    ],
  };
}

/** 크기 값을 화면에서 보이는 원 반지름으로 바꿉니다. */
export function scaleBubbleRadius(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return 6;
  if (max <= min) return 12;
  return 6 + ((value - min) / (max - min)) * 18;
}

/** 행별 숫자 세 값을 Chart.js 버블 차트 데이터로 바꿉니다. */
export function toBubbleChartData(config: ChartConfig, points: ChartPoint[]): ChartData<"bubble"> {
  const sizes = points.map((point) => point.r ?? 0);
  const min = Math.min(...sizes);
  const max = Math.max(...sizes);

  return {
    datasets: [
      {
        label: `${config.x} / ${config.y} / ${config.r ?? "크기"}`,
        data: points.map((point) => ({
          x: Number(point.x),
          y: point.y,
          r: scaleBubbleRadius(point.r ?? 0, min, max),
        })),
        backgroundColor: BUBBLE_COLOR,
        borderColor: BUBBLE_BORDER,
      },
    ],
  };
}

const BASE_OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  resizeDelay: 80,
  plugins: {
    tooltip: {
      enabled: true,
      intersect: true,
      mode: "nearest" as const,
    },
    legend: {
      display: true,
      position: "top" as const,
    },
  },
} as const;

/** 막대·선 차트 옵션입니다. */
export function cartesianChartOptions(config: ChartConfig): ChartOptions<"bar"> {
  return {
    ...BASE_OPTIONS,
    plugins: {
      ...BASE_OPTIONS.plugins,
      legend: { display: true, position: "top" },
    },
    scales: {
      x: { title: { display: true, text: config.x } },
      y: {
        beginAtZero: true,
        title: { display: true, text: AGGREGATE_LABELS[config.aggregate] },
      },
    },
  };
}

/** 선 차트 옵션입니다. */
export function lineChartOptions(config: ChartConfig): ChartOptions<"line"> {
  return {
    ...BASE_OPTIONS,
    plugins: {
      ...BASE_OPTIONS.plugins,
      legend: { display: true, position: "top" },
    },
    scales: {
      x: { title: { display: true, text: config.x } },
      y: {
        beginAtZero: true,
        title: { display: true, text: AGGREGATE_LABELS[config.aggregate] },
      },
    },
  };
}

/** 원 차트 옵션입니다. */
export function pieChartOptions(): ChartOptions<"pie"> {
  return {
    ...BASE_OPTIONS,
    plugins: {
      ...BASE_OPTIONS.plugins,
      legend: { display: true, position: "top" },
    },
  };
}

/** 산점도 옵션입니다. */
export function scatterChartOptions(config: ChartConfig): ChartOptions<"scatter"> {
  return {
    ...BASE_OPTIONS,
    plugins: {
      ...BASE_OPTIONS.plugins,
      legend: { display: true, position: "top" },
    },
    scales: {
      x: { type: "linear", title: { display: true, text: config.x } },
      y: { type: "linear", title: { display: true, text: config.y } },
    },
  };
}

/** 버블 차트 옵션입니다. 툴팁에는 원래 크기 값을 보여 줍니다. */
export function bubbleChartOptions(config: ChartConfig, points: ChartPoint[]): ChartOptions<"bubble"> {
  return {
    ...BASE_OPTIONS,
    plugins: {
      legend: { display: true, position: "top" },
      tooltip: {
        enabled: true,
        callbacks: {
          label(context) {
            const point = points[context.dataIndex];
            if (!point) return "";
            return `${config.x} ${point.x}, ${config.y} ${point.y}, ${config.r ?? "크기"} ${point.r ?? ""}`;
          },
        },
      },
    },
    scales: {
      x: { type: "linear", title: { display: true, text: config.x } },
      y: { type: "linear", title: { display: true, text: config.y } },
    },
  };
}
