# React 筛选功能

CanvasTable React 组件的筛选能力。

## 筛选

<demo react="../../../../examples/react-demo/src/comp/FilterDemo.tsx" title="筛选功能" description="支持文本/数字/下拉筛选" />

## 快速上手

```tsx
import { CanvasTable, Column } from "canvas-table-react";

const columns: Column<Employee>[] = [
  {
    key: "name",
    title: "姓名",
    width: 120,
    filterable: true, // ← 开启该列筛选
    filterType: "text", // 控件类型：text / select / number / date
  },
  {
    key: "gender",
    title: "性别",
    width: 100,
    filterable: true,
    filterType: "select",
    filterOptions: [
      { label: "男", value: "男" },
      { label: "女", value: "女" },
    ],
  },
  {
    key: "age",
    title: "年龄",
    width: 100,
    filterable: true,
    filterType: "number",
  },
];

<CanvasTable
  columns={columns}
  data={data}
  rowKey="id"
  showFilterRow // ← 开启筛选行（表头下方的 DOM 层）
  onFilterChange={(filters) => {
    // filters 形如 { name: '张', gender: '男' }
    console.log(filters);
  }}
/>
```

## 筛选类型

| filterType | 默认控件 | 匹配逻辑 |
|------------|----------|----------|
| `text` | `<input type="text">` | 包含匹配（不区分大小写） |
| `number` | `<input type="number">` | 相等匹配 |
| `select` | `<select>` | 相等匹配，选项来自 `filterOptions` |
| `date` | `<input type="date">` | 相等匹配 |
| `custom` | 需注入 `filterRenderer` | 由 `filterFn` 决定 |

## 自定义筛选逻辑

默认匹配逻辑不满足时，用 `filterFn` 完全接管：

```tsx
{
  key: "salary",
  title: "薪资",
  width: 100,
  filterable: true,
  filterType: "number",
  // 实现"大于筛选"：输入 20000 筛出薪资 > 20000 的行
  filterFn: (rowValue, filterValue) => rowValue > Number(filterValue),
}
```

## 说明

- 筛选行是 **DOM 层**（absolute 覆盖在 canvas 之上），滚动时自动同步位置
- 筛选控件是原生 HTML 控件，零 UI 依赖；想换成 antd 组件见 [antd 筛选](./antd-filter)
- 筛选可与排序、选择、树形等能力自由组合
- 多列筛选条件之间是 **AND** 关系
