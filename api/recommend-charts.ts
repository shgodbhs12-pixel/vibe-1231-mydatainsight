import { handleRecommendChartsRequest } from "../src/server/recommendChartsCore";

/** Vercel 서버리스 함수. API 키는 이 서버 코드에서만 사용합니다. */
export default function handler(request: Request) {
  return handleRecommendChartsRequest(request);
}
