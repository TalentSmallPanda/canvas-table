<!--
  FilterDemo.vue - 筛选功能演示
-->
<script setup lang="ts">
import { ref } from "vue";
import { Tag } from "ant-design-vue";
import { CanvasTable } from "canvas-table-vue";
import type { Column } from "canvas-table-vue";
import { Employee, generateEmployees } from "../const";

const data = ref<Employee[]>(generateEmployees(50));
const filterCount = ref(0);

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
  {
    key: "id",
    title: "ID",
    width: 70,
    fixed: "left",
    align: "center",
    filterable: true,
    filterType: "number",
  },
  {
    key: "name",
    title: "姓名",
    width: 120,
    fixed: "left",
    filterable: true,
    filterType: "text",
  },
  {
    key: "age",
    title: "年龄",
    width: 120,
    align: "center",
    filterable: true,
    filterType: "number",
  },
  {
    key: "gender",
    title: "性别",
    width: 100,
    align: "center",
    filterable: true,
    filterType: "select",
    filterOptions: [
      { label: "男", value: "男" },
      { label: "女", value: "女" },
    ],
  },
  {
    key: "email",
    title: "邮箱",
    width: 200,
    filterable: true,
    filterType: "text",
  },
  {
    key: "mobile",
    title: "手机",
    width: 130,
    filterable: true,
    filterType: "text",
  },
  {
    key: "department",
    title: "部门",
    width: 120,
    filterable: true,
    filterType: "select",
    filterOptions: [
      { label: "技术部", value: "技术部" },
      { label: "产品部", value: "产品部" },
      { label: "设计部", value: "设计部" },
      { label: "运营部", value: "运营部" },
      { label: "市场部", value: "市场部" },
    ],
  },
  {
    key: "position",
    title: "职位",
    width: 130,
    filterable: true,
    filterType: "text",
  },
  {
    key: "salary",
    title: "薪资",
    width: 100,
    align: "right",
    filterable: true,
    filterType: "number",
    fixed: "right",
  },
  {
    key: "joinDate",
    title: "入职日期",
    width: 150,
    align: "center",
    filterable: true,
    filterType: "date",
  },
  {
    key: "status",
    title: "状态",
    width: 120,
    align: "center",
    filterable: true,
    filterType: "select",
    filterOptions: [
      { label: "在职", value: "在职" },
      { label: "试用", value: "试用" },
      { label: "离职", value: "离职" },
      { label: "休假", value: "休假" },
    ],
    fixed: "right",
  },
  {
    key: "address",
    title: "地址",
    width: 180,
    filterable: true,
    filterType: "text",
  },
  {
    key: "remark",
    title: "备注",
    width: 150,
    filterable: true,
    filterType: "text",
  },
];

function handleFilterChange(filters: Record<string, any>) {
  const count = Object.keys(filters).filter((k) => filters[k]).length;
  filterCount.value = count;
  console.log("[FilterDemo] filters changed:", filters);
}
</script>

<template>
  <div>
    <h3 style="padding: 6px 0; margin: 0">🔍 筛选功能演示 — 支持文本/数字/下拉/范围筛选</h3>
    <p style="color: #666; font-size: 13px; margin: 4px 0 8px">
      功能：在表头下方添加筛选行，支持多种筛选类型（年龄/入职日期为范围筛选）
      <Tag color="blue" style="margin-left: 8px">当前筛选条件数：{{ filterCount }}</Tag>
      <Tag color="green" style="margin-left: 4px">总数据：{{ data.length }}</Tag>
    </p>

    <CanvasTable
      :columns="columns"
      :data="data"
      row-key="id"
      :height="450"
      show-filter-row
      :on-filter-change="handleFilterChange"
    />

    <div style="margin-top: 12px; padding: 12px; background: #f9f9f9; border-radius: 4px">
      <h4 style="margin: 0 0 8px 0">💡 使用说明：</h4>
      <ul style="margin: 0; padding-left: 20px; font-size: 13px">
        <li>在筛选行中输入文本、选择选项或输入数字进行筛选</li>
        <li>支持多列同时筛选，筛选条件之间是 AND 关系</li>
        <li>点击筛选控件的清除按钮可清除该列筛选条件</li>
        <li>筛选会实时影响表格显示的数据</li>
      </ul>
    </div>
  </div>
</template>
