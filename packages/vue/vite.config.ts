// vite.config.ts
// Vue 适配层库模式构建配置。
// 用 Vite 库模式构建（原生支持 .vue SFC），产出 ESM + CJS + d.ts。

import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import dts from "vite-plugin-dts";
import { resolve } from "path";

export default defineConfig({
  plugins: [
    vue(),
    dts({
      include: ["src"],
      rollupTypes: true,
      tsconfigPath: "./tsconfig.json",
    }),
  ],
  build: {
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      name: "CanvasTableVue",
      formats: ["es", "cjs"],
      fileName: (format) => (format === "es" ? "index.js" : "index.cjs"),
    },
    rollupOptions: {
      // 外部化 vue 和 canvas-table-core，不打包进产物
      external: ["vue", "canvas-table-core"],
      output: {
        globals: {
          vue: "Vue",
          "canvas-table-core": "CanvasTableCore",
        },
      },
    },
    sourcemap: true,
  },
});
