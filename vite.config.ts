import type { IncomingMessage, ServerResponse } from "node:http";
import { loadEnv } from "vite";
import { defineConfig, type Plugin } from "vitest/config";
import react from "@vitejs/plugin-react";
import { handleAnalyzeRequest } from "./src/server/analyzeCore";
import { handleAskRequest } from "./src/server/askCore";
import { handleRecommendChartsRequest } from "./src/server/recommendChartsCore";
import { handleSuggestRequest } from "./src/server/suggestCore";

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

/** 로컬 개발 중에도 /api/analyze를 같은 서버 로직으로 처리합니다. */
function analyzeApiPlugin(): Plugin {
  return {
    name: "analyze-api",
    configureServer(server) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const path = req.url?.split("?")[0];
        if (
          path !== "/api/analyze" &&
          path !== "/api/ask" &&
          path !== "/api/suggest" &&
          path !== "/api/recommend-charts"
        ) {
          next();
          return;
        }
        const body = req.method === "POST" ? await readBody(req) : "";
        const request = new Request(`http://localhost${path}`, {
          method: req.method,
          headers: {
            "content-type": "application/json",
            "x-forwarded-for": req.socket.remoteAddress ?? "local",
          },
          body: req.method === "POST" ? body : undefined,
        });
        const response =
          path === "/api/ask"
            ? await handleAskRequest(request)
            : path === "/api/suggest"
              ? await handleSuggestRequest(request)
              : path === "/api/recommend-charts"
                ? await handleRecommendChartsRequest(request)
                : await handleAnalyzeRequest(request);
        res.statusCode = response.status;
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(await response.text());
      });
    },
  };
}

// Vite와 Vitest 공통 설정
export default defineConfig(({ mode }) => {
  // 서버 미들웨어에서만 사용합니다. 클라이언트 번들에는 넣지 않습니다.
  const env = loadEnv(mode, process.cwd(), "");
  if (env.OPENAI_API_KEY) process.env.OPENAI_API_KEY = env.OPENAI_API_KEY;
  if (env.OPENAI_MODEL) process.env.OPENAI_MODEL = env.OPENAI_MODEL;

  return {
    plugins: [react(), analyzeApiPlugin()],
    test: {
      environment: "node",
      include: ["src/**/*.test.ts"],
    },
  };
});
