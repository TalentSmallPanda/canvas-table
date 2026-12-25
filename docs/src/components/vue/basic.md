# Vue 基础用法

CanvasTable Vue 组件的基础用法。支持固定列、排序、编辑等能力。

## 基础表格

<demo vue="../../../../examples/vue-demo/src/comp/BasicDemo.vue" title="基础表格" description="10,000 行数据，虚拟滚动 / 排序 / 勾选 + 表头全选 / 行选中 / 固定列" />

## 核心 API

### CanvasTable Props

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `columns` | `(Column<T> \| ColumnGroup<T>)[]` | — | 列定义，支持多级表头分组（见 [ColumnGroup](#columngroup-多级表头分组)） |
| `data` | `T[]` | — | 数据源 |
| `rowKey` | `string` | — | 行唯一标识字段（**必填**，行选择 / 树形展开都依赖它） |
| `height` | `number` | `500` | 表格高度（px） |
| `theme` | `Partial<TableTheme>` | — | 主题配置，与默认主题**浅合并**，只需传差异项（见 [TableTheme](#tabletheme-主题配置)） |
| `plugins` | `Plugin<T>[]` | `[]` | 自定义插件，追加在默认插件之后 |
| `disableDefaultPlugins` | `string[]` | `[]` | 按插件名禁用默认插件，如 `['sort', 'edit']`（见 [内置插件](#内置插件)） |
| `treeConfig` | `TreeConfig` | — | 树形表格配置（见 [TreeConfig](#treeconfig-树形表格)） |
| `mergedCells` | `MergeCell[]` | — | 合并单元格规则（见 [MergeCell](#mergecell-合并单元格)） |
| `summaryRow` | `Record<string, any> \| null` | — | 合计行数据，key 对应列 key；传 `null` 隐藏 |
| `showFilterRow` | `boolean` | `false` | 是否显示筛选行（DOM 层，位于表头下方，随滚动同步） |
| `filterRenderers` | `Partial<Record<FilterType, FilterCellRenderer<T>>>` | — | 按筛选类型全局覆盖默认控件，如 `{ date: AntdDatePicker }` |
| `renderers` | `Record<string, CellRenderer>` | — | 自定义渲染器注册表：`{ 渲染器名: 渲染器实例 }`，列上用 `renderer: 名字` 引用（见 [自定义渲染器](#自定义渲染器)） |
| `row-check` | `boolean` | — | checkbox 勾选列：注入 selection 列，点 checkbox 只勾选（不高亮行） |
| `header-checkbox` | `boolean \| { width?, fixed? }` | `false` | 表头全选 checkbox：在 selection 列表头显示全选，点击全选/取消全选勾选（需配合 `row-check`）；传对象可微调注入列的 `width`/`fixed` |
| `row-selection` | `boolean \| RowSelectionConfig` | — | 行选中：点行任意单元格高亮（默认单选，见 [行选中](#勾选row-check与行选中row-selection--完全独立)） |

### 事件

| 事件 | 回调签名 | 触发时机 |
|------|----------|----------|
| `@row-click` | `(row: T, col: Column<T>) => void` | 点击数据单元格 |
| `@header-click` | `(payload: { colIndex, column, area, cellRect }) => void` | 点击表头单元格；`area` 为命中的可点击区域（内置 sort/checkbox 或自定义 `headerHitAreas`），未命中为 `null`；`cellRect` 为表头单元格屏幕矩形 |
| `@cell-edit` | `(rowIndex: number, colKey: string, oldValue: any, newValue: string) => void` | 编辑提交（Enter 或点击其他区域失焦） |
| `@sort-change` | `(key: string \| null, dir: 'asc' \| 'desc' \| null) => void` | 排序状态变化（`null` 表示清除排序） |
| `@selection-change` | `(selectedKeys: Set<any>) => void` | 选中行变化，返回选中行的 key 集合（需开启 `row-selection`） |
| `@check-change` | `(checkedKeys: Set<any>) => void` | checkbox 勾选变化，返回勾选行的 key 集合（独立于行选中，需开启 `row-check`） |
| `@checkbox-toggle` | `(payload: { row, column, checkedKey, checked }) => void` | 业务受控 checkbox 点击：列声明 `rendererParams.checkedKey` 时触发，由使用方自行更新行数据（见 [业务受控 checkbox](#业务受控-checkbox-多列独立勾选)） |
| `@context-menu` | `(row: T, x: number, y: number) => void` | 右键单元格（浏览器默认菜单已被阻止），x/y 为页面坐标 |
| `@filter-change` | `(filters: Record<string, any>) => void` | 筛选条件变化，`{ 列key: 筛选值 }` |

### 勾选（row-check）与行选中（row-selection）—— 完全独立

两者**彻底解耦**，可同时开启，互不影响：

- **`row-check`**：注入 checkbox 列，点 checkbox 只勾选（`checkedRowKeys`），**不会**高亮行
- **`row-selection`**：行选中，**点击行任意单元格**（非 checkbox 列）高亮行（`selectedRowKeys`），与 checkbox 无关

```vue
<!-- 纯勾选：点 checkbox 勾选，不高亮 -->
<CanvasTable row-check :columns="columns" :data="data" row-key="id" />

<!-- 勾选 + 表头全选：selection 列表头显示全选 checkbox -->
<CanvasTable row-check header-checkbox :columns="columns" :data="data" row-key="id" />

<!-- 行选中：点行高亮，单选（默认） -->
<CanvasTable row-selection :columns="columns" :data="data" row-key="id" />

<!-- 行选中多选：点行切换选中，可多选 -->
<CanvasTable row-selection="{ mode: 'multiple' }" :columns="columns" :data="data" row-key="id" />

<!-- 同时开启：点 checkbox 勾选，点行其他区域选中 -->
<CanvasTable row-check row-selection :columns="columns" :data="data" row-key="id" />
```

`header-checkbox` 与 `row-check` 独立：`row-check` 只注入 checkbox 列 + 行勾选，`header-checkbox` 额外在表头显示全选 checkbox（全选/取消全选勾选）。

| RowSelectionConfig 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|

### 业务受控 checkbox（多列独立勾选）

`row-check` 只支持一个全局勾选列（`checkedRowKeys`）。若需要**多个独立 checkbox 列**（每列代表一个业务场景，各自独立勾选），可用 `rendererParams.checkedKey` 把勾选态**绑定到行数据字段**，控制权完全交给使用方（ag-grid 式）：

- 列声明 `rendererParams: { checkedKey: "字段名" }` → 勾选态读取 `row[checkedKey]`
- 点击该列 checkbox → 触发 `@checkbox-toggle`，**不操作**全局 `checkedRowKeys`
- 使用方在回调里自行更新行数据，数据驱动重渲染

```vue
<script setup lang="ts">
import { CanvasTable } from "canvas-table-vue";
import type { Column } from "canvas-table-vue";

interface Row {
  id: number;
  name: string;
  isActive: boolean; // 业务场景 1
  isVip: boolean;    // 业务场景 2
}

const columns: Column<Row>[] = [
  { key: "id", title: "ID", width: 60 },
  { key: "name", title: "名称", width: 120 },
  { key: "active", title: "启用", width: 60, renderer: "checkbox", rendererParams: { checkedKey: "isActive" } },
  { key: "vip", title: "VIP", width: 60, renderer: "checkbox", rendererParams: { checkedKey: "isVip" } },
];

function handleCheckboxToggle({ row, checkedKey, checked }: any) {
  // 用户自己更新数据，想怎么玩都行
  updateRow(row.id, { [checkedKey]: !checked });
}
</script>

<template>
  <CanvasTable :columns="columns" :data="data" row-key="id" @checkbox-toggle="handleCheckboxToggle" />
</template>
```

> 说明：`checkedKey` 模式下勾选态完全由行数据驱动，与 `row-check` 的全局 `checkedRowKeys` 互不影响，可同时使用。
| `mode` | `'multiple' \| 'single'` | `'single'` | `single` 点击行替换选中，始终最多一行；`multiple` 点击行切换可多选 |

```vue
<CanvasTable
  :columns="columns"
  :data="data"
  row-key="id"
  :height="450"
  @row-click="handleRowClick"
  @sort-change="handleSortChange"
  @selection-change="handleSelectionChange"
  @context-menu="handleContextMenu"
/>
```

### Column 配置

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `key` | `keyof T \| 'selection'` | — | 列字段名；`'selection'` 是内置复选框列（配合 `renderer: 'checkbox'`） |
| `title` | `string` | — | 列标题 |
| `width` | `number` | — | 列宽（px，**必填**） |
| `minWidth` | `number` | — | 拖拽调整列宽的下限 |
| `maxWidth` | `number` | — | 拖拽调整列宽的上限 |
| `fixed` | `'left' \| 'right'` | — | 固定列，横向滚动时保持可见 |
| `sortable` | `boolean` | `true` | 是否可排序（点击表头：升序 → 降序 → 清除） |
| `sorter` | `(rawValueA, rawValueB, rowA, rowB) => number` | — | 自定义排序函数，不传则按原始值比较 |
| `draggable` | `boolean` | `true` | 是否可拖拽重排 |
| `resizable` | `boolean` | `true` | 是否可拖拽调整列宽 |
| `editable` | `boolean` | `false` | 是否可编辑（**双击**进入编辑态，Enter 提交 / Escape 取消） |
| `align` | `'left' \| 'center' \| 'right'` | `'left'` | 单元格水平对齐 |
| `headerAlign` | `'left' \| 'center' \| 'right'` | 同 `align` | 表头水平对齐 |
| `verticalAlign` | `'top' \| 'middle' \| 'bottom'` | `'middle'` | 单元格垂直对齐 |
| `renderer` | `string` | `'text'` | 渲染器名称：`text` / `checkbox` / `tree` / 自定义注册名（见 [内置渲染器](#内置渲染器)） |
| `rendererParams` | `Record<string, any>` | — | 传给渲染器的附加参数 |
| `headerRenderer` | `(ctx, props) => void` | — | 自定义表头渲染（canvas 绘制），声明后不画默认 title；排序图标仍由库统一绘制 |
| `headerHitAreas` | `(props) => HeaderHitArea[]` | — | 自定义表头可点击区域（相对单元格左上角），配合 `headerRenderer` 使用；点击命中时 `@header-click` 的 `area` 携带该区域 |
| `cellHitAreas` | `(props) => HeaderHitArea[]` | — | 自定义表身单元格可点击区域（相对单元格左上角），点击命中时 `cell:click` 的 `area` 携带该区域 |
| `valueGetter` | `(row: T, rowIndex: number, colIndex: number) => any` | — | 自定义取值函数，渲染时转换原始数据 |
| `valueFormatter` | `(value: any, row: T, rowIndex: number, colIndex: number) => string` | — | 自定义格式化，**仅影响显示文本**，不影响排序和编辑 |
| `cellStyle` | `(value, row, rowIndex, colIndex) => CellStyle \| undefined` | — | 自定义单元格样式（见 [CellStyle](#cellstyle)） |
| `filterable` | `boolean` | `false` | 是否在该列显示筛选控件（需配合 `showFilterRow`） |
| `filterType` | `'text' \| 'select' \| 'number' \| 'date' \| 'custom'` | `'text'` | 筛选器类型 |
| `filterOptions` | `{ label: string; value: any }[]` | — | `select` 类型筛选器的选项列表 |
| `filterRenderer` | `(props: FilterCellProps<T>) => VNode` | — | 逐列自定义筛选控件（优先级高于 `filterRenderers`） |
| `filterFn` | `(rowValue: any, filterValue: any, row: T) => boolean` | — | 自定义筛选函数，返回 `true` 表示该行保留 |

### CellStyle

`cellStyle` 回调的返回值，用于条件高亮等场景：

| 属性 | 类型 | 说明 |
|------|------|------|
| `color` | `string` | 文字颜色 |
| `background` | `string` | 背景颜色 |
| `fontWeight` | `string` | 字重，如 `'bold'` |
| `fontStyle` | `string` | 字体样式，如 `'italic'` |
| `fontSize` | `string` | 字号，如 `'16px'` |

```ts
{
  key: "salary",
  title: "薪资",
  width: 100,
  cellStyle: (value) => (value > 20000 ? { color: "#f5222d", fontWeight: "bold" } : undefined),
}
```

### MergeCell 合并单元格

| 属性 | 类型 | 说明 |
|------|------|------|
| `row` | `number` | 起始行索引（基于处理后的数据） |
| `col` | `number` | 起始列索引（叶子列顺序） |
| `rowSpan` | `number` | 纵向合并的行数 |
| `colSpan` | `number` | 横向合并的列数 |

```ts
const mergedCells = [{ row: 0, col: 2, rowSpan: 3, colSpan: 1 }];
```

### TreeConfig 树形表格

当某列声明 `renderer: "tree"` 时自动启用树形插件，无需手动传 `plugins`：

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `childrenKey` | `string` | `'children'` | 子节点字段名 |
| `indentSize` | `number` | `20` | 每层缩进像素 |
| `showLine` | `boolean` | `true` | 是否绘制连接线 |
| `dashedLine` | `boolean` | `false` | 连接线是否使用虚线 |

### ColumnGroup 多级表头分组

`columns` 中传入带 `children` 的分组节点即可开启多级表头，支持递归嵌套：

| 属性 | 类型 | 说明 |
|------|------|------|
| `title` | `string` | 分组标题 |
| `key` | `string?` | 分组标识（可选） |
| `headerAlign` | `'left' \| 'center' \| 'right'` | 分组表头对齐 |
| `children` | `ColumnNode<T>[]` | 子列（可以是 Column 或嵌套 ColumnGroup） |

```ts
const columns = [
  { key: "id", title: "ID", width: 70 },
  {
    title: "员工信息",
    children: [
      { key: "name", title: "姓名", width: 120 },
      { key: "age", title: "年龄", width: 80 },
    ],
  },
];
```

### 内置插件

默认已启用以下插件，可通过 `disableDefaultPlugins` 按名禁用：

| 插件名 | 类 | 能力 |
|--------|-----|------|
| `sort` | `SortPlugin` | 点击表头排序 |
| `checkbox` | `CheckboxPlugin` | checkbox 勾选（点复选框只勾选，不选中行） |
| `selection` | `SelectionPlugin` | 行选中（点行任意单元格高亮，传 `row-selection` 时自动启用） |
| `column-resize` | `ColumnResizePlugin` | 拖拽调整列宽 |
| `column-drag` | `ColumnDragPlugin` | 拖拽重排列 |
| `edit` | `EditPlugin` | 双击编辑单元格 |
| `keyboard` | `KeyboardPlugin` | 键盘导航（方向键 / Tab / Enter / Escape） |
| `tree` | `TreePlugin` | 树形展开折叠（声明 `renderer: 'tree'` 时自动创建） |

```vue
<!-- 禁用编辑和拖拽重排 -->
<CanvasTable :disable-default-plugins="['edit', 'column-drag']" {...rest} />
```

### 内置渲染器

| 渲染器名 | 说明 |
|----------|------|
| `text` | 默认文本渲染（支持截断 + Tooltip） |
| `checkbox` | 复选框（用于 `key: 'selection'` 选择列） |
| `tree` | 树形展开图标 + 缩进（由 TreePlugin 自动注册） |

自定义渲染器通过 `renderers` prop 传入（key-value 形式，渲染器名 → 渲染器实例），再在列上用 `renderer: 名字` 引用：

```vue
<script setup>
import { CellRenderer } from "canvas-table-vue";

// 自定义渲染器类（实现 CellRenderer 接口）
class MyRenderer implements CellRenderer {
  render(context) {
    // 绘制逻辑
  }
}

const columns = [{ key: "name", title: "姓名", width: 120, renderer: "myRenderer" }];
</script>

<template>
  <CanvasTable :columns="columns" :data="data" row-key="id" :renderers="{ myRenderer: new MyRenderer() }" />
</template>
```

### TableTheme 主题配置

与默认主题浅合并，只需传需要覆盖的字段。运行时切换主题直接换对象即可：

| 分类 | 属性 | 默认值 |
|------|------|--------|
| 尺寸 | `headerHeight` / `rowHeight` / `cellPaddingH` | `30` / `30` / `12` |
| 表头 | `headerBg` / `headerTextColor` / `headerFont` / `headerBorderColor` | `#f9f1e0` / `rgba(0,0,0,0.85)` / `500 13px sans-serif` / `#d9d9d9` |
| 单元格 | `cellBg` / `cellAltBg` / `cellTextColor` / `cellFont` | `#fff` / `#f9f1e0` / `rgba(0,0,0,0.85)` / `14px sans-serif` |
| 交互 | `hoverBg` / `selectedBg` / `focusColor` / `primaryColor` | `#f5f5f5` / `#e6f7ff` / `#1890ff` / `#1890ff` |
| 边框 | `borderColor` / `showColumnBorder` / `columnBorderColor` | `#d9d9d9` / `true` / `#d9d9d9` |
| 其他 | `sortIconColor` / `dragActiveColor` / `scrollbarTrackColor` / `scrollbarThumbColor` | `#bfbfbf` / `#1890ff` / `#f1f1f1` / `#c1c1c1` |
| 合计行 | `summaryRowBg` / `summaryRowTextColor` / `summaryRowFont` | `#fafafa` / `rgba(0,0,0,0.85)` / `500 14px sans-serif` |

库内置了暗色主题 `darkTheme`，可直接导入使用：

```vue
<script setup>
import { CanvasTable, darkTheme } from "canvas-table-vue";
</script>

<template>
  <CanvasTable :theme="darkTheme" v-bind="rest" />
</template>
```
