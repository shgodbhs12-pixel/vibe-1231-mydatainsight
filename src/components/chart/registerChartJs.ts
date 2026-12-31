import {
  ArcElement,
  BarElement,
  BubbleController,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  ScatterController,
  Tooltip,
} from "chart.js";

/** Chart.js가 막대·선·원·산점도·버블을 그릴 수 있도록 필요한 요소를 등록합니다. */
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  ScatterController,
  BubbleController,
  Tooltip,
  Legend,
);

ChartJS.defaults.font.family = 'Pretendard, "Malgun Gothic", system-ui, sans-serif';
ChartJS.defaults.color = "#24262d";
