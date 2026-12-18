<!--
  SummaryRowDemo.vue - 合计行功能
-->
<script setup lang="ts">
import { computed, ref } from "vue";
import { Button } from "ant-design-vue";
import { CanvasTable } from "canvas-table-vue";
import type { Column } from "canvas-table-vue";
import { generateProducts, Product } from "../const";

const showSummary = ref(true);

// 生成 20 条测试数据
const data: Product[] = generateProducts();

const columns: Column<Product>[] = [
  { key: "id", title: "编号", width: 80, align: "center", fixed: "left" },
  { key: "name", title: "商品名称", width: 150, fixed: "left" },
  { key: "price", title: "单价 (元)", width: 100, align: "right", headerAlign: "center" },
  { key: "quantity", title: "数量", width: 100, align: "center" },
  { key: "amount", title: "金额 (元)", width: 120, align: "right" },
  { key: "category", title: "分类", width: 120 },
  { key: "origin", title: "产地", width: 150 },
  { key: "supplier", title: "供应商", width: 180 },
  { key: "stock", title: "库存", width: 100, align: "right" },
  { key: "sales", title: "销量", width: 100, align: "right", fixed: "right" },
  { key: "rating", title: "评分", width: 80, align: "center", fixed: "right" },
  { key: "status", title: "状态", width: 100, align: "center", fixed: "right" },
];

// 计算合计行
const summaryRow = computed<Record<string, any>>(() => {
  const total = data.reduce(
    (acc, row) => {
      acc.quantity += row.quantity;
      acc.amount += row.amount;
      acc.stock = (acc.stock || 0) + (row.stock || Math.floor(row.quantity * 1.5));
      acc.sales = (acc.sales || 0) + (row.sales || Math.floor(row.quantity * 0.8));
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
      合计行固定在底部 / 左右固定列 / 水平 + 垂直滚动 / 点击"显示/隐藏合计行"测试
    </p>

    <div style="margin-bottom: 12px">
      <Button :type="showSummary ? 'primary' : 'default'" size="small" @click="showSummary = !showSummary">
        {{ showSummary ? "隐藏合计行" : "显示合计行" }}
      </Button>
    </div>

    <CanvasTable
      :columns="columns"
      :data="data"
      row-key="id"
      :height="300"
      :summary-row="showSummary ? summaryRow : undefined"
    />

    <div style="margin-top: 12px; padding: 12px; background: #f5f5f5; border-radius: 4px; font-size: 13px">
      <strong>测试要点：</strong>
      <ul style="margin: 8px 0 0 20px; padding: 0">
        <li><strong>垂直滚动：</strong>20 行数据，向下滚动时合计行始终固定在底部</li>
        <li><strong>水平滚动：</strong>12 列（总宽度约 1380px），左右各有固定列</li>
        <li><strong>固定列：</strong>左侧固定"编号 + 商品名称"，右侧固定"状态"列</li>
        <li><strong>合计行：</strong>自动计算数量、金额、库存、销量的合计值</li>
        <li><strong>阴影效果：</strong>固定列与滚动列之间有渐变阴影分隔</li>
      </ul>
    </div>
  </div>
</template>
