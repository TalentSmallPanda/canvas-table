<!--
  CustomHeaderDemo.vue - 自定义表头（headerRenderer + headerHitAreas + 列分组折叠）
-->
<script setup lang="ts">
import { computed, ref } from "vue";
import { CanvasTable } from "canvas-table-vue";
import type { ColumnNode, HeaderCellProps, HeaderHitArea } from "canvas-table-vue";
import { generateStudents, Student } from "../const";

const data = ref<Student[]>(generateStudents(20));
// 一级表头"成绩"分组是否折叠（隐藏两个二级表头）
const collapsed = ref(false);

// 折叠按钮布局（相对分组表头左上角，画在右侧）
const toggleBtn = { x: 0, y: 0, width: 24, height: 24 };

// 一级表头渲染器：画标题 + 右侧减号/加号折叠按钮
function groupHeaderRenderer(ctx: CanvasRenderingContext2D, { x, y, width, height, title }: HeaderCellProps<Student>) {
  // 标题（左对齐）
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.85)";
  ctx.font = "500 13px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(title, x + 8, y + height / 2);
  ctx.restore();

  // 折叠按钮（画在分组表头右侧）
  const bx = x + width - toggleBtn.width - 6;
  const by = y + (height - toggleBtn.height) / 2;
  ctx.save();
  ctx.fillStyle = collapsed.value ? "#52c41a" : "#fa8c16";
  ctx.beginPath();
  ctx.roundRect(bx, by, toggleBtn.width, toggleBtn.height, 4);
  ctx.fill();
  // 加号 / 减号
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  const cx = bx + toggleBtn.width / 2;
  const cy = by + toggleBtn.height / 2;
  // 横线（加号减号都有）
  ctx.beginPath();
  ctx.moveTo(cx - 5, cy);
  ctx.lineTo(cx + 5, cy);
  ctx.stroke();
  // 竖线（仅加号有）
  if (collapsed.value) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx, cy + 5);
    ctx.stroke();
  }
  ctx.restore();
}

// 两个按钮的布局（相对"姓名"列表头左上角）
const btnA = { x: 8, y: 3, width: 60, height: 24 };
const btnB = { x: 74, y: 3, width: 60, height: 24 };

// "姓名"列表头渲染器：画两个按钮（按钮 A / 按钮 B）
function nameHeaderRenderer(ctx: CanvasRenderingContext2D, { x, y }: HeaderCellProps<Student>) {
  const drawBtn = (btn: typeof btnA, label: string, color: string) => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x + btn.x, y + btn.y, btn.width, btn.height, 4);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "12px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + btn.x + btn.width / 2, y + btn.y + btn.height / 2);
    ctx.restore();
  };
  drawBtn(btnA, "按钮A", "#1890ff");
  drawBtn(btnB, "按钮B", "#52c41a");
}

// "姓名"列表头命中区域：声明两个按钮为可点击区域
function nameHeaderHitAreas(): HeaderHitArea[] {
  return [
    { id: "btnA", ...btnA },
    { id: "btnB", ...btnB },
  ];
}

// 命中区域：声明折叠按钮为可点击区域
function groupHeaderHitAreas({ width }: HeaderCellProps<Student>): HeaderHitArea[] {
  return [
    {
      id: "toggle",
      x: width - toggleBtn.width - 6,
      y: (30 - toggleBtn.height) / 2,
      width: toggleBtn.width,
      height: toggleBtn.height,
    },
  ];
}

// 表头点击：命中折叠按钮时切换折叠状态；命中按钮A/B 时打印
function handleHeaderClick({ area }: { area: HeaderHitArea | null }) {
  if (area && area.id === "toggle") {
    collapsed.value = !collapsed.value;
  } else if (area && (area.id === "btnA" || area.id === "btnB")) {
    console.log("[CustomHeader] 表头按钮点击:", area.id);
  }
}

// 动态构建列：折叠时隐藏两个二级表头（用占位列保持分组宽度）
const columnNodes = computed<ColumnNode<Student>[]>(() => {
  const scoreChildren: ColumnNode<Student>[] = collapsed.value
    ? ([
        { key: "__collapsed", title: "", width: 240, sortable: false, draggable: false, resizable: false },
      ] as ColumnNode<Student>[])
    : [
        { key: "chinese", title: "语文", width: 120 },
        { key: "math", title: "数学", width: 120 },
      ];

  return [
    { key: "id", title: "ID", width: 70 },
    {
      key: "name",
      title: "姓名",
      width: 150,
      headerRenderer: nameHeaderRenderer,
      headerHitAreas: nameHeaderHitAreas,
      sortable: false,
    },
    {
      title: "成绩",
      headerRenderer: groupHeaderRenderer,
      headerHitAreas: groupHeaderHitAreas,
      children: scoreChildren,
    },
    { key: "english", title: "英语", width: 120 },
    { key: "total", title: "总分", width: 100 },
  ];
});
</script>

<template>
  <div>
    <h3 style="padding: 6px 0; margin: 0">🔘 自定义表头</h3>
    <p style="color: #666; font-size: 13px; margin: 4px 0 8px">
      通过 <code>headerRenderer</code> 在表头绘制自定义内容（按钮），配合 <code>headerHitAreas</code> 声明可点击区域，
      点击由 <code>@header-click</code> 回调处理
    </p>

    <CanvasTable
      :columns="columnNodes"
      :data="data"
      row-key="id"
      :height="450"
      :on-header-click="handleHeaderClick"
    />
  </div>
</template>
