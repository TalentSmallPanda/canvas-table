// TreeDemo.tsx - 树形表格（多级表头）

import { CanvasTable, ColumnNode } from "canvas-table-react";
import { Tag } from "antd";
import { useCallback, useState } from "react";
import { Department, generateTreeData } from "../const";

export function TreeDemo() {
  const [data] = useState(() => generateTreeData());
  const [filterCount, setFilterCount] = useState(0);

  // 多级表头 + 树形列
  const columnNodes: ColumnNode<Department>[] = [
    {
      title: "部门信息",
      children: [
        {
          key: "name",
          title: "部门名称",
          width: 260,
          renderer: "tree",
          filterable: true,
          filterType: "text",
        },
        {
          key: "manager",
          title: "负责人",
          width: 100,
          filterable: true,
          filterType: "text",
        },
      ],
    },
    {
      title: "规模指标",
      children: [
        {
          key: "headCount",
          title: "人数",
          width: 80,
          align: "right",
          filterable: true,
          filterType: "number",
        },
        {
          key: "budget",
          title: "预算 (万)",
          width: 100,
          align: "right",
          filterable: true,
          filterType: "number",
        },
      ],
    },
    {
      title: "组织信息",
      children: [
        {
          key: "established",
          title: "成立年份",
          width: 100,
          align: "center",
          filterable: true,
          filterType: "number",
        },
        {
          key: "location",
          title: "办公地点",
          width: 100,
          align: "center",
          filterable: true,
          filterType: "select",
          filterOptions: [
            { label: "北京", value: "北京" },
            { label: "上海", value: "上海" },
            { label: "深圳", value: "深圳" },
          ],
        },
      ],
    },
  ];

  const handleFilterChange = useCallback((filters: Record<string, any>) => {
    const count = Object.keys(filters).filter((k) => filters[k]).length;
    setFilterCount(count);
    console.log("[TreeDemo] filters changed:", filters);
  }, []);

  return (
    <div>
      <h3 style={{ padding: "6px 0", margin: 0 }}>🌳 场景五：树形表格（多级表头）</h3>
      <p style={{ color: "#666", fontSize: 13, margin: "4px 0 8px" }}>
        树形展开/折叠 / 多级嵌套 / 缩进连接线 / 多级表头分组 / 表头下方筛选行
        <Tag color="blue" style={{ marginLeft: 8 }}>
          当前筛选条件数：{filterCount}
        </Tag>
        <Tag color="green" style={{ marginLeft: 4 }}>
          顶级节点：{data.length}
        </Tag>
      </p>

      <CanvasTable<Department>
        columns={columnNodes}
        data={data}
        rowKey="id"
        height={500}
        showFilterRow={true}
        onFilterChange={handleFilterChange}
        treeConfig={{ childrenKey: "children", indentSize: 24 }}
      />
    </div>
  );
}

export default TreeDemo;
