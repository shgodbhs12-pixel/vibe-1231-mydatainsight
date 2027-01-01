import { existsSync } from "node:fs";
import { unlink } from "node:fs/promises";
import * as esbuild from "esbuild";

/** Vercel에 올릴 GPT API 진입점입니다. */
const apiNames = ["analyze", "ask", "suggest", "recommend-charts"];

/**
 * Vercel은 api/*.ts를 거의 그대로 JS로만 바꿉니다.
 * package.json이 "type": "module"이면 Node ESM이 확장자 없는 상대 경로를 찾지 못합니다.
 * 그래서 서버 코드를 한 파일로 묶어 /api/*.js로 만듭니다.
 */
await esbuild.build({
  entryPoints: apiNames.map((name) => `api/${name}.ts`),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  outdir: "api",
  packages: "external",
  logLevel: "info",
});

// Vercel에서는 TypeScript 원본보다 묶인 JS를 함수로 쓰게 합니다.
if (process.env.VERCEL) {
  for (const name of apiNames) {
    const tsPath = `api/${name}.ts`;
    if (existsSync(tsPath)) {
      await unlink(tsPath);
    }
  }
}
