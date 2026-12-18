# Vue 多级表头

CanvasTable Vue 组件的多级表头（表头分组）能力。

## 多级表头

<demo vue="../../../../examples/vue-demo/src/comp/GroupHeaderDemo.vue" title="多级表头" description="支持表头分组，任意层级嵌套" />

## 快速上手

`columns` 中传入带 `children` 的分组节点即可开启多级表头，无需额外配置：

```vue
<script setup lang="ts">
import { CanvasTable } from "canvas-table-vue";
import type { ColumnNode } from "canvas-table-vue";

const columnNodes: ColumnNode<Employee>[] = [
  { key: "id", title: "ID", width: 70 }, // 普通列（叶子），自动纵向跨满表头
  {
    title: "基本信息", // 分组节点：只有 title，没有 key
    children: [
      { key: "name", title: "姓名", width: 120 },
      { key: "age", title: "年龄", width: 80 },
    ],
  },
  {
    title: "工作信息",
    children: [
      { key: "department", title: "部门", width: 120 },
      {
        title: "薪酬", // 支持任意层级嵌套
        children: [
          { key: "salary", title: "月薪", width: 100 },
          { key: "bonus", title: "奖金", width: 100 },
        ],
      },
    ],
  },
];
</script>

<template>
  <CanvasTable :columns="columnNodes" :data="data" row-key="id" :height="450" />
</template>
```

## ColumnGroup 字段

| 属性 | 类型 | 说明 |
|------|------|------|
| `title` | `string` | 分组标题 |
| `key` | `string?` | 分组标识（可选，仅用于标识） |
| `headerAlign` | `'left' \| 'center' \| 'right'` | 分组表头对齐 |
| `children` | `ColumnNode<T>[]` | 子列（Column 或嵌套 ColumnGroup） |

## 说明

- 判断规则：节点带 `children` 数组即为分组节点，否则为叶子列
- 表头高度根据**最大嵌套深度**自动计算（`headerHeight × depth`），无需手动指定
- 叶子列在层级不足时自动纵向跨行（rowSpan），分组列自动横向跨列（colSpan）
- 分组下的叶子列支持固定列（`fixed`）、排序、编辑等全部 Column 能力
- 列拖拽重排在多级表头下同样生效，拖拽后分组结构自动同步
