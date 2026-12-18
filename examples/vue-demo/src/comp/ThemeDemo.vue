<!--
  ThemeDemo.vue - 主题切换
-->
<script setup lang="ts">
import { ref } from "vue";
import { Button } from "ant-design-vue";
import { CanvasTable } from "canvas-table-vue";
import type { Column } from "canvas-table-vue";
import { Employee, generateEmployees } from "../const";

const isDark = ref(false);
const data = ref<Employee[]>(generateEmployees(50));

const columns: Column<Employee>[] = [
  { key: "id", title: "ID", width: 70 },
  { key: "name", title: "姓名", width: 120 },
  { key: "age", title: "年龄", width: 80 },
  { key: "department", title: "部门", width: 120 },
  { key: "position", title: "职位", width: 130 },
  { key: "salary", title: "薪资", width: 100 },
  { key: "email", title: "邮箱", width: 250 },
  { key: "status", title: "状态", width: 80 },
];

const lightTheme = {
  headerBg: "#f9f1e0",
  headerTextColor: "rgba(0, 0, 0, 0.85)",
  headerBorderColor: "#e8e8e8",
  cellBg: "#fff",
  cellAltBg: "#fafafa",
  cellTextColor: "rgba(0, 0, 0, 0.85)",
  hoverBg: "#f5f5f5",
  selectedBg: "#e6f7ff",
  borderColor: "rgb(190, 200, 200)",
  primaryColor: "#1890ff",
};

const darkTheme = {
  headerBg: "#3a3a3a",
  headerTextColor: "rgba(255, 255, 255, 0.85)",
  headerBorderColor: "#f1f1f1",
  cellBg: "#141414",
  cellAltBg: "#1f1f1f",
  cellTextColor: "rgba(255, 255, 255, 0.85)",
  hoverBg: "#262626",
  selectedBg: "#111b26",
  borderColor: "#f1f1f1",
  primaryColor: "#177ddc",
  focusColor: "#177ddc",
  sortIconColor: "#595959",
  dragActiveColor: "#177ddc",
  columnBorderColor: "#f1f1f1",
  summaryRowBg: "#3a3a3a",
  summaryRowTextColor: "rgba(255, 255, 255, 0.85)",
};

const currentTheme = () => (isDark.value ? darkTheme : lightTheme);
</script>

<template>
  <div>
    <h3 style="padding: 6px 0; margin: 0">🎨 场景六：主题切换</h3>
    <div style="margin: 4px 0 8px; display: flex; align-items: center; gap: 12px">
      <Button :type="!isDark ? 'primary' : 'default'" size="small" @click="isDark = false">☀️ 亮色</Button>
      <Button :type="isDark ? 'primary' : 'default'" size="small" @click="isDark = true">🌙 暗色</Button>
    </div>

    <div :style="{ background: isDark ? '#000' : '#fff', padding: 1, borderRadius: 4 }">
      <CanvasTable
        :columns="columns"
        :data="data"
        row-key="id"
        :height="400"
        :theme="currentTheme()"
        :summary-row="{
          name: '总计',
          age: 100,
          position: 111,
          salary: 200,
          status: 123,
        }"
      />
    </div>
  </div>
</template>
