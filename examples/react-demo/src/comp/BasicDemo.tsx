// BasicDemo.tsx - 基础表格（万行数据 + 排序 + 勾选 + 固定列）

import { CanvasTable, Column } from "canvas-table-react";
import { useCallback, useState } from "react";
import { Employee, generateEmployees } from "../const";

export function BasicDemo() {
  const [data] = useState(() => generateEmployees(10000));
  const [contextMenu, setContextMenu] = useState<{
    visible: boolean;
    x: number;
    y: number;
    row: Employee | null;
  }>({ visible: false, x: 0, y: 0, row: null });

  const columns: Column<Employee>[] = [
    { key: "id", title: "ID", width: 70, fixed: "left", align: "center" },
    { key: "name", title: "姓名", width: 120, editable: true, fixed: "right" },
    { key: "age", title: "年龄", width: 80, align: "center" },
    { key: "gender", title: "性别", width: 70, align: "center" },
    { key: "department", title: "部门", width: 120 },
    { key: "position", title: "职位", width: 130 },
    { key: "salary", title: "薪资", headerAlign: "right", width: 100, align: "right" },
    { key: "email", title: "邮箱", width: 250 },
    { key: "mobile", title: "手机", width: 140 },
    { key: "joinDate", title: "入职日期", width: 120 },
    { key: "status", title: "状态", width: 80, align: "center" },
    { key: "address", title: "地址", width: 280 },
    { key: "remark", title: "备注", width: 300 },
  ];

  const handleRowClick = useCallback((row: Employee, col: Column<Employee>) => {
    console.log("[BasicDemo] row click:", row.name, "column:", col.key);
  }, []);

  const handleSortChange = useCallback((key: string | null, dir: string | null) => {
    console.log("[BasicDemo] sort change:", key, dir);
  }, []);

  const handleCheckChange = useCallback((keys: Set<any>) => {
    console.log("[BasicDemo] checked count:", keys.size);
  }, []);

  const handleContextMenu = useCallback((row: Employee, x: number, y: number) => {
    setContextMenu({ visible: true, x, y, row });
  }, []);

  const closeContextMenu = useCallback(() => {
    setContextMenu((prev) => ({ ...prev, visible: false }));
  }, []);

  return (
    <div>
      <h3 style={{ padding: "6px 0", margin: 0 }}>📋 场景一：基础表格 — 10,000 行 × 14 列</h3>
      <p style={{ color: "#666", fontSize: 13, margin: "4px 0 8px" }}>
        功能：虚拟滚动 / 排序（点表头）/ 勾选（点复选框）+ 行选中（点行高亮，单选）/ 左侧固定列 / 列宽拖拽 / 列拖拽重排
        / 右键菜单 / 文本截断 + Tooltip
      </p>

      <CanvasTable<Employee>
        columns={columns}
        data={data}
        rowKey="id"
        height={450}
        rowCheck
        headerCheckbox
        rowSelection
        onRowClick={handleRowClick}
        onSortChange={handleSortChange}
        onCheckChange={handleCheckChange}
        onContextMenu={handleContextMenu}
      />

      {/* 简易右键菜单 */}
      {contextMenu.visible && (
        <>
          <div style={{ position: "fixed", inset: 0, zIndex: 999 }} onClick={closeContextMenu} />
          <div
            style={{
              position: "fixed",
              left: contextMenu.x,
              top: contextMenu.y,
              zIndex: 1000,
              background: "#fff",
              border: "1px solid #d9d9d9",
              borderRadius: 4,
              boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
              padding: "4px 0",
              minWidth: 150,
            }}
          >
            <div
              style={{ padding: "6px 16px", cursor: "pointer" }}
              onClick={() => {
                console.log("查看详情:", contextMenu.row);
                closeContextMenu();
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#f5f5f5")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              📄 查看详情
            </div>
            <div
              style={{ padding: "6px 16px", cursor: "pointer" }}
              onClick={() => {
                console.log("编辑:", contextMenu.row);
                closeContextMenu();
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#f5f5f5")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              ✏️ 编辑
            </div>
            <div style={{ borderTop: "1px solid #f0f0f0", margin: "4px 0" }} />
            <div
              style={{ padding: "6px 16px", cursor: "pointer", color: "#ff4d4f" }}
              onClick={() => {
                console.log("删除:", contextMenu.row);
                closeContextMenu();
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#f5f5f5")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              🗑️ 删除
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default BasicDemo;
