# React antd 筛选

用 antd 组件替换默认原生筛选控件，演示 CanvasTable 的 `filterRenderers` 能力。

## antd 筛选

<demo react="../../../../examples/react-demo/src/comp/AntdFilterDemo.tsx" title="antd 筛选" description="用 antd Input/Select/InputNumber/DatePicker 替换默认原生筛选控件" />

## 全局替换

通过 `filterRenderers` 按类型批量替换，所有该类型的筛选列都会使用新控件：

```tsx
import { DatePicker, Input, InputNumber, Select } from "antd";
import type { FilterCellProps } from "canvas-table-react";

<CanvasTable
  columns={columns}
  data={data}
  rowKey="id"
  showFilterRow
  filterRenderers={{
    text: ({ value, onChange }: FilterCellProps) => (
      <Input size="small" value={value} onChange={(e) => onChange(e.target.value)} placeholder="搜索..." allowClear />
    ),
    number: ({ value, onChange }: FilterCellProps) => (
      <InputNumber size="small" value={value} onChange={(v) => onChange(v)} style={{ width: "100%" }} />
    ),
    select: ({ column, value, onChange }: FilterCellProps) => (
      <Select size="small" value={value} onChange={onChange} options={column.filterOptions} allowClear />
    ),
    date: ({ value, onChange }: FilterCellProps) => (
      <DatePicker size="small" value={value} onChange={(d) => onChange(d?.format("YYYY-MM-DD"))} />
    ),
  }}
/>
```

## 逐列自定义

只想替换某一列的控件时，用 `column.filterRenderer`：

```tsx
const columns: Column<Employee>[] = [
  {
    key: "joinDate",
    title: "入职日期",
    width: 130,
    filterable: true,
    filterType: "date",
    filterRenderer: ({ value, onChange }) => <MyDatePicker value={value} onChange={onChange} />,
  },
];
```

## 渲染优先级

同一列同时存在多种来源时，按以下优先级取用：

```
column.filterRenderer（逐列） > filterRenderers[type]（全局） > 默认原生控件
```

## 说明

- 库本身**零 UI 依赖**，筛选控件完全由业务方决定（antd / element / 自研组件均可）
- 自定义控件只需实现 `(props: FilterCellProps) => ReactNode`，接收 `value` 并通过 `onChange` 回传
- `FilterCellProps` 还包含 `column`，可读取 `filterOptions` 等配置
- Vue 适配层用法一致，`filterRenderer` 返回 VNode 即可
