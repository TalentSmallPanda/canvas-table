# React 合计行

CanvasTable React 组件的合计行能力。

## 合计行

<demo react="../../../../examples/react-demo/src/comp/SummaryRowDemo.tsx" title="合计行" description="底部合计行，随滚动固定" />

## 快速上手

```tsx
import { CanvasTable, Column } from "canvas-table-react";

// 合计行数据：key 对应列 key，值就是显示内容（不自动计算，由业务方算好传入）
const summaryRow: Record<string, any> = {
  name: "合计",
  quantity: 1500, // 数量总和
  amount: 86500, // 金额总和
  rating: "4.8", // 也可以放非数字内容
  status: "-",
};

<CanvasTable columns={columns} data={data} rowKey="id" height={450} summaryRow={summaryRow} />
```

动态计算合计（数据变化时自动重算）：

```tsx
const summaryRow = useMemo(() => {
  return data.reduce(
    (acc, row) => ({
      quantity: (acc.quantity || 0) + row.quantity,
      amount: (acc.amount || 0) + row.amount,
    }),
    { name: "合计" }
  );
}, [data]);
```

## 说明

- 合计行**固定在底部**，垂直滚动时保持可见（不参与虚拟滚动）
- 合计行样式通过主题控制：`summaryRowBg` / `summaryRowTextColor` / `summaryRowFont`
- 传 `summaryRow={null}` 隐藏合计行（从显示切到隐藏会正确清除）
- 合计行不显示的列留空即可（不传对应 key）
- 与固定列（`fixed`）组合时，合计行单元格同样按固定列对齐
