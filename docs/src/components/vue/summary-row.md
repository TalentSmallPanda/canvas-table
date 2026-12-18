# Vue 合计行

CanvasTable Vue 组件的合计行能力。

## 合计行

<demo vue="../../../../examples/vue-demo/src/comp/SummaryRowDemo.vue" title="合计行" description="底部合计行，随滚动固定" />

## 快速上手

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { CanvasTable } from "canvas-table-vue";

const data = ref(generateProducts());

// 合计行数据：key 对应列 key，值就是显示内容（不自动计算，由业务方算好传入）
const summaryRow = computed<Record<string, any>>(() => {
  return data.value.reduce(
    (acc, row) => ({
      quantity: (acc.quantity || 0) + row.quantity,
      amount: (acc.amount || 0) + row.amount,
    }),
    { name: "合计" } // 也可以放非数字内容
  );
});
</script>

<template>
  <CanvasTable :columns="columns" :data="data" row-key="id" :height="450" :summary-row="summaryRow" />
</template>
```

## 说明

- 合计行**固定在底部**，垂直滚动时保持可见（不参与虚拟滚动）
- 合计行样式通过主题控制：`summaryRowBg` / `summaryRowTextColor` / `summaryRowFont`
- 传 `:summary-row="null"` 隐藏合计行（从显示切到隐藏会正确清除）
- 合计行不显示的列留空即可（不传对应 key）
- 与固定列（`fixed`）组合时，合计行单元格同样按固定列对齐
