# canvas-table-vue

Canvas Table 的 Vue 3 适配层 —— 高性能 Canvas 表格组件。

## 功能

- **`CanvasTable` 组件**：声明式表格组件，支持虚拟滚动渲染海量数据
- **`useTable` Composable**：在非组件场景下直接使用表格控制器
- **筛选行**：`FilterRow` + `filterRenderers`，支持 text/number/select/date 等类型的筛选控件，可自定义渲染器（如替换为 ant-design-vue 组件）
- **完整 re-export 核心引擎**：插件（排序/选中/编辑/列宽/拖拽/键盘/剪贴板/复选框/树形）、类型、主题等全部从 `canvas-table-core` 透传，无需单独安装

## 特性

- Canvas 渲染 + 虚拟滚动，万级数据流畅
- 多级表头、单元格合并、树形表格、合计行
- 固定列、列宽拖拽、列拖拽排序
- 单元格编辑、行选中、复制粘贴
- 自定义表头/单元格渲染器与可点击区域

## 使用

```bash
pnpm add canvas-table-vue
```

```vue
<script setup>
import { CanvasTable } from "canvas-table-vue";
</script>

<template>
  <CanvasTable :columns="columns" :data="data" row-key="id" :height="500" />
</template>
```

文档：https://talentsmallpanda.github.io/canvas-table/
