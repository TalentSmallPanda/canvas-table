<!--
  BasicDemo.vue - 基础表格（万行数据 + 排序 + 选择 + 固定列）
-->
<script setup lang="ts">
import { ref } from "vue";
import { CanvasTable } from "canvas-table-vue";
import type { Column } from "canvas-table-vue";
import { Employee, generateEmployees } from "../const";

const data = ref<Employee[]>(generateEmployees(10000));

const contextMenu = ref<{
  visible: boolean;
  x: number;
  y: number;
  row: Employee | null;
}>({ visible: false, x: 0, y: 0, row: null });

const columns: Column<Employee>[] = [
  {
    key: "selection",
    title: "",
    width: 45,
    fixed: "left",
    sortable: false,
    draggable: false,
    resizable: false,
    renderer: "checkbox",
  },
  { key: "id", title: "ID", width: 70, fixed: "left", align: "center" },
  { key: "name", title: "姓名", width: 120, editable: true, fixed: "right" },
  { key: "age", title: "年龄", width: 80, align: "center" },
  { key: "gender", title: "性别", width: 70, align: "center" },
  { key: "department", title: "部门", width: 120 },
  { key: "position", title: "职位", width: 130 },
  { key: "salary", title: "薪资", headerAlign: "right", width: 100, align: "right" },
  { key: "email", title: "邮箱", width: 250 },
  { key: "mobile", title: "手机", width: 140 },
  { key: "joinDate", title: "入职日期", width: 120 },
  { key: "status", title: "状态", width: 80, align: "center" },
  { key: "address", title: "地址", width: 280 },
  { key: "remark", title: "备注", width: 300 },
];

function handleRowClick(row: Employee, col: Column<Employee>) {
  console.log("[BasicDemo] row click:", row.name, "column:", col.key);
}

function handleSortChange(key: string | null, dir: string | null) {
  console.log("[BasicDemo] sort change:", key, dir);
}

function handleCheckChange(keys: Set<any>) {
  console.log("[BasicDemo] checked count:", keys.size);
}

function handleContextMenu(row: Employee, x: number, y: number) {
  contextMenu.value = { visible: true, x, y, row };
}

function closeContextMenu() {
  contextMenu.value = { ...contextMenu.value, visible: false };
}

function viewDetail() {
  console.log("查看详情:", contextMenu.value.row);
  closeContextMenu();
}

function editRow() {
  console.log("编辑:", contextMenu.value.row);
  closeContextMenu();
}

function deleteRow() {
  console.log("删除:", contextMenu.value.row);
  closeContextMenu();
}
</script>

<template>
  <div>
    <h3 style="padding: 6px 0; margin: 0">📋 场景一：基础表格 — 10,000 行 × 14 列</h3>
    <p style="color: #666; font-size: 13px; margin: 4px 0 8px">
      功能：虚拟滚动 / 排序（点表头）/ 勾选（点复选框）+ 行选中（点行高亮，单选）/ 左侧固定列 / 列宽拖拽 / 列拖拽重排 /
      右键菜单 / 文本截断 + Tooltip
    </p>

    <CanvasTable
      :columns="columns"
      :data="data"
      row-key="id"
      :height="450"
      row-check
      header-checkbox
      row-selection
      :on-row-click="handleRowClick"
      :on-sort-change="handleSortChange"
      :on-check-change="handleCheckChange"
      :on-context-menu="handleContextMenu"
    />

    <!-- 简易右键菜单 -->
    <template v-if="contextMenu.visible">
      <div style="position: fixed; inset: 0; z-index: 999" @click="closeContextMenu" />
      <div
        :style="{
          position: 'fixed',
          left: contextMenu.x + 'px',
          top: contextMenu.y + 'px',
          zIndex: 1000,
          background: '#fff',
          border: '1px solid #d9d9d9',
          borderRadius: '4px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          padding: '4px 0',
          minWidth: '150px',
        }"
      >
        <div
          style="padding: 6px 16px; cursor: pointer"
          @click="viewDetail"
          @mouseenter="($event.currentTarget as HTMLElement).style.background = '#f5f5f5'"
          @mouseleave="($event.currentTarget as HTMLElement).style.background = 'transparent'"
        >
          📄 查看详情
        </div>
        <div
          style="padding: 6px 16px; cursor: pointer"
          @click="editRow"
          @mouseenter="($event.currentTarget as HTMLElement).style.background = '#f5f5f5'"
          @mouseleave="($event.currentTarget as HTMLElement).style.background = 'transparent'"
        >
          ✏️ 编辑
        </div>
        <div style="border-top: 1px solid #f0f0f0; margin: 4px 0" />
        <div
          style="padding: 6px 16px; cursor: pointer; color: #ff4d4f"
          @click="deleteRow"
          @mouseenter="($event.currentTarget as HTMLElement).style.background = '#f5f5f5'"
          @mouseleave="($event.currentTarget as HTMLElement).style.background = 'transparent'"
        >
          🗑️ 删除
        </div>
      </div>
    </template>
  </div>
</template>
