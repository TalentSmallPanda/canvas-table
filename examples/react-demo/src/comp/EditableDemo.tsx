// EditableDemo.tsx - 可编辑表格

import { CanvasTable, Column } from "canvas-table-react";
import { useCallback, useState } from "react";
import { Employee, generateEmployees } from "../const";

export function EditableDemo() {
  const [data, setData] = useState(() => generateEmployees(100));

  const columns: Column<Employee>[] = [
    { key: "id", title: "ID", width: 70, editable: false },
    { key: "name", title: "姓名", width: 120, editable: true },
    { key: "age", title: "年龄", width: 80, editable: true },
    { key: "department", title: "部门", width: 120, editable: true },
    { key: "position", title: "职位", width: 130, editable: true },
    { key: "salary", title: "薪资", width: 100, editable: true },
    { key: "email", title: "邮箱", width: 250, editable: true },
    { key: "mobile", title: "手机", width: 140, editable: true },
    { key: "status", title: "状态", width: 80, editable: true },
  ];

  const handleCellEdit = useCallback((rowIndex: number, colKey: string, oldValue: any, newValue: string) => {
    console.log("[EditableDemo] edit:", { rowIndex, colKey, oldValue, newValue });
    setData((prev) => {
      const next = [...prev];
      next[rowIndex] = { ...next[rowIndex], [colKey]: newValue };
      return next;
    });
  }, []);

  return (
    <div>
      <h3 style={{ padding: "6px 0", margin: 0 }}>✏️ 场景二：可编辑表格</h3>
      <p style={{ color: "#666", fontSize: 13, margin: "4px 0 8px" }}>
        双击单元格进入编辑 / Enter 提交 / Escape 取消 / Tab 切换到下一格 / 键盘方向键导航
      </p>
      <CanvasTable<Employee> columns={columns} data={data} rowKey="id" height={400} onCellEdit={handleCellEdit} />

      <div style={{ marginTop: 8, fontSize: 12, color: "#999" }}>
        提示：修改会实时反映在数据中，打开控制台查看编辑日志
      </div>
    </div>
  );
}

export default EditableDemo;
