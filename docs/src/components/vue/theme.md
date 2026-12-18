# Vue 主题切换

CanvasTable Vue 组件的主题能力。

## 主题切换

<demo vue="../../../../examples/vue-demo/src/comp/ThemeDemo.vue" title="主题切换" description="支持亮色/暗色主题切换" />

## 快速上手

`theme` 与默认主题**浅合并**，只需传需要覆盖的字段：

```vue
<script setup lang="ts">
import { CanvasTable } from "canvas-table-vue";

const theme = {
  headerBg: "#f9f1e0", // 表头背景
  cellBg: "#fff", // 单元格背景
  primaryColor: "#1890ff", // 主题色（选中/焦点/编辑边框）
};
</script>

<template>
  <CanvasTable :columns="columns" :data="data" row-key="id" :theme="theme" />
</template>
```

## 运行时切换主题

直接换 `theme` 对象即可，表格会全量重绘：

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { CanvasTable } from "canvas-table-vue";

const isDark = ref(false);

const lightTheme = { headerBg: "#f9f1e0", cellBg: "#fff", cellTextColor: "rgba(0,0,0,0.85)" };
const darkTheme = { headerBg: "#1f1f1f", cellBg: "#141414", cellTextColor: "rgba(255,255,255,0.85)" };

const theme = computed(() => (isDark.value ? darkTheme : lightTheme));
</script>

<template>
  <CanvasTable :theme="theme" v-bind="rest" />
</template>
```

## 内置暗色主题

库内置了完整的暗色主题，直接导入使用：

```vue
<script setup lang="ts">
import { CanvasTable, darkTheme } from "canvas-table-vue";
</script>

<template>
  <CanvasTable :theme="darkTheme" v-bind="rest" />
</template>
```

## 主题字段速查

| 分类 | 字段 |
|------|------|
| 尺寸 | `headerHeight`、`rowHeight`、`cellPaddingH` |
| 表头 | `headerBg`、`headerTextColor`、`headerFont`、`headerBorderColor` |
| 单元格 | `cellBg`、`cellAltBg`（斑马纹）、`cellTextColor`、`cellFont` |
| 交互 | `hoverBg`、`selectedBg`、`focusColor`、`primaryColor` |
| 边框 | `borderColor`、`showColumnBorder`、`columnBorderColor` |
| 其他 | `sortIconColor`、`dragActiveColor`、`scrollbarTrackColor`、`scrollbarThumbColor` |
| 合计行 | `summaryRowBg`、`summaryRowTextColor`、`summaryRowFont` |

完整默认值见 [基础用法 · TableTheme](./basic#tabletheme-主题配置)。

## 说明

- 主题影响所有 Canvas 绘制元素（表头/单元格/选中/悬浮/滚动条/排序图标等）
- 编辑态 input 的背景、文字色、边框色也跟随主题，暗色下不会出现白底刺眼
- `rowHeight` / `headerHeight` 变化会自动重算布局与虚拟滚动
