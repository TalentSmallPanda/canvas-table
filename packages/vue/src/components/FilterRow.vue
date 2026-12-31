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

// 一次遍历同时产出三段列数组与宽度（避免多次 filter + reduce）
const segment = computed(() => {
  const left: Column<any>[] = [];
  const right: Column<any>[] = [];
  const middle: Column<any>[] = [];
  let leftW = 0;
  let rightW = 0;
  let middleW = 0;
  for (const col of props.columns) {
    if (col.fixed === "left") {
      left.push(col);
      leftW += col.width;
    } else if (col.fixed === "right") {
      right.push(col);
      rightW += col.width;
    } else {
      middle.push(col);
      middleW += col.width;
    }
  }
  return {
    leftFixedColumns: left,
    rightFixedColumns: right,
    middleColumns: middle,
    leftFixedWidth: leftW,
    rightFixedWidth: rightW,
    middleColumnsWidth: middleW,
  };
});

// 边框颜色：canvas 用 0.5px 线宽画 #d9d9d9，视觉比 DOM 1px 边框更淡，
// 这里用更浅的色值补偿线宽差异，使 DOM 边框与 canvas 边框视觉一致
const BORDER_COLOR = "#ececec";
const ROW_BG = "#fafafa";
// 与 core OverlayPainter.drawShadow 对齐的固定列阴影渐变
const SHADOW_WIDTH = 10;
const SHADOW_GRADIENT = "rgba(0, 0, 0, 0.15)";

/** 单元格容器统一样式（含列竖线） */
const cellStyle = (width: number): Record<string, string | number> => ({
  width: `${width}px`,
  minWidth: `${width}px`,
  maxWidth: `${width}px`,
  padding: "4px 8px",
  boxSizing: "border-box",
  display: "flex",
  alignItems: "center",
  background: ROW_BG,
  borderRight: `1px solid ${BORDER_COLOR}`,
  flexShrink: 0,
});

function handleChange(col: Column<any>, value: any) {
  props.onFilterChange(col.key as string, value);
}
</script>

<template>
  <div
    class="ct-filter-row"
    :style="{
      display: 'flex',
      width: '100%',
      height: '32px',
      background: ROW_BG,
      // borderBottom: `1px solid ${BORDER_COLOR}`,
      position: 'relative',
    }"
  >
    <!-- 左侧固定列筛选行（absolute 定位，与中间/右固定统一层级） -->
    <div
      v-if="segment.leftFixedWidth > 0"
      :style="{
        position: 'absolute',
        left: 0,
        top: 0,
        display: 'flex',
        background: ROW_BG,
        zIndex: 10,
        bottom: 0,
      }"
    >
      <div v-for="col in segment.leftFixedColumns" :key="col.key as string" :style="cellStyle(col.width)">
        <FilterCell
          v-if="col.filterable"
          :column="col"
          :value="filters[col.key as string]"
          :filter-renderers="filterRenderers"
          @change="(v) => handleChange(col, v)"
        />
      </div>
    </div>

    <!-- 左固定列右缘阴影（滚动时显示） -->
    <div
      v-if="segment.leftFixedWidth > 0"
      data-filter-shadow="left"
      :style="{
        position: 'absolute',
        left: segment.leftFixedWidth + 'px',
        top: 0,
        width: SHADOW_WIDTH + 'px',
        height: '100%',
        background: `linear-gradient(to right, ${SHADOW_GRADIENT}, transparent)`,
        zIndex: 11,
        pointerEvents: 'none',
        opacity: 0,
      }"
    />

    <!-- 中间滚动列筛选行 -->
    <div
      data-filter-middle
      :style="{
        display: 'flex',
        position: 'absolute',
        left: segment.leftFixedWidth + 'px',
        top: 0,
        width: segment.middleColumnsWidth + 'px',
        overflow: 'hidden',
      }"
    >
      <div v-for="col in segment.middleColumns" :key="col.key as string" :style="cellStyle(col.width)">
        <FilterCell
          v-if="col.filterable"
          :column="col"
          :value="filters[col.key as string]"
          :filter-renderers="filterRenderers"
          @change="(v) => handleChange(col, v)"
        />
      </div>
    </div>

    <!-- 右固定列左缘阴影（未滚到底时显示） -->
    <div
      v-if="segment.rightFixedWidth > 0"
      data-filter-shadow="right"
      :style="{
        position: 'absolute',
        right: segment.rightFixedWidth + 'px',
        top: 0,
        width: SHADOW_WIDTH + 'px',
        height: '100%',
        background: `linear-gradient(to left, ${SHADOW_GRADIENT}, transparent)`,
        zIndex: 11,
        pointerEvents: 'none',
        opacity: 0,
      }"
    />

    <!-- 右侧固定列筛选行 -->
    <div
      v-if="segment.rightFixedWidth > 0"
      :style="{
        position: 'absolute',
        right: 0,
        top: 0,
        display: 'flex',
        background: ROW_BG,
        zIndex: 10,
        bottom: 0,
      }"
    >
      <div v-for="col in segment.rightFixedColumns" :key="col.key as string" :style="cellStyle(col.width)">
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
