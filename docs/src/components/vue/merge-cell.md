# Vue 单元格合并

CanvasTable Vue 组件的单元格合并能力。

## 单元格合并

<demo vue="../../../../examples/vue-demo/src/comp/MergeCellDemo.vue" title="单元格合并" description="支持纵向/横向合并单元格" />

## 快速上手

```vue
<script setup lang="ts">
import { CanvasTable } from "canvas-table-vue";
import type { Column, MergeCell } from "canvas-table-vue";

const columns: Column<Employee>[] = [
  { key: "id", title: "ID", width: 70 },
  { key: "department", title: "部门", width: 120 }, // col = 1
  { key: "name", title: "姓名", width: 120 }, // col = 2
  { key: "position", title: "职位", width: 130 }, // col = 3
  { key: "salary", title: "薪资", width: 100 }, // col = 4
];

const mergedCells: MergeCell[] = [
  // 纵向合并：第 0 行起，部门列（col=1）合并 6 行
  { row: 0, col: 1, rowSpan: 6, colSpan: 1 },
  // 横向合并：第 2 行，职位 + 薪资（col=3）合并 2 列
  { row: 2, col: 3, rowSpan: 1, colSpan: 2 },
];
</script>

<template>
  <CanvasTable :columns="columns" :data="data" row-key="id" :height="450" :merged-cells="mergedCells" />
</template>
```

## MergeCell 字段

| 属性 | 类型 | 说明 |
|------|------|------|
| `row` | `number` | 起始行索引（基于**处理后的数据**，即排序/筛选/树形展开后的顺序） |
| `col` | `number` | 起始列索引（**叶子列**顺序，多级表头时按展开后的叶子列计） |
| `rowSpan` | `number` | 纵向合并的行数 |
| `colSpan` | `number` | 横向合并的列数 |

## 说明

- 被合并覆盖的单元格不绘制内容与边框，由起始格统一绘制
- 点击合并单元格时，命中测试会**归一化到起始格**（事件回调拿到的是起始格的 row/col）
- 合并区域支持纵向、横向及矩形块（rowSpan × colSpan 同时 > 1）
- 合并规则基于索引而非值，数据动态变化时需要业务方重新计算 `mergedCells`
