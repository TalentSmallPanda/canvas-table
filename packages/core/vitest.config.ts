import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // 纯逻辑测试（插件/状态/命中检测），无需 DOM 环境
    environment: "node",
    include: ["src/**/__tests__/**/*.test.ts"],
  },
});
