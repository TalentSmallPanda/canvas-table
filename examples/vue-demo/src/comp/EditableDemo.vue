<!--
  EditableDemo.vue - 可编辑表格
-->
<script setup lang="ts">
import { ref } from "vue";
import { CanvasTable } from "canvas-table-vue";
import type { Column } from "canvas-table-vue";
import { Employee, generateEmployees } from "../const";

const data = ref<Employee[]>(generateEmployees(100));

const columns: Column<Employee>[] = [
  { key: "id", title: "ID", width: 70, editable: false },
  { key: "name", title: "姓名", width: 120, editable: true },
  { key: "age", title: "年龄", width: 80, editable: true },
  { key: "department", title: "部门", width: 120, editable: true },
  { key: "position", title: "职位", width: 130, editable: true },
  { key: "salary", title: "薪资", width: 100, editable: true },
  { key: "email", title: "邮箱", width: 250, editable: true },
  { key: "mobile", title: "手机", width: 140, editable: true },
  { key: "status", title: "状态", width: 80, editable: true },
];

function handleCellEdit(rowIndex: number, colKey: string, _oldValue: any, newValue: string) {
  console.log("[EditableDemo] edit:", { rowIndex, colKey, newValue });
  data.value = data.value.map((row, i) => (i === rowIndex ? { ...row, [colKey]: newValue } : row));
}
</script>

<template>
  <div>
    <h3 style="padding: 6px 0; margin: 0">✏️ 场景二：可编辑表格</h3>
    <p style="color: #666; font-size: 13px; margin: 4px 0 8px">
      双击单元格进入编辑 / Enter 提交 / Escape 取消 / Tab 切换到下一格 / 键盘方向键导航
    </p>
    <CanvasTable :columns="columns" :data="data" row-key="id" :height="400" :on-cell-edit="handleCellEdit" />

    <div style="margin-top: 8px; font-size: 12px; color: #999">
      提示：修改会实时反映在数据中，打开控制台查看编辑日志
    </div>
  </div>
</template>
