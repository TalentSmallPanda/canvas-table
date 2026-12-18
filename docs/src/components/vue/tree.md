# Vue 树形表格

CanvasTable Vue 组件的树形表格能力。

## 树形表格

<demo vue="../../../../examples/vue-demo/src/comp/TreeDemo.vue" title="树形表格" description="支持树形展开/折叠，多级嵌套" />

## 快速上手

```vue
<script setup lang="ts">
import { CanvasTable } from "canvas-table-vue";
import type { ColumnNode } from "canvas-table-vue";

// 数据结构：通过 children 字段嵌套（字段名可用 treeConfig.childrenKey 自定义）
const treeData = [
  {
    id: 1,
    name: "技术部",
    headCount: 120,
    children: [
      { id: 11, name: "前端组", headCount: 30 },
      { id: 12, name: "后端组", headCount: 45 },
    ],
  },
];

const columns: ColumnNode<Department>[] = [
  {
    key: "name",
    title: "部门名称",
    width: 260,
    renderer: "tree", // ← 声明这一列是树形列
  },
  { key: "headCount", title: "人数", width: 80, align: "right" },
];
</script>

<template>
  <CanvasTable :columns="columns" :data="treeData" row-key="id" :height="450" />
</template>
```

## TreeConfig 配置

某列声明 `renderer: "tree"` 时**自动创建 TreePlugin**，无需手动传 `plugins`：

```vue
<template>
  <CanvasTable
    :columns="columns"
    :data="treeData"
    row-key="id"
    :tree-config="{
      childrenKey: 'children', // 子节点字段名，默认 'children'
      indentSize: 20, // 每层缩进像素，默认 20
      showLine: true, // 是否绘制连接线，默认 true
      dashedLine: false, // 连接线是否虚线，默认 false
    }"
  />
</template>
```

## 说明

- 点击树形列的展开图标切换展开/折叠，点击文字不触发
- 支持任意层级嵌套，每层自动缩进
- 树形列可以和多级表头（ColumnGroup）、筛选行组合使用（见上方 demo）
- 展开状态由内部 `expandedRowKeys` 管理，数据刷新后保持
