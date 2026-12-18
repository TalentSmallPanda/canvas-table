# React 树形表格

CanvasTable React 组件的树形表格能力。

## 树形表格

<demo react="../../../../examples/react-demo/src/comp/TreeDemo.tsx" title="树形表格" description="支持树形展开/折叠，多级嵌套" />

## 快速上手

```tsx
import { CanvasTable, ColumnNode } from "canvas-table-react";

// 数据结构：通过 children 字段嵌套（字段名可用 treeConfig.childrenKey 自定义）
const treeData = [
  {
    id: 1,
    name: "技术部",
    headCount: 120,
    children: [
      { id: 11, name: "前端组", headCount: 30 },
      { id: 12, name: "后端组", headCount: 45 },
    ],
  },
];

const columns: ColumnNode<Department>[] = [
  {
    key: "name",
    title: "部门名称",
    width: 260,
    renderer: "tree", // ← 声明这一列是树形列
  },
  { key: "headCount", title: "人数", width: 80, align: "right" },
];

<CanvasTable columns={columns} data={treeData} rowKey="id" height={450} />
```

## TreeConfig 配置

某列声明 `renderer: "tree"` 时**自动创建 TreePlugin**，无需手动传 `plugins`：

```tsx
<CanvasTable
  columns={columns}
  data={treeData}
  rowKey="id"
  treeConfig={{
    childrenKey: "children", // 子节点字段名，默认 'children'
    indentSize: 20, // 每层缩进像素，默认 20
    showLine: true, // 是否绘制连接线，默认 true
    dashedLine: false, // 连接线是否虚线，默认 false
  }}
/>
```

## 说明

- 点击树形列的展开图标切换展开/折叠，点击文字不触发
- 支持任意层级嵌套，每层自动缩进
- 树形列可以和多级表头（ColumnGroup）、筛选行组合使用（见上方 demo）
- 展开状态由内部 `expandedRowKeys` 管理，数据刷新后保持
