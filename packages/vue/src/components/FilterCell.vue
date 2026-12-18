<!--
  components/FilterCell.vue
  单个筛选单元格：根据优先级选择渲染器。
  1. 逐列自定义 column.filterRenderer（最高优先级）
  2. 用户全局覆盖 filterRenderers[type]
  3. 默认原生控件 DEFAULT_FILTER_RENDERERS[type]
-->
<script setup lang="ts">
import type { Column, FilterCellProps } from "canvas-table-core";
import { DEFAULT_FILTER_RENDERERS, FilterCellRenderer, FilterType } from "./filterRenderers";

const props = defineProps<{
  column: Column<any>;
  value: any;
  filterRenderers?: Partial<Record<FilterType, FilterCellRenderer<any>>>;
}>();

const emit = defineEmits<{
  (e: "change", value: any): void;
}>();

// 用渲染函数返回控件节点
function renderCell() {
  const col = props.column;
  const filterType = (col.filterType || "text") as FilterType;
  const onChange = (value: any) => emit("change", value);
  const cellProps: FilterCellProps<any> = { column: col, value: props.value, onChange };

  // 1. 逐列自定义（最高优先级）
  if (col.filterRenderer) {
    return col.filterRenderer(cellProps) as any;
  }

  // 2. 用户全局覆盖
  const userRenderer = props.filterRenderers?.[filterType];
  if (userRenderer) {
    return userRenderer(cellProps) as any;
  }

  // 3. 默认原生控件
  const DefaultRenderer = DEFAULT_FILTER_RENDERERS[filterType];
  return DefaultRenderer(cellProps) as any;
}
</script>

<template>
  <component :is="() => renderCell()" />
</template>
