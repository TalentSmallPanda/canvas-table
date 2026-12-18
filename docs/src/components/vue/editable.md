# Vue 可编辑

CanvasTable Vue 组件的单元格编辑能力。

## 可编辑表格

<demo vue="../../../../examples/vue-demo/src/comp/EditableDemo.vue" title="可编辑表格" description="双击单元格进入编辑态，Enter 提交 / Escape 取消" />

## 快速上手

```vue
<script setup lang="ts">
import { ref } from "vue";
import { CanvasTable } from "canvas-table-vue";
import type { Column } from "canvas-table-vue";

const data = ref(generateEmployees(100));

const columns: Column<Employee>[] = [
  { key: "id", title: "ID", width: 70, editable: false }, // ID 列不可编辑
  { key: "name", title: "姓名", width: 120, editable: true },
  { key: "salary", title: "薪资", width: 100, editable: true },
];

function handleCellEdit(rowIndex: number, colKey: string, oldValue: any, newValue: string) {
  // 编辑提交后同步回数据源
  data.value = data.value.map((row, i) => (i === rowIndex ? { ...row, [colKey]: newValue } : row));
}
</script>

<template>
  <CanvasTable :columns="columns" :data="data" row-key="id" :height="400" @cell-edit="handleCellEdit" />
</template>
```

## 交互细节

| 操作 | 行为 |
|------|------|
| **双击**可编辑单元格 | 进入编辑态（原生 input 浮层，带主题色边框） |
| `Enter` | 提交编辑，触发 `@cell-edit` |
| `Escape` | 取消编辑，恢复原值 |
| 点击其他区域 | 失焦自动提交 |
| `Tab` | 提交当前格并切换到下一格 |
| 方向键 | 在单元格间导航（编辑态外） |

## 说明

- 通过 `Column.editable: true` 逐列开启编辑
- 编辑态使用原生 input（背景/文字色跟随主题），不依赖任何 UI 库
- `@cell-edit` 只在**值真正变化**时触发提交回调
- 编辑值是字符串，数字列需要业务方自行转换类型
