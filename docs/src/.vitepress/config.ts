import { defineConfig } from "vitepress";
import { vitepressDemoPlugin } from "vitepress-demo-plugin/markdown";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// 读取 demo 共用的 const.ts 内容，注入到在线沙箱（StackBlitz/CodeSandbox）中，
// 因为插件只复制单个 demo 文件，不会解析 demo 内部的相对 import（如 ../const）。
const demoConst = fs.readFileSync(
  path.resolve(__dirname, "../../../examples/react-demo/src/const.ts"),
  "utf-8"
);

/**
 * @type {import('vitepress').UserConfig<import('vitepress').DefaultTheme.Config>}
 */
export default defineConfig({
  // GitHub Pages 项目站部署在 /canvas-table/ 子路径下
  base: "/canvas-table/",
  title: "CanvasTable",
  description: "高性能 Canvas 表格组件库 — 框架无关核心引擎 + React/Vue 适配层",

  // 站点语言
  lang: "zh-CN",

  // 主题配置
  themeConfig: {
    logo: "/logo.svg",
    nav: [
      { text: "指南", link: "/guide/getting-started" },
      { text: "React 组件", link: "/components/react/basic" },
      { text: "Vue 组件", link: "/components/vue/basic" },
    ],
    sidebar: {
      "/guide/": [
        {
          text: "指南",
          items: [
            { text: "快速开始", link: "/guide/getting-started" },
            { text: "架构原理", link: "/guide/architecture" },
            { text: "插件开发", link: "/guide/plugin-development" },
            { text: "主题定制", link: "/guide/theming" },
          ],
        },
      ],
      "/components/react/": [
        {
          text: "React 组件",
          items: [
            { text: "基础用法", link: "/components/react/basic" },
            { text: "可编辑", link: "/components/react/editable" },
            { text: "多级表头", link: "/components/react/group-header" },
            { text: "自定义表头", link: "/components/react/custom-header" },
            { text: "单元格合并", link: "/components/react/merge-cell" },
            { text: "树形表格", link: "/components/react/tree" },
            { text: "合计行", link: "/components/react/summary-row" },
            { text: "筛选功能", link: "/components/react/filter" },
            { text: "antd 筛选", link: "/components/react/antd-filter" },
            { text: "自定义渲染器", link: "/components/react/custom-renderer" },
            { text: "动态数据", link: "/components/react/dynamic-data" },
            { text: "性能压测", link: "/components/react/performance" },
            { text: "主题切换", link: "/components/react/theme" },
            // { text: "设计模式教学", link: "/components/react/design-patterns" },
          ],
        },
      ],
      "/components/vue/": [
        {
          text: "Vue 组件",
          items: [
            { text: "基础用法", link: "/components/vue/basic" },
            { text: "可编辑", link: "/components/vue/editable" },
            { text: "多级表头", link: "/components/vue/group-header" },
            { text: "自定义表头", link: "/components/vue/custom-header" },
            { text: "单元格合并", link: "/components/vue/merge-cell" },
            { text: "树形表格", link: "/components/vue/tree" },
            { text: "合计行", link: "/components/vue/summary-row" },
            { text: "筛选功能", link: "/components/vue/filter" },
            { text: "自定义渲染器", link: "/components/vue/custom-renderer" },
            { text: "动态数据", link: "/components/vue/dynamic-data" },
            { text: "性能压测", link: "/components/vue/performance" },
            { text: "主题切换", link: "/components/vue/theme" },
            // { text: "设计模式教学", link: "/components/vue/design-patterns" },
          ],
        },
      ],
    },
    footer: {
      message: "Released under the MIT License.",
      copyright: "Copyright © 2026 CanvasTable",
    },
  },

  // Markdown 配置：注册 demo 插件
  markdown: {
    config(md) {
      md.use(vitepressDemoPlugin, {
        // 开启在线沙箱跳转按钮（StackBlitz / CodeSandbox）
        stackblitz: {
          show: true,
          // 注入 demo 共用的 const.ts，解决沙箱里 ../const 找不到模块的问题
          templates: [{ scope: "global", files: { "const.ts": demoConst } }],
        },
        codesandbox: {
          show: true,
          templates: [{ scope: "global", files: { "const.ts": demoConst } }],
        },
      });
    },
  },

  // Vite 配置：处理 React demo 的 JSX/TSX + 别名
  vite: {
    plugins: [react() as any],
    resolve: {
      alias: {
        // 让文档能直接 import 到本地包源码（开发时热更新）
        "canvas-table-react": path.resolve(__dirname, "../../../packages/react/src/index.ts"),
        "canvas-table-vue": path.resolve(__dirname, "../../../packages/vue/src/index.ts"),
        "canvas-table-core": path.resolve(__dirname, "../../../packages/core/src/index.ts"),
      },
    },
    optimizeDeps: {
      // 预构建这些依赖，避免 demo 中重复打包
      include: ["react", "react-dom", "antd", "ant-design-vue", "vue"],
    },
  },
});
