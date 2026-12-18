<!--
  PerformanceDemo.vue - 性能压测
-->
<script setup lang="ts">
import { ref } from "vue";
import { Button } from "ant-design-vue";
import { CanvasTable } from "canvas-table-vue";
import type { Column } from "canvas-table-vue";
import { Employee, generateEmployees } from "../const";

const rowCount = ref(100000);
const data = ref<Employee[]>([]);
const renderTime = ref(0);

const columns: Column<Employee>[] = [
  { key: "selection", title: "", width: 45, fixed: "left", sortable: false, renderer: "checkbox" },
  { key: "id", title: "ID", width: 70, fixed: "left" },
  { key: "name", title: "姓名", width: 120 },
  { key: "age", title: "年龄", width: 80 },
  { key: "gender", title: "性别", width: 70 },
  { key: "department", title: "部门", width: 120 },
  { key: "position", title: "职位", width: 130 },
  { key: "salary", title: "薪资", width: 100 },
  { key: "email", title: "邮箱", width: 250 },
  { key: "mobile", title: "手机", width: 140 },
  { key: "landline", title: "座机", width: 140 },
  { key: "joinDate", title: "入职日期", width: 120 },
  { key: "status", title: "状态", width: 80 },
  { key: "address", title: "地址", width: 280 },
  { key: "remark", title: "备注", width: 300 },
];

const rowCountOptions = [1000, 10000, 50000, 100000, 500000];

function handleGenerate() {
  const start = performance.now();
  const newData = generateEmployees(rowCount.value);
  const genTime = performance.now() - start;
  data.value = newData;
  renderTime.value = genTime;
}
</script>

<template>
  <div>
    <h3 style="padding: 6px 0; margin: 0">⚡ 场景七：性能压测</h3>
    <div style="margin: 4px 0 8px; display: flex; align-items: center; gap: 12px">
      <span>行数：</span>
      <Button
        v-for="n in rowCountOptions"
        :key="n"
        :type="rowCount === n ? 'primary' : 'default'"
        size="small"
        @click="rowCount = n"
      >
        {{ n.toLocaleString() }}
      </Button>
      <Button type="primary" size="small" @click="handleGenerate">生成数据并渲染</Button>
      <span v-if="renderTime > 0" style="font-size: 12px; color: #999">
        数据生成耗时：{{ renderTime.toFixed(1) }}ms | 共 {{ data.length.toLocaleString() }} 行 × {{ columns.length }} 列
      </span>
    </div>

    <CanvasTable :columns="columns" :data="data" row-key="id" :height="500" />
  </div>
</template>
