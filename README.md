# Canvas Table

[![npm version](https://img.shields.io/npm/v/canvas-table-react)](https://www.npmjs.com/package/canvas-table-react)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Docs](https://img.shields.io/badge/docs-latest-blue)](https://talentsmallpanda.github.io/canvas-table/)

高性能 Canvas 表格组件库，**框架无关的核心引擎** + React/Vue 适配层。

## 架构

```
┌─────────────────────────────────────────────────┐
│  使用方（React / Vue 项目）                      │
└──────────────┬──────────────────────────────────┘
               │
┌──────────────▼──────────────────────────────────┐
│  适配层（canvas-table-react / canvas-table-vue） │
│  - 薄封装：组件壳 + Hook/Composable              │
│  - 订阅 TableController 状态驱动渲染             │
│  - 提供框架相关的渲染器（编辑 input、筛选控件）  │
└──────────────┬──────────────────────────────────┘
               │
┌──────────────▼──────────────────────────────────┐
│  核心引擎（canvas-table-core，零框架依赖）       │
│  - TableController：数据同步 + 状态订阅          │
│  - TableDOM：命令式 DOM 装配（canvas/滚动/坐标） │
│  - core/：StateStore、EventBus、TableCore        │
│  - render/：RenderEngine、Viewport、Painters     │
│  - interaction/：MouseHandler、HitTest           │
│  - plugins/：排序、选中、编辑、列宽、拖拽、树形  │
│  - theme/：主题配置                              │
└─────────────────────────────────────────────────┘
```

**核心设计**：核心引擎完全框架无关（纯 TS，零框架依赖，仅依赖 `ts-toolkits` 工具库提供查询/排序能力），通过 `TableController`（数据同步 + 状态订阅）和 `TableDOM`（命令式 DOM 装配）暴露能力。React/Vue 适配层只需薄封装，用各自的响应式机制订阅状态即可。

## 包结构

```
canvas-table/
├── packages/
│   ├── core/       # canvas-table-core  框架无关核心引擎（零框架依赖）
│   ├── react/      # canvas-table-react React 适配层
│   └── vue/        # canvas-table-vue   Vue 适配层
├── examples/
│   ├── react-demo/ # React 演示项目
│   └── vue-demo/   # Vue 演示项目
├── docs/           # VitePress 文档站点
└── .changeset/     # 版本发布配置
```

## 快速开始

```bash
pnpm install
pnpm build
```

## 开发

```bash
# React 演示（http://localhost:7100）
pnpm dev:react

# Vue 演示（http://localhost:7200）
pnpm dev:vue

# 文档站点
pnpm dev:docs
```

## 文档与 Demo

- **文档站点**（VitePress，含 React/Vue 组件示例与使用指南）：https://talentsmallpanda.github.io/canvas-table/ （本地运行 `pnpm dev:docs` 后访问 http://localhost:5173/canvas-table/）
- **React Demo**：`pnpm dev:react` → http://localhost:7100
- **Vue Demo**：`pnpm dev:vue` → http://localhost:7200

## 使用（React）

只需安装一个包，核心引擎 `canvas-table-core` 会作为依赖自动安装：

```bash
pnpm add canvas-table-react
```

```tsx
import { CanvasTable, Column, TreePlugin } from "canvas-table-react";

const columns: Column<User>[] = [
  { key: "id", title: "ID", width: 80, sortable: true, fixed: "left" },
  { key: "name", title: "姓名", width: 150, sortable: true, editable: true },
];

<CanvasTable<User>
  columns={columns}
  data={data}
  rowKey="id"
  height={500}
  onSortChange={(key, dir) => {}}
  onCellEdit={(rowIndex, colKey, old, next) => {}}
/>;
```

> 说明：`canvas-table-react` 完整 re-export 了核心引擎的所有 API（插件、控制器、渲染引擎等），
> 因此从 `canvas-table-react` 一个包即可导入全部能力，无需单独安装 `canvas-table-core`。

## 发布

```bash
pnpm changeset        # 记录变更
pnpm changeset version # 更新版本 + changelog
pnpm -r publish       # 发布所有包到 npm（自动先构建）
```

## 待办

- [x] Vue 适配层实现（CanvasTable.vue + useTable.ts）
- [x] 筛选行渲染器抽象（FilterCellRenderer 接口，React/Vue 各有原生控件实现，支持自定义注册表覆盖）
- [x] 文档站点（VitePress，含组件示例与指南）
- [x] 单元测试（vitest 已配置，用例待补充）
