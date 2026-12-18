# 快速开始

CanvasTable 是一个高性能 Canvas 表格组件库，采用**框架无关的核心引擎 + React/Vue 适配层**架构。

## 安装

### React

只需安装一个包，核心引擎 `canvas-table-core` 会作为依赖自动安装：

```bash
pnpm add canvas-table-react
```

### Vue

```bash
pnpm add canvas-table-vue
```

## 基础用法

### React

```tsx
import { CanvasTable, Column } from "canvas-table-react";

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

### Vue

```vue
<template>
  <CanvasTable :columns="columns" :data="data" row-key="id" :height="500" />
</template>

<script setup lang="ts">
import { CanvasTable, Column } from "canvas-table-vue";

const columns: Column<User>[] = [
  { key: "id", title: "ID", width: 80, sortable: true, fixed: "left" },
  { key: "name", title: "姓名", width: 150, sortable: true, editable: true },
];
</script>
```

## 核心特性

- **高性能**：Canvas 渲染 + 行列双向虚拟化
- **插件化**：排序 / 选中 / 编辑 / 列宽 / 拖拽 / 树形，按需组合
- **分层渲染**：内容层 + 覆盖层分离，按脏区域增量重绘
- **多级表头**：支持表头分组
- **单元格合并**：支持合并单元格
- **树形表格**：支持树形展开
- **合计行**：支持底部合计行
- **筛选**：支持筛选行

## 下一步

- 查看 [React 组件示例](/components/react/basic)
- 查看 [Vue 组件示例](/components/vue/basic)
