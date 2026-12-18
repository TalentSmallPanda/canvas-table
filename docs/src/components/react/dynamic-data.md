# React 动态数据

CanvasTable React 组件的动态增删数据能力。

## 动态数据

<demo react="../../../../examples/react-demo/src/comp/DynamicDataDemo.tsx" title="动态数据" description="支持添加/批量添加/删除/清空数据" />

## 快速上手

数据完全受控：更新 `data` 引用，表格自动同步（内部 diff 后增量处理）：

```tsx
import { CanvasTable, Column } from "canvas-table-react";

const [data, setData] = useState<Employee[]>(() => generateEmployees(100));

// 添加一行
const addRow = () => {
  setData((prev) => [...prev, createEmployee()]);
};

// 批量添加
const addMany = () => {
  setData((prev) => [...prev, ...generateEmployees(1000)]);
};

// 删除选中行
const removeSelected = () => {
  setData((prev) => prev.filter((row) => !selectedKeys.has(row.id)));
};

// 清空
const clearAll = () => setData([]);

<CanvasTable columns={columns} data={data} rowKey="id" height={450} />
```

## 说明

- `data` 引用变化即触发更新，无需手动调用任何刷新 API
- 更新是**响应式**的：排序、筛选、选中状态在数据变化后依然正确维护
- `rowKey` 必须稳定唯一——增删后靠它做行身份识别，用数组索引会导致状态错乱
- 大批量添加（如一次 10 万行）同样流畅，虚拟滚动保证只渲染可见区域
- 编辑中的单元格如果所在行被删除，编辑态会自动安全退出
