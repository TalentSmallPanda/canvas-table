// MergeCellDemo.tsx - 单元格合并

import { CanvasTable, Column, MergeCell } from "canvas-table-react";
import { useState } from "react";
import { Employee, generateEmployees } from "../const";

export function MergeCellDemo() {
  const [data] = useState<Employee[]>(() => {
    const employees = generateEmployees(50);
    // 让部分数据的部门相同，方便演示合并
    for (let i = 0; i < 6; i++) employees[i].department = "技术部";
    for (let i = 6; i < 10; i++) employees[i].department = "产品部";
    for (let i = 10; i < 13; i++) employees[i].department = "设计部";
    return employees;
  });

  const columns: Column<Employee>[] = [
    { key: "id", title: "ID", width: 70 },
    { key: "department", title: "部门", width: 120 },
    { key: "name", title: "姓名", width: 120 },
    { key: "position", title: "职位", width: 130 },
    { key: "salary", title: "薪资", width: 100 },
    { key: "email", title: "邮箱", width: 250 },
    { key: "status", title: "状态", width: 80 },
  ];

  // 合并规则：部门列按相同值合并
  const mergedCells: MergeCell[] = [
    { row: 0, col: 1, rowSpan: 6, colSpan: 1 }, // 技术部 6 行合并
    { row: 6, col: 1, rowSpan: 4, colSpan: 1 }, // 产品部 4 行合并
    { row: 10, col: 1, rowSpan: 3, colSpan: 1 }, // 设计部 3 行合并
    // 也可以做横向合并
    { row: 2, col: 3, rowSpan: 1, colSpan: 2 }, // 第 3 行的 职位 + 薪资 合并
  ];

  return (
    <div>
      <h3 style={{ padding: "6px 0", margin: 0 }}>🔗 场景四：单元格合并</h3>
      <p style={{ color: "#666", fontSize: 13, margin: "4px 0 8px" }}>
        部门列纵向合并（相同部门）/ 第 3 行横向合并（职位 + 薪资）
      </p>

      <CanvasTable<Employee> columns={columns} data={data} rowKey="id" height={450} mergedCells={mergedCells} />
    </div>
  );
}

export default MergeCellDemo;
