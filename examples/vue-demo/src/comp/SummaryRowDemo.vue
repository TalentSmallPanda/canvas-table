<!--
  SummaryRowDemo.vue - 合计行功能（受控 + 自动聚合两种模式）
-->
<script setup lang="ts">
import { computed, ref } from "vue";
import { Button, Switch } from "ant-design-vue";
import { CanvasTable } from "canvas-table-vue";
import type { Column } from "canvas-table-vue";
import { generateProducts, Product } from "../const";

const showSummary = ref(true);
const useAutoSummary = ref(true);

// 生成 20 条测试数据
const data: Product[] = generateProducts();

const columns: Column<Product>[] = [
  { key: "id", title: "编号", width: 80, align: "center", fixed: "left" },
  { key: "name", title: "商品名称", width: 150, fixed: "left", filterable: true, filterType: "text" },
  { key: "price", title: "单价 (元)", width: 100, align: "right", headerAlign: "center" },
  { key: "quantity", title: "数量", width: 100, align: "center", summary: "sum" },
  { key: "amount", title: "金额 (元)", width: 120, align: "right", summary: "sum" },
  { key: "category", title: "分类", width: 120 },
  { key: "origin", title: "产地", width: 150, filterable: true, filterType: "text" },
  { key: "supplier", title: "供应商", width: 180 },
  { key: "stock", title: "库存", width: 100, align: "right", summary: "sum" },
  { key: "sales", title: "销量", width: 100, align: "right", fixed: "right", summary: "sum" },
  { key: "rating", title: "评分", width: 80, align: "center", fixed: "right", summary: "avg" },
  { key: "status", title: "状态", width: 100, align: "center", fixed: "right" },
];

// 模式一：受控合计行（外部算好对象传入，可携带任意展示文案）
const controlledSummaryRow = computed<Record<string, any>>(() => {
  const total = data.reduce(
    (acc, row) => {
      acc.quantity += row.quantity;
      acc.amount += row.amount;
      acc.stock += row.stock;
      acc.sales += row.sales;
      return acc;
    },
    { quantity: 0, amount: 0, stock: 0, sales: 0 }
  );
  return {
    name: "合计",
    quantity: total.quantity,
    amount: total.amount,
    stock: total.stock,
    sales: total.sales,
    rating: "4.8",
    status: "-",
  };
});
</script>

<template>
  <div>
    <h3 style="padding: 6px 0; margin: 0">📊 场景九：合计行功能（20 行 × 12 列）</h3>
    <p style="color: #666; font-size: 13px; margin: 4px 0 8px">
      合计行固定在底部 / 左右固定列 / 水平 + 垂直滚动 / 自动聚合基于筛选后的可见数据（所见即所合）
    </p>

    <div style="margin-bottom: 12px; display: flex; align-items: center; gap: 12px; flex-wrap: wrap">
      <Button :type="showSummary ? 'primary' : 'default'" size="small" @click="showSummary = !showSummary">
        {{ showSummary ? "隐藏合计行" : "显示合计行" }}
      </Button>
      <span style="font-size: 13px; color: #666">
        自动聚合（列声明 summary）
        <Switch v-model:checked="useAutoSummary" size="small" style="margin: 0 6px 0 6px" />
      </span>
    </div>

    <CanvasTable
      :columns="columns"
      :data="data"
      row-key="id"
      :height="300"
      show-filter-row
      :summary-row="showSummary ? (useAutoSummary ? undefined : controlledSummaryRow) : undefined"
    />

    <div style="margin-top: 12px; padding: 12px; background: #f5f5f5; border-radius: 4px; font-size: 13px">
      <strong>测试要点：</strong>
      <ul style="margin: 8px 0 0 20px; padding: 0">
        <li><strong>垂直滚动：</strong>向下滚动时合计行始终固定在底部</li>
        <li><strong>水平滚动：</strong>12 列（总宽度约 1380px），左右各有固定列</li>
        <li><strong>固定列：</strong>左侧固定"编号 + 商品名称"，右侧固定"状态"列</li>
        <li>
          <strong>自动聚合模式：</strong>列声明 <code>summary: "sum" / "avg"</code>，引擎基于筛选后的可见数据自动计算
        </li>
        <li>
          <strong>受控模式：</strong>外部算好对象传入 <code>summaryRow</code>，可携带任意展示文案（如 "合计"）
        </li>
        <li><strong>所见即所合：</strong>在筛选行输入关键字后，自动聚合的合计值随可见数据实时变化</li>
      </ul>
    </div>
  </div>
</template>
