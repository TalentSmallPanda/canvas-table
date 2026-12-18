<!--
  components/FilterRow.vue
  Vue 适配层筛选行组件。
  用原生 DOM 渲染筛选控件（零 UI 依赖），支持通过 filterRenderers 全局替换控件类型，
  或通过 column.filterRenderer 逐列自定义。

  布局：拆分为左固定 / 中间滚动 / 右固定三部分。
  中间滚动部分用 transform: translateX(-scrollLeft) 跟随水平滚动。
-->
<script setup lang="ts">
import { computed } from "vue";
import type { Column } from "canvas-table-core";
import FilterCell from "./FilterCell.vue";
import { FilterCellRenderer, FilterType } from "./filterRenderers";

const props = defineProps<{
  columns: Column<any>[];
  filters: Record<string, any>;
  /** 用户自定义控件注册表（覆盖默认原生控件） */
  filterRenderers?: Partial<Record<FilterType, FilterCellRenderer<any>>>;
  onFilterChange: (key: string, value: any) => void;
}>();

// 计算固定列宽度
const leftFixedColumns = computed(() => props.columns.filter((col) => col.fixed === "left"));
const rightFixedColumns = computed(() => props.columns.filter((col) => col.fixed === "right"));
const middleColumns = computed(() => props.columns.filter((col) => !col.fixed));
const leftFixedWidth = computed(() => leftFixedColumns.value.reduce((sum, col) => sum + col.width, 0));
const rightFixedWidth = computed(() => rightFixedColumns.value.reduce((sum, col) => sum + col.width, 0));
const middleColumnsWidth = computed(() => middleColumns.value.reduce((sum, col) => sum + col.width, 0));

/** 单元格容器统一样式 */
const cellStyle = (width: number): Record<string, string | number> => ({
  width: `${width}px`,
  minWidth: `${width}px`,
  maxWidth: `${width}px`,
  padding: "4px 8px",
  boxSizing: "border-box",
  display: "flex",
  alignItems: "center",
  background: "#fafafa",
  flexShrink: 0,
});

function handleChange(col: Column<any>, value: any) {
  props.onFilterChange(col.key as string, value);
}
</script>

<template>
  <div
    class="ct-filter-row"
    style="
      display: flex;
      width: 100%;
      height: 32px;
      background: #fafafa;
      border-bottom: 1px solid #e8e8e8;
      position: relative;
    "
  >
    <!-- 左侧固定列筛选行 -->
    <div
      v-for="col in leftFixedColumns"
      :key="col.key as string"
      :style="{ ...cellStyle(col.width), position: 'relative', zIndex: 10 }"
    >
      <FilterCell
        v-if="col.filterable"
        :column="col"
        :value="filters[col.key as string]"
        :filter-renderers="filterRenderers"
        @change="(v) => handleChange(col, v)"
      />
    </div>

    <!-- 中间滚动列筛选行 -->
    <div
      data-filter-middle
      :style="{
        display: 'flex',
        position: 'absolute',
        left: leftFixedWidth + 'px',
        top: 0,
        width: middleColumnsWidth + 'px',
        overflow: 'hidden',
      }"
    >
      <div v-for="col in middleColumns" :key="col.key as string" :style="cellStyle(col.width)">
        <FilterCell
          v-if="col.filterable"
          :column="col"
          :value="filters[col.key as string]"
          :filter-renderers="filterRenderers"
          @change="(v) => handleChange(col, v)"
        />
      </div>
    </div>

    <!-- 右侧固定列筛选行 -->
    <div
      v-if="rightFixedWidth > 0"
      :style="{ position: 'absolute', right: 0, top: 0, display: 'flex', background: '#fafafa', zIndex: 10 }"
    >
      <div v-for="col in rightFixedColumns" :key="col.key as string" :style="cellStyle(col.width)">
        <FilterCell
          v-if="col.filterable"
          :column="col"
          :value="filters[col.key as string]"
          :filter-renderers="filterRenderers"
          @change="(v) => handleChange(col, v)"
        />
      </div>
    </div>
  </div>
</template>
