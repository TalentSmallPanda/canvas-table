<!--
  DynamicDataDemo.vue - 动态增删数据
-->
<script setup lang="ts">
import { ref } from "vue";
import { Button } from "ant-design-vue";
import { CanvasTable } from "canvas-table-vue";
import type { Column } from "canvas-table-vue";
import { Employee, generateEmployees } from "../const";

const data = ref<Employee[]>(generateEmployees(10));
let nextId = 11;

const columns: Column<Employee>[] = [
  { key: "id", title: "ID", width: 70 },
  { key: "name", title: "姓名", width: 120, editable: true },
  { key: "age", title: "年龄", width: 80, editable: true },
  { key: "department", title: "部门", width: 120, editable: true },
  { key: "salary", title: "薪资", width: 100, editable: true },
  { key: "status", title: "状态", width: 80, editable: true },
];

function addRow() {
  const id = nextId++;
  const newEmployee: Employee = {
    ...generateEmployees(1)?.[0],
    id,
    name: `新员工${id}`,
  };
  data.value = [...data.value, newEmployee];
}

function addBatch() {
  const newRows: Employee[] = Array.from({ length: 100 }, () => {
    const id = nextId++;
    return {
      ...generateEmployees(1)?.[0],
      id,
      name: `新员工${id}`,
    };
  });
  data.value = [...data.value, ...newRows];
}

function removeFirst() {
  data.value = data.value.slice(1);
}

function removeLast() {
  data.value = data.value.slice(0, -1);
}

function clearAll() {
  data.value = [];
}

function handleCellEdit(rowIndex: number, colKey: string, _oldValue: any, newValue: string) {
  data.value = data.value.map((row, i) => (i === rowIndex ? { ...row, [colKey]: newValue } : row));
}
</script>

<template>
  <div>
    <h3 style="padding: 6px 0; margin: 0">🔄 场景八：动态增删数据</h3>
    <div style="margin: 4px 0 8px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap">
      <Button type="primary" size="small" @click="addRow">➕ 添加一行</Button>
      <Button type="primary" size="small" @click="addBatch">➕ 批量添加 100 行</Button>
      <Button size="small" @click="removeFirst">⬆️ 删除第一行</Button>
      <Button size="small" @click="removeLast">⬇️ 删除最后一行</Button>
      <Button danger size="small" @click="clearAll">🗑️ 清空</Button>
      <span style="font-size: 12px; color: #999">当前 {{ data.length }} 行</span>
    </div>

    <CanvasTable :columns="columns" :data="data" row-key="id" :height="400" :on-cell-edit="handleCellEdit" />
  </div>
</template>
