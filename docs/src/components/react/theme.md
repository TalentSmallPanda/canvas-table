# React 主题切换

CanvasTable React 组件的主题能力。

## 主题切换

<demo react="../../../../examples/react-demo/src/comp/ThemeDemo.tsx" title="主题切换" description="支持亮色/暗色主题切换" />

## 快速上手

`theme` 与默认主题**浅合并**，只需传需要覆盖的字段：

```tsx
import { CanvasTable } from "canvas-table-react";

<CanvasTable
  columns={columns}
  data={data}
  rowKey="id"
  theme={{
    headerBg: "#f9f1e0", // 表头背景
    cellBg: "#fff", // 单元格背景
    primaryColor: "#1890ff", // 主题色（选中/焦点/编辑边框）
  }}
/>
```

## 运行时切换主题

直接换 `theme` 对象即可，表格会全量重绘：

```tsx
const [isDark, setIsDark] = useState(false);

const lightTheme = { headerBg: "#f9f1e0", cellBg: "#fff", cellTextColor: "rgba(0,0,0,0.85)" };
const darkTheme = { headerBg: "#1f1f1f", cellBg: "#141414", cellTextColor: "rgba(255,255,255,0.85)" };

<CanvasTable theme={isDark ? darkTheme : lightTheme} {...rest} />
```

## 内置暗色主题

库内置了完整的暗色主题，直接导入使用：

```tsx
import { CanvasTable, darkTheme } from "canvas-table-react";

<CanvasTable theme={darkTheme} {...rest} />
```

## 主题字段速查

| 分类 | 字段 |
|------|------|
| 尺寸 | `headerHeight`、`rowHeight`、`cellPaddingH` |
| 表头 | `headerBg`、`headerTextColor`、`headerFont`、`headerBorderColor` |
| 单元格 | `cellBg`、`cellAltBg`（斑马纹）、`cellTextColor`、`cellFont` |
| 交互 | `hoverBg`、`selectedBg`、`focusColor`、`primaryColor` |
| 边框 | `borderColor`、`showColumnBorder`、`columnBorderColor` |
| 其他 | `sortIconColor`、`dragActiveColor`、`scrollbarTrackColor`、`scrollbarThumbColor` |
| 合计行 | `summaryRowBg`、`summaryRowTextColor`、`summaryRowFont` |

完整默认值见 [基础用法 · TableTheme](./basic#tabletheme-主题配置)。

## 说明

- 主题影响所有 Canvas 绘制元素（表头/单元格/选中/悬浮/滚动条/排序图标等）
- 编辑态 input 的背景、文字色、边框色也跟随主题，暗色下不会出现白底刺眼
- `rowHeight` / `headerHeight` 变化会自动重算布局与虚拟滚动
