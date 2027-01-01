import { handleRecommendChartsRequest } from "../src/server/recommendChartsCore.js";

/** 추천 차트 생성은 최대 60초까지 기다립니다. */
export const maxDuration = 60;

/** Vercel 서버리스 함수. API 키는 이 서버 코드에서만 사용합니다. */
export default {
  fetch(request: Request) {
    return handleRecommendChartsRequest(request);
  },
};
