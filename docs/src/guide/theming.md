# 主题定制

CanvasTable 通过 `TableTheme` 配置对象控制全部视觉样式，支持运行时切换。

## 主题结构

```ts
interface TableTheme {
  // 尺寸
  headerHeight: number;    // 表头行高（默认 30）
  rowHeight: number;       // 数据行高（默认 30）
  cellPaddingH: number;    // 单元格水平内边距（默认 12）

  // 表头
  headerBg: string;             // 表头背景
  headerTextColor: string;      // 表头文字色
  headerFont: string;           // 表头字体（CSS font 简写）
  headerBorderColor: string;    // 表头边框色

  // 单元格
  cellBg: string;          // 单元格背景
  cellAltBg: string;       // 斑马纹背景
  cellTextColor: string;   // 单元格文字色
  cellFont: string;        // 单元格字体

  // 交互色
  hoverBg: string;         // 悬停行背景
  selectedBg: string;      // 选中行背景
  focusColor: string;      // 焦点框颜色
  primaryColor: string;    // 主色（编辑框边框等）

  // 边框
  borderColor: string;     // 表格边框色

  // 排序 / 拖拽
  sortIconColor: string;   // 排序图标色
  dragActiveColor: string; // 列拖拽指示色

  // 滚动条
  scrollbarTrackColor: string;
  scrollbarThumbColor: string;

  // 列竖线
  showColumnBorder?: boolean;       // 是否显示列竖线（默认 true）
  columnBorderColor?: string;       // 竖线颜色（不设则用 borderColor）

  // 合计行
  summaryRowBg?: string;
  summaryRowTextColor?: string;
  summaryRowFont?: string;
}
```

## 局部覆盖

`theme` prop 只需传要覆盖的字段，其余使用默认值：

```tsx
<CanvasTable
  columns={columns}
  data={data}
  rowKey="id"
  theme={{
    rowHeight: 40,
    primaryColor: "#722ed1",
    showColumnBorder: false,
  }}
/>
```

## 内置主题

核心引擎导出 `defaultTheme`（浅色）和 `darkTheme`（暗色）两套主题：

```tsx
import { CanvasTable, darkTheme } from "canvas-table-react";

<CanvasTable theme={darkTheme} {...rest} />;
```

## 运行时切换

`theme` 是响应式 prop，运行时修改会触发核心引擎同步（`setTheme` → 重绘 + 布局重算）：

```tsx
const [dark, setDark] = useState(false);

<CanvasTable theme={dark ? darkTheme : undefined} {...rest} />
```

```vue
<CanvasTable :theme="dark ? darkTheme : undefined" {...rest} />
```

## 自定义主题

基于默认主题扩展一套完整主题：

```ts
import { defaultTheme, TableTheme } from "canvas-table-core";

export const brandTheme: TableTheme = {
  ...defaultTheme,
  headerBg: "#0f1e3d",
  headerTextColor: "#fff",
  primaryColor: "#2f6bff",
  selectedBg: "#e8f0ff",
  hoverBg: "#f0f4ff",
  cellAltBg: "#fafbff",
  rowHeight: 36,
};
```

## 注意事项

1. **字体用 CSS font 简写**：`headerFont` / `cellFont` 直接传给 canvas 的 `ctx.font`，需带字号，如 `"500 13px sans-serif"`
2. **颜色格式不限**：支持 `#hex`、`rgba()`、CSS 颜色名，canvas 原生解析
3. **尺寸变更影响布局**：`rowHeight` / `headerHeight` 修改会触发布局重算与滚动范围更新，无需手动处理
4. **编辑框与筛选控件**：编辑态 input 的边框色取 `primaryColor`、背景取 `cellBg`；筛选行控件样式由适配层渲染器控制，可用 `filterRenderers` 自定义（见 [antd 筛选示例](/components/react/antd-filter)）
