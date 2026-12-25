# Vue 自定义表头

CanvasTable 支持通过 `headerRenderer` 在表头单元格内绘制自定义内容（按钮、图标等），配合 `headerHitAreas` 声明可点击区域，实现自定义表头交互。

## 自定义表头

<demo vue="../../../../examples/vue-demo/src/comp/CustomHeaderDemo.vue" title="自定义表头" description="headerRenderer 绘制按钮 + headerHitAreas 声明可点击区域 + onHeaderClick 打开 Modal/Drawer + 列分组折叠/展开" />

## 使用方式

自定义表头由三个部分配合完成：

1. **`headerRenderer`**：在表头单元格内绘制自定义内容（canvas 绘制）
2. **`headerHitAreas`**：声明表头内可点击的矩形区域（相对单元格左上角）
3. **`onHeaderClick`**：点击命中某区域时触发回调，`area` 携带命中的区域对象

```vue
<script setup lang="ts">
import { ref } from "vue";
import { CanvasTable } from "canvas-table-vue";
import type { ColumnNode, HeaderCellProps, HeaderHitArea } from "canvas-table-vue";

interface Row {
  id: number;
  name: string;
}

const data = ref<Row[]>([{ id: 1, name: "张三" }]);

// 1. 按钮布局（相对单元格左上角）
const btnA = { x: 8, y: 8, width: 60, height: 24 };
const btnB = { x: 74, y: 8, width: 60, height: 24 };

// 2. 自定义表头渲染器：绘制两个按钮
function headerRenderer(ctx: CanvasRenderingContext2D, { x, y }: HeaderCellProps<Row>) {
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
  drawBtn(btnA, "弹窗", "#1890ff");
  drawBtn(btnB, "抽屉", "#52c41a");
}

// 3. 命中区域：声明两个按钮为可点击区域
function headerHitAreas(): HeaderHitArea[] {
  return [
    { id: "btnA", ...btnA },
    { id: "btnB", ...btnB },
  ];
}

// 4. 表头点击：switch 分发不同区域的交互（打开弹窗 / 抽屉等）
const modalOpen = ref(false);
const drawerOpen = ref(false);

function handleHeaderClick({ area }: { area: HeaderHitArea | null }) {
  if (!area) return;
  switch (area.id) {
    case "btnA":
      modalOpen.value = true; // 打开 Modal 弹窗
      break;
    case "btnB":
      drawerOpen.value = true; // 打开 Drawer 抽屉
      break;
  }
}

const columns = ref<ColumnNode<Row>[]>([
  { key: "id", title: "ID", width: 70 },
  {
    key: "name",
    title: "姓名",
    width: 180,
    headerRenderer,
    headerHitAreas,
  },
]);
</script>

<template>
  <CanvasTable
    :columns="columns"
    :data="data"
    row-key="id"
    :height="450"
    :on-header-click="handleHeaderClick"
  />
</template>
```

## 相关配置

### ColumnNode 字段

| 属性 | 类型 | 说明 |
|------|------|------|
| `headerRenderer` | `(ctx, props) => void` | 自定义表头渲染（canvas 绘制），声明后不画默认 title；排序图标仍由库统一绘制 |
| `headerHitAreas` | `(props) => HeaderHitArea[]` | 自定义表头可点击区域（相对单元格左上角），配合 `headerRenderer` 使用 |

### HeaderHitArea

| 属性 | 类型 | 说明 |
|------|------|------|
| `id` | `string` | 区域标识，用于区分不同按钮/可点击元素 |
| `x` / `y` | `number` | 相对单元格左上角的坐标 |
| `width` / `height` | `number` | 区域尺寸 |

### onHeaderClick 回调

`onHeaderClick` 的 payload 类型为 `HeaderClickPayload<T>`（可从 `canvas-table-vue` 导入）：

```ts
import type { HeaderClickPayload } from "canvas-table-vue";

export interface HeaderClickPayload<T extends Record<string, any>> {
  colIndex: number; // 叶子列索引
  column: Column<T>; // 命中的叶子列
  area: HeaderHitArea | null; // 命中的可点击区域，未命中为 null
  cellRect: Rect; // 表头单元格屏幕矩形
}
```

模板中通过 `:on-header-click` 传入：

```vue
<CanvasTable :columns="columns" :data="data" :on-header-click="handleHeaderClick" />
```

## 说明

- `headerRenderer` 是**纯绘制**逻辑，用户直接操作传入的 `CanvasRenderingContext2D` 绘制像素内容，不影响任何点击/排序交互
- 内置区域（sort / checkbox）由库自动注入，`id` 分别为 `"sort"` / `"checkbox"`，自定义区域 `id` 由你指定
- 点击命中自定义区域时，`onHeaderClick` 的 `area` 携带该区域对象；未命中任何区域时 `area` 为 `null`
- 表身单元格的自定义可点击区域用 `cellHitAreas`（对称能力），点击命中时 `cell:click` 的 `area` 携带该区域

## 进阶：列分组折叠 / 展开

`headerRenderer` + `headerHitAreas` 可组合实现**列分组折叠**：在一级表头（分组节点）绘制折叠按钮，点击时动态增删二级子列。

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { CanvasTable } from "canvas-table-vue";
import type { ColumnNode, HeaderCellProps, HeaderHitArea } from "canvas-table-vue";

const collapsed = ref(false);
const toggleBtn = { width: 24, height: 24 };

// 一级表头渲染器：画标题 + 右侧减号/加号折叠按钮
function groupHeaderRenderer(ctx: CanvasRenderingContext2D, { x, y, width, height, title }: HeaderCellProps<Row>) {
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
  ctx.beginPath();
  ctx.moveTo(cx - 5, cy);
  ctx.lineTo(cx + 5, cy);
  ctx.stroke();
  if (collapsed.value) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx, cy + 5);
    ctx.stroke();
  }
  ctx.restore();
}

// 命中区域：声明折叠按钮为可点击区域
function groupHeaderHitAreas({ width }: HeaderCellProps<Row>): HeaderHitArea[] {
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

// 点击折叠按钮：切换折叠状态
function handleHeaderClick({ area }: { area: HeaderHitArea | null }) {
  if (area && area.id === "toggle") collapsed.value = !collapsed.value;
}

// 动态构建列：折叠时用占位列保持分组宽度，展开时显示两个二级列
const columnNodes = computed<ColumnNode<Row>[]>(() => {
  const scoreChildren: ColumnNode<Row>[] = collapsed.value
    ? [{ key: "__collapsed", title: "", width: 240, sortable: false, draggable: false, resizable: false }]
    : [
        { key: "chinese", title: "语文", width: 120 },
        { key: "math", title: "数学", width: 120 },
      ];
  return [
    { key: "id", title: "ID", width: 70 },
    { title: "成绩", headerRenderer: groupHeaderRenderer, headerHitAreas: groupHeaderHitAreas, children: scoreChildren },
    // ...
  ];
});
</script>
```

> 说明：折叠时用一个**占位列**（宽度等于两个二级列之和）替代子列，保证分组表头宽度不变、折叠按钮位置稳定。点击折叠按钮切换 `collapsed` 状态，动态增删子列即可实现隐藏/展开。
